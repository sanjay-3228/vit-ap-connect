import { NextResponse, type NextRequest } from 'next/server'
import { getAdminClient } from '@/lib/supabase/admin'
import { getCurrentUser, touchUser } from '@/lib/session'
import { validateMessage, isUuid } from '@/lib/validation'
import { checkRateLimit } from '@/lib/rateLimit'
import { getClientIp } from '@/lib/request'
import { MAX_MESSAGES_PER_MINUTE } from '@/lib/config'

/** Verify the user belongs to the given ACTIVE match. */
async function authorizeMatch(userId: string, matchId: string) {
  const supabase = getAdminClient()

  const { data } = await supabase
    .from('matches')
    .select('id, user1_id, user2_id, status')
    .eq('id', matchId)
    .maybeSingle()

  if (!data) return null

  if (data.user1_id !== userId && data.user2_id !== userId) {
    return null
  }

  if (data.status !== 'active') {
    return null
  }

  return data
}

/** GET /api/message?matchId=... */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json(
      { error: 'Session expired.' },
      { status: 401 },
    )
  }

  const matchId = req.nextUrl.searchParams.get('matchId') ?? ''

  if (!isUuid(matchId)) {
    return NextResponse.json(
      { error: 'Invalid match.' },
      { status: 400 },
    )
  }

  const match = await authorizeMatch(user.id, matchId)

  if (!match) {
    return NextResponse.json(
      { error: 'Not authorized.' },
      { status: 403 },
    )
  }

  const supabase = getAdminClient()

  const { data } = await supabase
    .from('messages')
    .select('id, sender_id, message, created_at')
    .eq('match_id', matchId)
    .order('created_at', { ascending: true })
    .limit(500)

  const messages = (data ?? []).map((m) => ({
    id: m.id,
    message: m.message,
    createdAt: m.created_at,
    mine: m.sender_id === user.id,
  }))

  return NextResponse.json({
    messages,
    userId: user.id,
  })
}

/** POST /api/message */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json(
      { error: 'Session expired.' },
      { status: 401 },
    )
  }

  if (user.is_banned) {
    return NextResponse.json(
      { error: 'This session has been suspended.' },
      { status: 403 },
    )
  }

  let body: {
    matchId?: unknown
    message?: unknown
  }

  try {
    body = await req.json()
  } catch {
    return NextResponse.json(
      { error: 'Invalid request.' },
      { status: 400 },
    )
  }

  if (!isUuid(body.matchId)) {
    return NextResponse.json(
      { error: 'Invalid match.' },
      { status: 400 },
    )
  }

  const match = await authorizeMatch(user.id, body.matchId)

  if (!match) {
    return NextResponse.json(
      { error: 'Not authorized.' },
      { status: 403 },
    )
  }

  const valid = validateMessage(body.message)

  if (!valid.ok) {
    return NextResponse.json(
      { error: valid.error },
      { status: 400 },
    )
  }

  // Anti-spam rate limit
  const ip = getClientIp(req)

  const rl = await checkRateLimit(
    `${user.id}:${ip}`,
    'message',
    MAX_MESSAGES_PER_MINUTE,
    60 * 1000,
  )

  if (!rl.allowed) {
    return NextResponse.json(
      {
        error:
          'You’re sending messages too quickly. Slow down a moment.',
      },
      { status: 429 },
    )
  }

  const supabase = getAdminClient()

  // Insert message
  const { data, error } = await supabase
    .from('messages')
    .insert({
      match_id: body.matchId,
      sender_id: user.id,
      message: valid.value,
    })
    .select('id, created_at')
    .single()

  if (error || !data) {
    console.error('Message insert error:', error)

    return NextResponse.json(
      { error: 'Could not send message.' },
      { status: 500 },
    )
  }

  // Update user's last_seen
  await touchUser(user.id)

  // Broadcast message to this match immediately
  try {
    const channel = supabase.channel(`chat-${body.matchId}`)

    await channel.send({
      type: 'broadcast',
      event: 'message',
      payload: {
        id: data.id,
        message: valid.value,
        createdAt: data.created_at,
        senderId: user.id,
      },
    })

    await supabase.removeChannel(channel)
  } catch (broadcastError) {
    // The message was already saved successfully.
    // Realtime failure should not make the send request fail.
    console.error('Realtime broadcast error:', broadcastError)
  }

  return NextResponse.json({
    id: data.id,
    createdAt: data.created_at,
    userId: user.id,
  })
}
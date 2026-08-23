import { NextResponse, type NextRequest, after } from 'next/server'
import { getAdminClient } from '@/lib/supabase/admin'
import { getCurrentUser, touchUser } from '@/lib/session'
import { validateMessage, isUuid } from '@/lib/validation'
import { checkRateLimit } from '@/lib/rateLimit'
import { getClientIp } from '@/lib/request'
import { MAX_MESSAGES_PER_MINUTE } from '@/lib/config'

/**
 * Verify that the current user belongs to the active match.
 */
async function authorizeMatch(userId: string, matchId: string) {
  const supabase = getAdminClient()

  const { data, error } = await supabase
    .from('matches')
    .select('id, user1_id, user2_id, status')
    .eq('id', matchId)
    .maybeSingle()

  if (error || !data) {
    return null
  }

  if (data.user1_id !== userId && data.user2_id !== userId) {
    return null
  }

  if (data.status !== 'active') {
    return null
  }

  return data
}

/**
 * GET /api/message?matchId=...
 *
 * Used to load existing messages and as a fallback
 * for clients that temporarily lose realtime connection.
 */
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

  const { data, error } = await supabase
    .from('messages')
    .select('id, sender_id, message, created_at')
    .eq('match_id', matchId)
    .order('created_at', { ascending: true })
    .limit(500)

  if (error) {
    console.error('Message fetch error:', error)

    return NextResponse.json(
      { error: 'Could not load messages.' },
      { status: 500 },
    )
  }

  const messages = (data ?? []).map((m) => ({
    id: m.id,
    message: m.message,
    createdAt: m.created_at,
    mine: m.sender_id === user.id,
  }))

  return NextResponse.json(
    {
      messages,
      userId: user.id,
    },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    },
  )
}

/**
 * POST /api/message
 *
 * IMPORTANT:
 * We only do the work required to save the message.
 *
 * Non-critical heartbeat and realtime work are scheduled with after() so
 * they cannot delay the response after the message has been persisted.
 */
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

  const matchId = body.matchId

  if (!isUuid(matchId)) {
    return NextResponse.json(
      { error: 'Invalid match.' },
      { status: 400 },
    )
  }

  const valid = validateMessage(body.message)

  if (!valid.ok) {
    return NextResponse.json(
      { error: valid.error },
      { status: 400 },
    )
  }

  /*
   * Verify authorization before consuming a rate-limit slot.
   * This avoids an unnecessary RPC for ended/invalid chats.
   */
  const match = await authorizeMatch(user.id, matchId)

  if (!match) {
    return NextResponse.json(
      { error: 'This connection is no longer active.' },
      { status: 409 },
    )
  }

  /*
   * Check rate limit before database insert.
   */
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

  /*
   * Save the message.
   */
  const { data, error } = await supabase
    .from('messages')
    .insert({
      match_id: matchId,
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

  /*
   * Non-critical work must not delay the response. Next.js after() keeps
   * these operations attached to the invocation without making the client
   * wait for them. Both operations are independent, so run them together.
   *
   * The database INSERT above remains the authoritative message write.
   */
  after(async () => {
    const results = await Promise.allSettled([
      touchUser(user.id),
      (async () => {
        const channel = supabase.channel(`chat-${matchId}`)

        try {
          const result = await channel.send({
            type: 'broadcast',
            event: 'message',
            payload: {
              id: data.id,
              message: valid.value,
              createdAt: data.created_at,
              senderId: user.id,
            },
          })

          if (result !== 'ok') {
            throw new Error(`Realtime broadcast returned status: ${result}`)
          }
        } finally {
          await supabase.removeChannel(channel)
        }
      })(),
    ])

    if (results[0].status === 'rejected') {
      console.error('touchUser error:', results[0].reason)
    }

    if (results[1].status === 'rejected') {
      console.error('Realtime broadcast error:', results[1].reason)
    }
  })

  /*
   * Return immediately after the message has been saved.
   */
  return NextResponse.json(
    {
      id: data.id,
      createdAt: data.created_at,
      userId: user.id,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    },
  )
}
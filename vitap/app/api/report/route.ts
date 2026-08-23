import { NextResponse, type NextRequest } from 'next/server'
import { getAdminClient } from '@/lib/supabase/admin'
import { getCurrentUser } from '@/lib/session'
import { endMatch } from '@/lib/matching'
import { isUuid, sanitizeText } from '@/lib/validation'

/**
 * POST /api/report  { matchId, reason?, block? }
 * Files a report against the partner in a match, optionally blocking them,
 * and ends the connection. Only participants of the match may report.
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Session expired.' }, { status: 401 })
  if (user.is_banned) {
    return NextResponse.json({ error: 'This session has been suspended.' }, { status: 403 })
  }

  let body: { matchId?: unknown; reason?: unknown; block?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  if (!isUuid(body.matchId)) {
    return NextResponse.json({ error: 'Invalid match.' }, { status: 400 })
  }

  const supabase = getAdminClient()
  const { data: match } = await supabase
    .from('matches')
    .select('id, user1_id, user2_id, status')
    .eq('id', body.matchId)
    .maybeSingle()

  if (!match) return NextResponse.json({ error: 'Match not found.' }, { status: 404 })
  if (match.user1_id !== user.id && match.user2_id !== user.id) {
    return NextResponse.json({ error: 'Not authorized.' }, { status: 403 })
  }
  if (match.status !== 'active') {
    return NextResponse.json({ error: 'This connection has already ended.' }, { status: 409 })
  }

  const partnerId = match.user1_id === user.id ? match.user2_id : match.user1_id
  const reason = sanitizeText(String(body.reason ?? 'Unspecified')).slice(0, 300) || 'Unspecified'

  await supabase.from('reports').insert({
    match_id: match.id,
    reporter_id: user.id,
    reported_user_id: partnerId,
    reason,
  })

  // Optional block so the two are never matched again.
  if (body.block) {
    await supabase
      .from('blocks')
      .upsert(
        { blocker_id: user.id, blocked_id: partnerId },
        { onConflict: 'blocker_id,blocked_id' },
      )
  }

  // End the connection for both parties.
  await endMatch(match.id)

  return NextResponse.json({ ok: true })
}

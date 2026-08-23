import { NextResponse } from 'next/server'
import { isAdmin } from '@/lib/admin'
import { getAdminClient } from '@/lib/supabase/admin'
import { endMatch } from '@/lib/matching'

/**
 * Admin moderation actions:
 *  - ban_session: ban a user session (removes them from pool + ends their match)
 *  - terminate_match: force-end an active match
 */
export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: { action?: string; userId?: string; matchId?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const supabase = getAdminClient()

  if (body.action === 'ban_session' && body.userId) {
    // Ban and pull out of any active flow.
    const { data: user } = await supabase
      .from('users')
      .select('id, match_id')
      .eq('id', body.userId)
      .maybeSingle()

    await supabase
      .from('users')
      .update({ is_banned: true, status: 'ended', match_id: null })
      .eq('id', body.userId)

    if (user?.match_id) {
      await endMatch(user.match_id)
    }
    return NextResponse.json({ ok: true })
  }

  if (body.action === 'terminate_match' && body.matchId) {
    await endMatch(body.matchId)
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 })
}

import { getAdminClient } from './supabase/admin'
import { WAITING_TIMEOUT_MS, SESSION_TTL_MS } from './config'
import { cleanupRateLimits } from './rateLimit'

/**
 * Put a user into the waiting pool (only if eligible & not banned) and try
 * to find a match immediately via the atomic `find_match` RPC.
 * Returns the match id if matched, otherwise null (still waiting).
 */
export async function enterPoolAndMatch(userId: string): Promise<string | null> {
  const supabase = getAdminClient()

  // Mark as waiting (guarded by eligibility + not banned + not already matched).
  const { data: updated } = await supabase
    .from('users')
    .update({ status: 'waiting', match_id: null, last_seen: new Date().toISOString() })
    .eq('id', userId)
    .eq('eligible', true)
    .eq('is_banned', false)
    .neq('status', 'matched')
    .select('id')
    .maybeSingle()

  if (!updated) return null

  // Atomic matching: locks a candidate row so two callers can't collide.
  const { data: matchId } = await supabase.rpc('find_match', { p_user_id: userId })
  return (matchId as string | null) ?? null
}

/** Remove a user from the waiting pool (cancel/disconnect/timeout). */
export async function leavePool(userId: string): Promise<void> {
  const supabase = getAdminClient()
  await supabase
    .from('users')
    .update({ status: 'idle', match_id: null })
    .eq('id', userId)
    .eq('status', 'waiting')
}

/** End a match for both participants. */
export async function endMatch(matchId: string): Promise<void> {
  const supabase = getAdminClient()
  await supabase
    .from('matches')
    .update({ status: 'ended', ended_at: new Date().toISOString() })
    .eq('id', matchId)
  await supabase
    .from('users')
    .update({ status: 'idle', match_id: null })
    .eq('match_id', matchId)
}

/**
 * Cleanup of stale state. Called opportunistically from endpoints so the
 * system self-heals without a cron job (though a cron is recommended in
 * production — see README).
 */
export async function runCleanup(): Promise<void> {
  const supabase = getAdminClient()
  const now = Date.now()

  // Time out users who have been waiting too long.
  const waitCutoff = new Date(now - WAITING_TIMEOUT_MS).toISOString()
  await supabase
    .from('users')
    .update({ status: 'idle', match_id: null })
    .eq('status', 'waiting')
    .lt('last_seen', waitCutoff)

  // Expire inactive sessions entirely.
  const sessionCutoff = new Date(now - SESSION_TTL_MS).toISOString()
  const { data: stale } = await supabase
    .from('users')
    .select('match_id')
    .lt('last_seen', sessionCutoff)
    .not('match_id', 'is', null)

  // End matches tied to expired users.
  const matchIds = Array.from(
    new Set((stale ?? []).map((r: { match_id: string | null }) => r.match_id).filter(Boolean)),
  ) as string[]
  if (matchIds.length > 0) {
    await supabase
      .from('matches')
      .update({ status: 'ended', ended_at: new Date().toISOString() })
      .in('id', matchIds)
      .eq('status', 'active')
  }

  await supabase
    .from('users')
    .update({ status: 'ended', match_id: null })
    .lt('last_seen', sessionCutoff)
    .neq('status', 'ended')

  await cleanupRateLimits().catch(() => {})
}

export type PublicMatch = {
  matchId: string
  partnerName: string
  status: 'active' | 'ended'
}

/**
 * Fetch a match for a given user, returning ONLY privacy-safe fields:
 * the partner's display name and id. No location, no coordinates, no IP.
 */
export async function getMatchForUser(
  userId: string,
  matchId: string,
): Promise<PublicMatch | null> {
  const supabase = getAdminClient()
  const { data: match } = await supabase
    .from('matches')
    .select('id, user1_id, user2_id, status')
    .eq('id', matchId)
    .maybeSingle()

  if (!match) return null
  // Access control: the requesting user must be part of this match.
  if (match.user1_id !== userId && match.user2_id !== userId) return null

  const partnerId = match.user1_id === userId ? match.user2_id : match.user1_id
  const { data: partner } = await supabase
    .from('users')
    .select('display_name')
    .eq('id', partnerId)
    .maybeSingle()

  return {
    matchId: match.id,
    partnerName: partner?.display_name ?? 'Student',
    status: match.status,
  }
}

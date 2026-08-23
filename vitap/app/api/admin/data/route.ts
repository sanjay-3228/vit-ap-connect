import { NextResponse } from 'next/server'
import { isAdmin } from '@/lib/admin'
import { getAdminClient } from '@/lib/supabase/admin'
import { SESSION_TTL_MS } from '@/lib/config'

/**
 * Admin dashboard data. Returns system statistics, active matches, active
 * users and recent reports. Deliberately excludes any location/coordinate
 * information — none is stored persistently anyway.
 */
export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = getAdminClient()
  const activeSince = new Date(Date.now() - SESSION_TTL_MS).toISOString()

  const [
    { count: activeUsers },
    { count: waitingUsers },
    { count: activeMatchCount },
    { count: totalMatches },
    { count: totalReports },
    { data: matches },
    { data: reports },
  ] = await Promise.all([
    supabase
      .from('users')
      .select('*', { count: 'exact', head: true })
      .gte('last_seen', activeSince)
      .eq('is_banned', false),
    supabase
      .from('users')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'waiting'),
    supabase
      .from('matches')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'active'),
    supabase.from('matches').select('*', { count: 'exact', head: true }),
    supabase.from('reports').select('*', { count: 'exact', head: true }),
    supabase
      .from('matches')
      .select('id, status, created_at, ended_at, user1_id, user2_id')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('reports')
      .select('id, match_id, reporter_id, reported_user_id, reason, created_at')
      .order('created_at', { ascending: false })
      .limit(50),
  ])

  // Resolve display names for the matches/reports without exposing sensitive data.
  const userIds = new Set<string>()
  for (const m of matches ?? []) {
    userIds.add(m.user1_id)
    userIds.add(m.user2_id)
  }
  for (const r of reports ?? []) {
    userIds.add(r.reporter_id)
    userIds.add(r.reported_user_id)
  }

  const nameMap = new Map<string, { name: string; banned: boolean }>()
  if (userIds.size > 0) {
    const { data: users } = await supabase
      .from('users')
      .select('id, display_name, is_banned')
      .in('id', Array.from(userIds))
    for (const u of users ?? []) {
      nameMap.set(u.id, { name: u.display_name, banned: u.is_banned })
    }
  }

  const activeMatches = (matches ?? []).map((m) => ({
    id: m.id,
    createdAt: m.created_at,
    user1: nameMap.get(m.user1_id)?.name ?? 'Unknown',
    user2: nameMap.get(m.user2_id)?.name ?? 'Unknown',
    user1Id: m.user1_id,
    user2Id: m.user2_id,
  }))

  const recentReports = (reports ?? []).map((r) => ({
    id: r.id,
    matchId: r.match_id,
    reason: r.reason,
    createdAt: r.created_at,
    reporter: nameMap.get(r.reporter_id)?.name ?? 'Unknown',
    reported: nameMap.get(r.reported_user_id)?.name ?? 'Unknown',
    reportedUserId: r.reported_user_id,
    reportedBanned: nameMap.get(r.reported_user_id)?.banned ?? false,
  }))

  return NextResponse.json({
    stats: {
      activeUsers: activeUsers ?? 0,
      waitingUsers: waitingUsers ?? 0,
      activeMatches: activeMatchCount ?? 0,
      totalMatches: totalMatches ?? 0,
      totalReports: totalReports ?? 0,
    },
    activeMatches,
    recentReports,
  })
}

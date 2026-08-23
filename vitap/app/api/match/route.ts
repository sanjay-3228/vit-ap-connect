import { NextResponse, type NextRequest } from 'next/server'
import { getCurrentUser, touchUser } from '@/lib/session'
import {
  enterPoolAndMatch,
  leavePool,
  endMatch,
  getMatchForUser,
  runCleanup,
} from '@/lib/matching'
import { checkRateLimit } from '@/lib/rateLimit'
import { getClientIp } from '@/lib/request'
import { MAX_MATCH_REQUESTS_PER_HOUR } from '@/lib/config'

/**
 * POST /api/match  { action }
 *   enter  -> join the waiting pool and try to match (rate limited)
 *   status -> poll current match state
 *   cancel -> leave the waiting pool
 *   end    -> end the current match
 *   new    -> end current match (if any) and rejoin the pool
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Session expired.', code: 'SESSION_EXPIRED' }, { status: 401 })
  }
  if (user.is_banned) {
    return NextResponse.json({ error: 'This session has been suspended.' }, { status: 403 })
  }

  let action = ''
  try {
    const body = await req.json()
    action = String(body?.action ?? '')
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  // Opportunistic self-healing cleanup (non-blocking best effort).
  void runCleanup().catch(() => {})

  await touchUser(user.id)

  switch (action) {
    case 'enter':
    case 'new': {
      if (!user.eligible) {
        return NextResponse.json(
          { error: 'You must verify you are within the campus area first.', code: 'NOT_ELIGIBLE' },
          { status: 403 },
        )
      }

      // Rate-limit only actual pool-entry actions. Polling `status` never
      // consumes attempts, and an already-waiting user can safely retry the
      // enter request without burning another slot.
      if (action === 'enter' && user.status === 'waiting') {
        return NextResponse.json({ status: 'waiting' })
      }

      const ip = getClientIp(req)
      const rl = await checkRateLimit(
        `${user.id}:${ip}`,
        'match_request',
        MAX_MATCH_REQUESTS_PER_HOUR,
        60 * 60 * 1000,
      )
      if (!rl.allowed) {
        return NextResponse.json(
          { error: 'Too many match attempts. Please wait a while and try again.', code: 'RATE_LIMITED' },
          { status: 429 },
        )
      }

      if (action === 'new' && user.match_id) {
        await endMatch(user.match_id)
      }

      const matchId = await enterPoolAndMatch(user.id)
      if (matchId) {
        const match = await getMatchForUser(user.id, matchId)
        return NextResponse.json({ status: 'matched', match })
      }
      return NextResponse.json({ status: 'waiting' })
    }

    case 'status': {
      // Re-read fresh state (a partner may have matched with us).
      const fresh = await getCurrentUser()
      if (!fresh) {
        return NextResponse.json({ status: 'expired' })
      }
      if (fresh.status === 'matched' && fresh.match_id) {
        const match = await getMatchForUser(fresh.id, fresh.match_id)
        if (match && match.status === 'active') {
          return NextResponse.json({ status: 'matched', match })
        }
        return NextResponse.json({ status: 'ended' })
      }
      if (fresh.status === 'waiting') {
        return NextResponse.json({ status: 'waiting' })
      }
      return NextResponse.json({ status: 'idle' })
    }

    case 'cancel': {
      await leavePool(user.id)
      return NextResponse.json({ status: 'idle' })
    }

    case 'end': {
      if (user.match_id) await endMatch(user.match_id)
      return NextResponse.json({ status: 'idle' })
    }

    default:
      return NextResponse.json({ error: 'Unknown action.' }, { status: 400 })
  }
}

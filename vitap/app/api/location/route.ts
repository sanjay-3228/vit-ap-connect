import { NextResponse, type NextRequest } from 'next/server'
import { getAdminClient } from '@/lib/supabase/admin'
import { getCurrentUser } from '@/lib/session'
import { verifyEligibility } from '@/lib/geolocation'

/**
 * POST: verify a user is within the campus radius.
 *
 * Security notes:
 *  - The server independently recomputes eligibility from raw coordinates.
 *    A client-supplied "isWithin4Km" flag is never trusted.
 *  - Raw coordinates are used only transiently for this check and are
 *    NEVER persisted to the database. We store only a boolean `eligible`.
 *  - The exact distance is never returned to the client.
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Session expired.' }, { status: 401 })
  }
  if (user.is_banned) {
    return NextResponse.json({ error: 'This session has been suspended.' }, { status: 403 })
  }

  let body: { latitude?: unknown; longitude?: unknown; accuracy?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const lat = Number(body.latitude)
  const lng = Number(body.longitude)
  const accuracy = body.accuracy === undefined ? undefined : Number(body.accuracy)

  const result = verifyEligibility(lat, lng, accuracy)

  if (!result.ok) {
    if (result.reason === 'inaccurate') {
      return NextResponse.json(
        {
          eligible: false,
          retry: true,
          error: 'Your location reading was too imprecise. Please try again.',
        },
        { status: 200 },
      )
    }
    return NextResponse.json(
      { eligible: false, error: 'We couldn\u2019t read a valid location. Please try again.' },
      { status: 400 },
    )
  }

  // Persist ONLY the boolean eligibility. No coordinates stored.
  const supabase = getAdminClient()
  await supabase
    .from('users')
    .update({ eligible: result.eligible, last_seen: new Date().toISOString() })
    .eq('id', user.id)

  return NextResponse.json({ eligible: result.eligible })
}

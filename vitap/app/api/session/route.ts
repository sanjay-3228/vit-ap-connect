import { NextResponse, type NextRequest } from 'next/server'
import { getAdminClient } from '@/lib/supabase/admin'
import { ensureSessionId, getCurrentUser } from '@/lib/session'
import { validateName } from '@/lib/validation'

/** GET: return the current session's public state. */
export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ user: null })
  return NextResponse.json({
    user: {
      id: user.id,
      displayName: user.display_name,
      status: user.status,
      eligible: user.eligible,
      matchId: user.match_id,
      banned: user.is_banned,
    },
  })
}

/**
 * POST: create/update the anonymous session with a display name.
 * Establishes the httpOnly session cookie. Name is sanitized & validated.
 */
export async function POST(req: NextRequest) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const name = validateName((body as { name?: unknown })?.name)
  if (!name.ok) {
    return NextResponse.json({ error: name.error }, { status: 400 })
  }

  const sessionId = await ensureSessionId()
  const supabase = getAdminClient()

  // Upsert on session_id. Reset transient state for a fresh start,
  // but preserve a ban if present.
  const { data: existing } = await supabase
    .from('users')
    .select('id, is_banned')
    .eq('session_id', sessionId)
    .maybeSingle()

  if (existing?.is_banned) {
    return NextResponse.json(
      { error: 'This session has been suspended.' },
      { status: 403 },
    )
  }

  const { data, error } = await supabase
    .from('users')
    .upsert(
      {
        session_id: sessionId,
        display_name: name.value,
        status: 'idle',
        eligible: false,
        match_id: null,
        last_seen: new Date().toISOString(),
      },
      { onConflict: 'session_id' },
    )
    .select('id, display_name')
    .single()

  if (error || !data) {
    return NextResponse.json({ error: 'Could not start session.' }, { status: 500 })
  }

  return NextResponse.json({ id: data.id, displayName: data.display_name })
}

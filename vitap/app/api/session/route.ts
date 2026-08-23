import { NextResponse, type NextRequest } from 'next/server'
import { getAdminClient } from '@/lib/supabase/admin'
import {
  ensureSessionId,
  getCurrentUser,
} from '@/lib/session'
import { validateName } from '@/lib/validation'

/** GET: return the current session's public state. */
export async function GET() {
  try {
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({
        user: null,
      })
    }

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
  } catch (error) {
    console.error('SESSION GET ERROR:', error)

    return NextResponse.json(
      {
        error: 'Could not load session.',
      },
      {
        status: 500,
      },
    )
  }
}

/**
 * POST: create/update anonymous session.
 */
export async function POST(req: NextRequest) {
  try {
    let body: unknown

    try {
      body = await req.json()
    } catch {
      return NextResponse.json(
        {
          error: 'Invalid request.',
        },
        {
          status: 400,
        },
      )
    }

    const name = validateName(
      (body as { name?: unknown })?.name,
    )

    if (!name.ok) {
      return NextResponse.json(
        {
          error: name.error,
        },
        {
          status: 400,
        },
      )
    }

    const sessionId = await ensureSessionId()
    const supabase = getAdminClient()

    const {
      data: existing,
      error: existingError,
    } = await supabase
      .from('users')
      .select('id, is_banned')
      .eq('session_id', sessionId)
      .maybeSingle()

    if (existingError) {
      console.error(
        'SUPABASE EXISTING USER ERROR:',
        existingError,
      )

      return NextResponse.json(
        {
          error: existingError.message,
        },
        {
          status: 500,
        },
      )
    }

    if (existing?.is_banned) {
      return NextResponse.json(
        {
          error:
            'This session has been suspended.',
        },
        {
          status: 403,
        },
      )
    }

    const {
      data,
      error,
    } = await supabase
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
        {
          onConflict: 'session_id',
        },
      )
      .select('id, display_name')
      .single()

    if (error || !data) {
      console.error(
        'SUPABASE UPSERT ERROR:',
        error,
      )

      return NextResponse.json(
        {
          error:
            error?.message ??
            'Could not start session.',
        },
        {
          status: 500,
        },
      )
    }

    return NextResponse.json({
      id: data.id,
      displayName: data.display_name,
    })
  } catch (error) {
    console.error(
      'SESSION POST UNEXPECTED ERROR:',
      error,
    )

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Could not start session.',
      },
      {
        status: 500,
      },
    )
  }
}
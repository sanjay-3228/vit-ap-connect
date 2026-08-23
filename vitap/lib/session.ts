import { cookies } from 'next/headers'
import { randomUUID } from 'crypto'
import { getAdminClient } from './supabase/admin'

const SESSION_COOKIE = 'vitap_session'

export type SessionUser = {
  id: string
  session_id: string
  display_name: string
  status: 'idle' | 'waiting' | 'matched' | 'ended'
  is_banned: boolean
  match_id: string | null
  eligible: boolean
}

/** Read the session id from the httpOnly cookie (undefined if none). */
export async function getSessionId(): Promise<string | undefined> {
  const store = await cookies()
  return store.get(SESSION_COOKIE)?.value
}

/** Create or reuse a session id, persisting it in an httpOnly secure cookie. */
export async function ensureSessionId(): Promise<string> {
  const store = await cookies()
  const existing = store.get(SESSION_COOKIE)?.value
  if (existing) return existing

  const sessionId = randomUUID()
  store.set(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 6, // 6 hours
  })
  return sessionId
}

/** Clear the session cookie. */
export async function clearSession(): Promise<void> {
  const store = await cookies()
  store.delete(SESSION_COOKIE)
}

/** Load the current user row (by session cookie), if any. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const sessionId = await getSessionId()
  if (!sessionId) return null

  const supabase = getAdminClient()
  const { data } = await supabase
    .from('users')
    .select('id, session_id, display_name, status, is_banned, match_id, eligible')
    .eq('session_id', sessionId)
    .maybeSingle()

  return (data as SessionUser | null) ?? null
}

/** Update last_seen heartbeat for the current session. */
export async function touchUser(userId: string): Promise<void> {
  const supabase = getAdminClient()
  await supabase.from('users').update({ last_seen: new Date().toISOString() }).eq('id', userId)
}

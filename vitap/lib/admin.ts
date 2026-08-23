import { cookies } from 'next/headers'
import { createHmac, timingSafeEqual } from 'crypto'

/**
 * Minimal admin session using a signed cookie. The admin password is stored
 * only in the ADMIN_PASSWORD env var and never sent to the client. We set a
 * signed token cookie (HMAC of a constant marker with the password) so we can
 * verify sessions without a DB table.
 */

const COOKIE_NAME = 'vitap_admin'
const MARKER = 'vitap-admin-v1'

function sign(secret: string): string {
  return createHmac('sha256', secret).update(MARKER).digest('hex')
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  if (ab.length !== bb.length) return false
  return timingSafeEqual(ab, bb)
}

export function verifyPassword(input: string): boolean {
  const expected = process.env.ADMIN_PASSWORD
  if (!expected) return false
  if (typeof input !== 'string' || input.length === 0) return false
  return safeEqual(input, expected)
}

export async function createAdminSession(): Promise<void> {
  const secret = process.env.ADMIN_PASSWORD
  if (!secret) throw new Error('ADMIN_PASSWORD is not configured')
  const cookieStore = await cookies()
  cookieStore.set(COOKIE_NAME, sign(secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 8, // 8 hours
  })
}

export async function destroyAdminSession(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(COOKIE_NAME)
}

export async function isAdmin(): Promise<boolean> {
  const secret = process.env.ADMIN_PASSWORD
  if (!secret) return false
  const cookieStore = await cookies()
  const token = cookieStore.get(COOKIE_NAME)?.value
  if (!token) return false
  return safeEqual(token, sign(secret))
}

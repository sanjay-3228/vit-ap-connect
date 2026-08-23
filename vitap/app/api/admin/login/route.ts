import { NextResponse } from 'next/server'
import { verifyPassword, createAdminSession, destroyAdminSession } from '@/lib/admin'
import { getClientIp } from '@/lib/request'
import { checkRateLimit } from '@/lib/rateLimit'

export async function POST(req: Request) {
  const ip = getClientIp(req)
  // Throttle brute-force attempts on the admin password.
  const rl = await checkRateLimit(`admin-login:${ip}`, 'admin-login', 10, 60 * 1000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many attempts. Please wait a minute and try again.' },
      { status: 429 },
    )
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const password = (body as { password?: unknown })?.password
  if (typeof password !== 'string' || !verifyPassword(password)) {
    return NextResponse.json({ error: 'Incorrect password.' }, { status: 401 })
  }

  await createAdminSession()
  return NextResponse.json({ ok: true })
}

export async function DELETE() {
  await destroyAdminSession()
  return NextResponse.json({ ok: true })
}

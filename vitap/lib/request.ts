/**
 * Best-effort client IP extraction for rate limiting. Never displayed to
 * users; used only as a coarse abuse-prevention key. Accepts any Request-like
 * object with headers (NextRequest or the standard Request).
 */
export function getClientIp(req: { headers: Headers }): string {
  const fwd = req.headers.get('x-forwarded-for')
  if (fwd) return fwd.split(',')[0].trim()
  return req.headers.get('x-real-ip') ?? 'unknown'
}

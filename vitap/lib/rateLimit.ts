import { getAdminClient } from './supabase/admin'

/**
 * Simple DB-backed sliding-window rate limiter. Records one row per action
 * and counts rows within the window. Suitable for the low volumes here and
 * works across serverless instances (unlike in-memory counters).
 */
export async function checkRateLimit(
  key: string,
  action: string,
  limit: number,
  windowMs: number,
): Promise<{ allowed: boolean; remaining: number }> {
  const supabase = getAdminClient()
  const since = new Date(Date.now() - windowMs).toISOString()

  const { count } = await supabase
    .from('rate_limits')
    .select('id', { count: 'exact', head: true })
    .eq('key', key)
    .eq('action', action)
    .gte('created_at', since)

  const used = count ?? 0
  if (used >= limit) {
    return { allowed: false, remaining: 0 }
  }

  await supabase.from('rate_limits').insert({ key, action })
  return { allowed: true, remaining: Math.max(0, limit - used - 1) }
}

/** Best-effort cleanup of old rate-limit rows. */
export async function cleanupRateLimits(olderThanMs = 2 * 60 * 60 * 1000): Promise<void> {
  const supabase = getAdminClient()
  const cutoff = new Date(Date.now() - olderThanMs).toISOString()
  await supabase.from('rate_limits').delete().lt('created_at', cutoff)
}

import { getAdminClient } from './supabase/admin'

/**
 * Database-backed sliding-window rate limiter.
 * The SQL function takes an advisory transaction lock per key/bucket so two
 * concurrent serverless requests cannot both pass the limit at the same time.
 */
export async function checkRateLimit(
  key: string,
  action: string,
  limit: number,
  windowMs: number,
): Promise<{ allowed: boolean; remaining: number }> {
  const supabase = getAdminClient()

  const { data, error } = await supabase.rpc('consume_rate_limit', {
    p_bucket_key: key,
    p_bucket: action,
    p_limit: limit,
    p_window_ms: windowMs,
  })

  if (error || !data || typeof data !== 'object') {
    // Fail closed for protected actions if the limiter is unavailable.
    return { allowed: false, remaining: 0 }
  }

  const result = data as { allowed?: unknown; remaining?: unknown }
  return {
    allowed: result.allowed === true,
    remaining:
      typeof result.remaining === 'number' && Number.isFinite(result.remaining)
        ? Math.max(0, result.remaining)
        : 0,
  }
}

/** Best-effort cleanup of old rate-limit rows. */
export async function cleanupRateLimits(olderThanMs = 2 * 60 * 60 * 1000): Promise<void> {
  const supabase = getAdminClient()
  const cutoff = new Date(Date.now() - olderThanMs).toISOString()
  await supabase.from('rate_limits').delete().lt('window_start', cutoff)
}

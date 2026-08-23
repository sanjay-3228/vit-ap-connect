import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Server-only Supabase client using the SERVICE ROLE key.
 * This BYPASSES Row Level Security and must NEVER be imported into a client
 * component. It is the single trusted path for all reads/writes in this
 * anonymous, session-based app.
 */
let cached: SupabaseClient | null = null

export function getAdminClient(): SupabaseClient {
  if (cached) return cached

  const url = process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceKey) {
    throw new Error(
      'Missing Supabase server credentials (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).',
    )
  }

  cached = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return cached
}

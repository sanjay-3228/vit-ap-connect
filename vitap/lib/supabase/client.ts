import { createClient } from '@supabase/supabase-js'

export function getBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!url || !key) {
    throw new Error('Missing public Supabase environment variables.')
  }

  return createClient(url, key)
}
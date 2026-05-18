// src/lib/supabase/client.ts
// Use this in Client Components ('use client')
import { createBrowserClient } from '@supabase/ssr'

const noopClient = {
  auth: {
    getUser: () => Promise.resolve({ data: { user: null }, error: null }),
    signOut: () => Promise.resolve({ error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    signInWithOAuth: () => Promise.resolve({ data: null, error: null }),
  },
  from: () => ({ select: () => Promise.resolve({ data: [], error: null }) }),
} as unknown as ReturnType<typeof createBrowserClient>

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return noopClient
  return createBrowserClient(url, key)
}
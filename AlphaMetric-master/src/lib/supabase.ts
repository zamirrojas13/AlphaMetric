import { createBrowserClient, createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

// ─── Types ────────────────────────────────────────────────────────────────────
export type Database = {
  public: {
    Tables: {
      portfolios: {
        Row: { id: string; user_id: string; name: string; created_at: string }
        Insert: { user_id: string; name: string }
        Update: { name?: string }
        Relationships: []
      }
      positions: {
        Row: {
          id: string; portfolio_id: string; symbol: string
          shares: number; avg_cost: number; purchase_date: string | null
          name: string | null; transactions: unknown; created_at: string
        }
        Insert: {
          portfolio_id: string; symbol: string; shares: number; avg_cost: number
          purchase_date?: string | null; name?: string | null; transactions?: unknown
        }
        Update: { shares?: number; avg_cost?: number; purchase_date?: string | null; name?: string | null; transactions?: unknown }
        Relationships: []
      }
      watchlist: {
        Row: { id: string; user_id: string; symbol: string; added_at: string }
        Insert: { user_id: string; symbol: string }
        Update: { symbol?: string }
        Relationships: []
      }
      ai_reports: {
        Row: {
          id: string; user_id: string; symbol: string
          report_type: string; content: string; verdict: string; created_at: string
        }
        Insert: { user_id: string; symbol: string; report_type: string; content: string; verdict: string }
        Update: { content?: string; verdict?: string }
        Relationships: []
      }
      dcf_snapshots: {
        Row: {
          id: string; user_id: string; symbol: string
          inputs: Record<string, number>; fair_value: number; created_at: string
        }
        Insert: { user_id: string; symbol: string; inputs: Record<string, number>; fair_value: number }
        Update: { inputs?: Record<string, number>; fair_value?: number }
        Relationships: []
      }
      snaptrade_users: {
        Row: {
          id: string; user_id: string
          snaptrade_user_id: string; snaptrade_user_secret: string; created_at: string
        }
        Insert: { user_id: string; snaptrade_user_id: string; snaptrade_user_secret: string }
        Update: { snaptrade_user_secret?: string }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
  }
}

// ─── Browser client (for Client Components) ───────────────────────────────────
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// ─── Server client (for Server Components + Route Handlers) ──────────────────
export async function createServerSupabaseClient() {
  const cookieStore = await cookies()
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll()         { return cookieStore.getAll() },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {}
        },
      },
    }
  )
}
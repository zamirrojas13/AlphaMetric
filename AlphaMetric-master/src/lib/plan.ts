import type { User } from '@supabase/supabase-js'

export type UserPlan = 'pro' | 'free'

// Top 10 stocks accessible on free plan (Compare + DCF)
export const FREE_TOP_STOCKS = ['AAPL','MSFT','NVDA','GOOGL','AMZN','META','TSLA','JPM','V','NFLX'] as const
export type FreeStock = typeof FREE_TOP_STOCKS[number]

export function getUserPlan(user: User | null): UserPlan {
  if (!user) return 'free'
  const meta = user.user_metadata ?? {}
  if (meta.plan === 'pro') return 'pro'
  if (meta.trial_ends_at && new Date(meta.trial_ends_at) > new Date()) return 'pro'
  // Existing users with no metadata → pro (grandfathered)
  if (!meta.plan && !meta.trial_ends_at) return 'pro'
  return 'free'
}

export function trialDaysLeft(user: User | null): number | null {
  const meta = user?.user_metadata ?? {}
  if (!meta.trial_ends_at) return null
  const ms = new Date(meta.trial_ends_at).getTime() - Date.now()
  return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)))
}

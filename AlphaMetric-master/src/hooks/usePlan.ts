'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { getUserPlan, type UserPlan } from '@/lib/plan'

export function usePlan() {
  // Default 'pro' to avoid flash of locked content on initial render
  const [plan, setPlan] = useState<UserPlan>('pro')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      // No Supabase configured → treat as pro for local dev
      setPlan(user ? getUserPlan(user) : 'pro')
      setReady(true)
    }).catch(() => setReady(true))
  }, [])

  return { plan, ready, isPro: plan === 'pro' }
}

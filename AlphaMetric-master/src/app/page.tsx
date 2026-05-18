// Landing page — redirects logged-in users to /dashboard
import { redirect } from 'next/navigation'
import { createServerSupabaseClient } from '@/lib/supabase'
import LandingPage from '@/components/landing/LandingPage'

export default async function Home() {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) redirect('/dashboard')
  } catch {
    // Supabase not configured yet — show landing
  }
  return <LandingPage />
}
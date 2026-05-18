import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getSnaptradeClient } from '@/lib/snaptrade'

// GET /api/snaptrade/connect
// Returns a redirect URL to the SnapTrade brokerage connection portal.
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any
  const { data: snap } = await db
    .from('snaptrade_users')
    .select('snaptrade_user_id, snaptrade_user_secret')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!snap?.snaptrade_user_id) {
    return NextResponse.json({ error: 'Not registered with SnapTrade' }, { status: 400 })
  }

  const snaptrade = getSnaptradeClient()
  try {
    const res = await snaptrade.authentication.loginSnapTradeUser({
      userId:     snap.snaptrade_user_id as string,
      userSecret: snap.snaptrade_user_secret as string,
    })
    const redirectURI = (res.data as { redirectURI?: string; loginLink?: string }).redirectURI
                     ?? (res.data as { redirectURI?: string; loginLink?: string }).loginLink
    return NextResponse.json({ url: redirectURI })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
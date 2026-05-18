import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getSnaptradeClient } from '@/lib/snaptrade'

export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any

  // Check if already registered in our DB
  const { data: existing } = await db
    .from('snaptrade_users')
    .select('snaptrade_user_id, snaptrade_user_secret')
    .eq('user_id', user.id)
    .maybeSingle()

  if (existing?.snaptrade_user_id) {
    return NextResponse.json({
      userId:     existing.snaptrade_user_id as string,
      userSecret: existing.snaptrade_user_secret as string,
    })
  }

  const snaptrade = getSnaptradeClient()

  // Helper: register and save
  async function registerAndSave(): Promise<{ userId: string; userSecret: string }> {
    const res = await snaptrade.authentication.registerSnapTradeUser({ userId: user!.id })
    const { userId, userSecret } = res.data as { userId: string; userSecret: string }
    if (!userId || !userSecret) throw new Error('SnapTrade returned empty credentials')

    const { error: insertErr } = await db.from('snaptrade_users').insert({
      user_id:               user!.id,
      snaptrade_user_id:     userId,
      snaptrade_user_secret: userSecret,
    })
    if (insertErr) throw new Error('DB save failed: ' + insertErr.message)

    return { userId, userSecret }
  }

  try {
    const creds = await registerAndSave()
    return NextResponse.json(creds)
  } catch (err: unknown) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const snapErr = err as any
    const code = snapErr?.responseBody?.code ?? snapErr?.response?.data?.code

    // SnapTrade code 1010 = "user already exists" — user was registered in a
    // previous session but our DB record was never saved. Delete and re-register.
    if (code === '1010' || snapErr?.responseBody?.detail?.includes('already exist')) {
      try {
        await snaptrade.authentication.deleteSnapTradeUser({ userId: user.id })
        const creds = await registerAndSave()
        return NextResponse.json(creds)
      } catch (retryErr: unknown) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const msg = (retryErr as any)?.responseBody?.detail ?? (retryErr instanceof Error ? retryErr.message : String(retryErr))
        return NextResponse.json({ error: msg }, { status: 500 })
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const msg = snapErr?.responseBody?.detail ?? (err instanceof Error ? err.message : String(err))
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
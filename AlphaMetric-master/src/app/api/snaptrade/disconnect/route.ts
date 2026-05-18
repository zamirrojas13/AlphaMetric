import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getSnaptradeClient } from '@/lib/snaptrade'

// DELETE /api/snaptrade/disconnect
export async function DELETE() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any
  const { data: snap } = await db
    .from('snaptrade_users')
    .select('snaptrade_user_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!snap?.snaptrade_user_id) return NextResponse.json({ ok: true })

  const snaptrade = getSnaptradeClient()
  try {
    await snaptrade.authentication.deleteSnapTradeUser({
      userId: snap.snaptrade_user_id as string,
    })
  } catch {
    // Best-effort — remove our record even if SnapTrade API fails
  }

  await db.from('snaptrade_users').delete().eq('user_id', user.id)
  return NextResponse.json({ ok: true })
}
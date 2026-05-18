import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getSnaptradeClient } from '@/lib/snaptrade'

export interface SnapHolding {
  symbol:      string
  description: string
  quantity:    number
  price:       number
  marketValue: number
  currency:    string
  accountId:   string
  accountName: string
}

export interface SnapAccount {
  id:       string
  name:     string
  type:     string
  currency: string
  balance:  number
}

// GET /api/snaptrade/holdings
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
    return NextResponse.json({ connected: false, accounts: [], holdings: [] })
  }

  const snaptrade = getSnaptradeClient()
  try {
    const [accountsRes, holdingsRes] = await Promise.all([
      snaptrade.accountInformation.listUserAccounts({
        userId:     snap.snaptrade_user_id as string,
        userSecret: snap.snaptrade_user_secret as string,
      }),
      snaptrade.accountInformation.getAllUserHoldings({
        userId:     snap.snaptrade_user_id as string,
        userSecret: snap.snaptrade_user_secret as string,
      }),
    ])

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawAccounts: any[] = Array.isArray(accountsRes.data) ? accountsRes.data : []
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawHoldings: any[] = Array.isArray(holdingsRes.data) ? holdingsRes.data : []

    const accounts: SnapAccount[] = rawAccounts.map(a => ({
      id:       a.id ?? '',
      name:     a.name ?? a.number ?? 'Account',
      type:     a.type ?? '',
      currency: a.currency ?? 'USD',
      balance:  Number(a.buying_power ?? a.cash ?? 0),
    }))

    const holdings: SnapHolding[] = []
    for (const accountData of rawHoldings) {
      const accountId   = accountData.account?.id ?? ''
      const accountName = accountData.account?.name ?? accountData.account?.number ?? 'Account'
      const positions   = accountData.positions ?? []
      for (const pos of positions) {
        const sym = pos.symbol?.symbol?.symbol
                 ?? pos.symbol?.symbol
                 ?? pos.symbol?.ticker
                 ?? ''
        if (!sym) continue
        holdings.push({
          symbol:      sym,
          description: pos.symbol?.symbol?.description ?? pos.symbol?.description ?? sym,
          quantity:    Number(pos.units ?? 0),
          price:       Number(pos.price ?? 0),
          marketValue: Number(pos.units ?? 0) * Number(pos.price ?? 0),
          currency:    pos.symbol?.symbol?.currency?.code ?? 'USD',
          accountId,
          accountName,
        })
      }
    }

    return NextResponse.json({ connected: true, accounts, holdings })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
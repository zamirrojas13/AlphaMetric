'use client'
import AppShell from '@/components/layout/AppShell'
import Link from 'next/link'
import { useState, useEffect } from 'react'
import StockLogo from '@/components/ui/StockLogo'

interface Holding {
  name: string
  sym: string | null
  cusip: string
  value: number
  shares: number
  pct: number
  change: 'new' | 'increased' | 'decreased' | 'unchanged' | 'sold'
  changePct: number | null
  shareChange: number | null
  putCall: string | null
}

interface Investor {
  id: string
  name: string
  fund: string
  filingDate: string
  totalValue: number
  holdings: Holding[]
  sold: Holding[]
  options: Holding[]
}

function fmtVal(n: number) {
  if (n >= 1e9) return '$' + (n / 1e9).toFixed(1) + 'B'
  if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M'
  if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K'
  return '$' + n
}

function fmtShares(n: number) {
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(0) + 'K'
  return n.toLocaleString()
}

// Quarter label from ISO date string e.g. "2024-11-14" → "Q3 2024"
function quarterLabel(dateStr: string) {
  const d = new Date(dateStr)
  const q = Math.ceil((d.getMonth() + 1) / 3)
  return `Q${q} ${d.getFullYear()}`
}

// Activity rows = anything that changed (new/increased/decreased/sold)
function buildActivity(holdings: Holding[], sold: Holding[]) {
  const changed = holdings.filter(h => h.change !== 'unchanged')
  const allSold = sold.map(h => ({ ...h, change: 'sold' as const }))
  // Sort: buys first, then reduces, then sells
  const order = { new: 0, increased: 1, decreased: 2, sold: 3, unchanged: 4 }
  return [...changed, ...allSold].sort((a, b) => order[a.change] - order[b.change])
}

function ActivityLabel({ change, changePct }: { change: Holding['change']; changePct: number | null }) {
  if (change === 'new')       return <span style={{ color: 'var(--green)' }}>Buy</span>
  if (change === 'sold')      return <span style={{ color: 'var(--red)' }}>Sell</span>
  if (change === 'increased') return <span style={{ color: 'var(--green)' }}>Add {changePct !== null ? `${Math.abs(changePct).toFixed(2)}%` : ''}</span>
  if (change === 'decreased') return <span style={{ color: 'var(--red)' }}>Reduce {changePct !== null ? `${Math.abs(changePct).toFixed(2)}%` : ''}</span>
  return null
}

export default function SuperInvestorsPage() {
  const [investors, setInvestors] = useState<Investor[]>([])
  const [loading, setLoading]     = useState(true)
  const [selected, setSelected]   = useState<string>('')
  const [tab, setTab]             = useState<'holdings' | 'activity'>('holdings')

  useEffect(() => {
    fetch('/api/super-investors')
      .then(r => r.json())
      .then(d => { setInvestors(d); if (d.length > 0) setSelected(d[0].id) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const active   = investors.find(i => i.id === selected)
  const activity = active ? buildActivity(active.holdings, active.sold) : []

  return (
    <AppShell>
      <div className="max-w-6xl">
        {/* Page header */}
        <div className="mb-6">
          <div className="text-[9px] uppercase tracking-[2px] mb-1" style={{ color: 'var(--gold)' }}>Super Investors</div>
          <h1 className="font-serif text-3xl">13F Filings Tracker</h1>
          <div className="text-[12px] mt-1" style={{ color: 'var(--text-dim)' }}>Latest SEC 13F filings — updated quarterly</div>
        </div>

        {loading ? (
          <div className="card p-20 text-center text-[13px]" style={{ color: 'var(--text-faint)' }}>
            Fetching 13F filings from SEC EDGAR…<br />
            <span className="text-[11px]">This may take up to 30 seconds on first load</span>
          </div>
        ) : investors.length === 0 ? (
          <div className="card p-20 text-center text-[13px]" style={{ color: 'var(--text-faint)' }}>No data available</div>
        ) : (
          <div className="space-y-5">
            {/* Dropdown + meta row */}
            <div className="flex items-center gap-4 flex-wrap">
              <div className="relative">
                <select
                  value={selected}
                  onChange={e => { setSelected(e.target.value); setTab('holdings') }}
                  className="appearance-none pl-4 pr-10 py-2.5 rounded-xl text-[13px] font-semibold cursor-pointer"
                  style={{
                    background: 'var(--surface2)',
                    border: '1px solid var(--border)',
                    color: 'var(--text)',
                    outline: 'none',
                    minWidth: 260,
                  }}
                >
                  {investors.map(inv => (
                    <option key={inv.id} value={inv.id}>
                      {inv.name} — {inv.fund}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px]" style={{ color: 'var(--text-dim)' }}>▾</div>
              </div>

              {active && (
                <div className="flex items-center gap-5 text-[12px]" style={{ color: 'var(--text-dim)' }}>
                  <span>
                    <span style={{ color: 'var(--text-faint)' }}>AUM </span>
                    <span className="font-mono font-semibold" style={{ color: 'var(--gold)' }}>{fmtVal(active.totalValue * 1000)}</span>
                  </span>
                  <span>
                    <span style={{ color: 'var(--text-faint)' }}>Positions </span>
                    <span className="font-mono font-semibold">{active.holdings.length}</span>
                  </span>
                  <span>
                    <span style={{ color: 'var(--text-faint)' }}>Filed </span>
                    <span className="font-mono">{active.filingDate}</span>
                  </span>
                </div>
              )}
            </div>

            {/* Tab bar */}
            {active && (
              <div className="flex gap-2">
                {(['holdings', 'activity'] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className="px-4 py-1.5 rounded-lg text-[12px] font-medium capitalize"
                    style={{
                      background: tab === t ? 'var(--gold-dim)' : 'transparent',
                      color: tab === t ? 'var(--gold)' : 'var(--text-dim)',
                      border: '1px solid var(--border-dim)',
                    }}
                  >
                    {t === 'holdings' ? `Holdings (${active.holdings.length})` : `Activity (${activity.length})`}
                  </button>
                ))}
              </div>
            )}

            {/* Holdings table */}
            {active && tab === 'holdings' && (
              <div className="card overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-dim)', background: 'var(--surface2)' }}>
                      {['Stock', '% of Portfolio', 'Recent Activity', 'Shares', 'Value'].map(h => (
                        <th key={h} className="text-left px-5 py-2.5 text-[10px] uppercase tracking-[1.5px] font-bold" style={{ color: 'var(--gold)' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {active.holdings.map((h, i) => (
                      <tr key={h.cusip + i} style={{ borderBottom: '1px solid var(--border-dim)', background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)' }}>
                        {/* Stock */}
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5">
                            {h.sym ? (
                              <>
                                <StockLogo symbol={h.sym} size={28} rounded="rounded-md" />
                                <div>
                                  <Link href={`/stock/${h.sym}`} className="font-mono text-[12px] font-bold hover:opacity-70" style={{ color: 'var(--gold)' }}>{h.sym}</Link>
                                  <div className="text-[10px] truncate max-w-[160px]" style={{ color: 'var(--text-dim)' }}>{h.name}</div>
                                </div>
                              </>
                            ) : (
                              <div className="text-[12px] max-w-[200px] truncate" style={{ color: 'var(--text-dim)' }}>{h.name}</div>
                            )}
                          </div>
                        </td>
                        {/* % of portfolio */}
                        <td className="px-5 py-3">
                          {h.pct > 0 && (
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 rounded-full" style={{ background: 'var(--bg2)' }}>
                                <div className="h-1.5 rounded-full" style={{ width: `${Math.min(h.pct * 4, 100)}%`, background: 'var(--gold)' }} />
                              </div>
                              <span className="font-mono text-[12px]">{h.pct.toFixed(2)}%</span>
                            </div>
                          )}
                        </td>
                        {/* Recent activity */}
                        <td className="px-5 py-3 text-[12px] font-medium">
                          <ActivityLabel change={h.change} changePct={h.changePct} />
                        </td>
                        {/* Shares */}
                        <td className="px-5 py-3 font-mono text-[12px]" style={{ color: 'var(--text-dim)' }}>
                          {h.shares > 0 ? h.shares.toLocaleString() : '—'}
                        </td>
                        {/* Value */}
                        <td className="px-5 py-3 font-mono text-[12px]">
                          {h.value > 0 ? fmtVal(h.value * 1000) : '—'}
                        </td>
                      </tr>
                    ))}

                    {/* Option / short positions */}
                    {active.options.length > 0 && (
                      <>
                        <tr style={{ background: 'rgba(239,68,68,0.04)' }}>
                          <td colSpan={5} className="px-5 py-2 text-[10px] uppercase tracking-[1.5px] font-bold" style={{ color: 'var(--red)', borderBottom: '1px solid var(--border-dim)', borderTop: '1px solid var(--border-dim)' }}>
                            Option Positions
                          </td>
                        </tr>
                        {active.options.map((h, i) => {
                          const isShort = h.putCall?.toLowerCase() === 'put'
                          return (
                            <tr key={h.cusip + 'opt' + i} style={{ borderBottom: '1px solid var(--border-dim)', background: 'rgba(239,68,68,0.02)' }}>
                              <td className="px-5 py-3">
                                <div className="flex items-center gap-2.5">
                                  {h.sym ? (
                                    <>
                                      <StockLogo symbol={h.sym} size={28} rounded="rounded-md" />
                                      <div>
                                        <div className="flex items-center gap-1.5">
                                          <Link href={`/stock/${h.sym}`} className="font-mono text-[12px] font-bold hover:opacity-70" style={{ color: 'var(--gold)' }}>{h.sym}</Link>
                                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: isShort ? 'rgba(239,68,68,0.15)' : 'rgba(34,197,94,0.15)', color: isShort ? 'var(--red)' : 'var(--green)', border: `1px solid ${isShort ? 'rgba(239,68,68,0.3)' : 'rgba(34,197,94,0.3)'}`, letterSpacing: '0.05em' }}>
                                            {isShort ? 'SHORT' : 'CALL'}
                                          </span>
                                        </div>
                                        <div className="text-[10px] truncate max-w-[160px]" style={{ color: 'var(--text-dim)' }}>{h.name}</div>
                                      </div>
                                    </>
                                  ) : (
                                    <div className="text-[12px] max-w-[200px] truncate" style={{ color: 'var(--text-dim)' }}>{h.name}</div>
                                  )}
                                </div>
                              </td>
                              <td className="px-5 py-3" />
                              <td className="px-5 py-3" />
                              <td className="px-5 py-3 font-mono text-[12px]" style={{ color: 'var(--text-dim)' }}>{h.shares > 0 ? h.shares.toLocaleString() : '—'}</td>
                              <td className="px-5 py-3 font-mono text-[12px]">{h.value > 0 ? fmtVal(h.value * 1000) : '—'}</td>
                            </tr>
                          )
                        })}
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Activity table */}
            {active && tab === 'activity' && (
              <div className="card overflow-hidden">
                {activity.length === 0 ? (
                  <div className="p-16 text-center text-[13px]" style={{ color: 'var(--text-faint)' }}>No activity — all positions unchanged</div>
                ) : (
                  <table className="w-full">
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-dim)', background: 'var(--surface2)' }}>
                        {['Stock', 'Activity', 'Share Change', '% Change to Portfolio'].map(h => (
                          <th key={h} className="text-left px-5 py-2.5 text-[10px] uppercase tracking-[1.5px] font-bold" style={{ color: 'var(--gold)' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {/* Quarter section header */}
                      <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-dim)' }}>
                        <td colSpan={4} className="px-5 py-2 text-[11px] font-bold uppercase tracking-[1px]" style={{ color: 'var(--text-dim)' }}>
                          {quarterLabel(active.filingDate)}
                        </td>
                      </tr>
                      {activity.map((h, i) => (
                        <tr key={h.cusip + i} style={{ borderBottom: '1px solid var(--border-dim)', background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)' }}>
                          {/* Stock */}
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2.5">
                              {h.sym ? (
                                <>
                                  <StockLogo symbol={h.sym} size={28} rounded="rounded-md" />
                                  <div>
                                    <Link href={`/stock/${h.sym}`} className="font-mono text-[12px] font-bold hover:opacity-70" style={{ color: 'var(--gold)' }}>{h.sym}</Link>
                                    <div className="text-[10px] truncate max-w-[160px]" style={{ color: 'var(--text-dim)' }}>{h.name}</div>
                                  </div>
                                </>
                              ) : (
                                <div className="text-[12px] max-w-[200px] truncate" style={{ color: 'var(--text-dim)' }}>{h.name}</div>
                              )}
                            </div>
                          </td>
                          {/* Activity */}
                          <td className="px-5 py-3 text-[12px] font-semibold">
                            <ActivityLabel change={h.change} changePct={h.changePct} />
                          </td>
                          {/* Share change */}
                          <td className="px-5 py-3 font-mono text-[12px]" style={{ color: h.shareChange && h.shareChange > 0 ? 'var(--green)' : h.shareChange && h.shareChange < 0 ? 'var(--red)' : 'var(--text-dim)' }}>
                            {h.shareChange != null
                              ? (h.shareChange > 0 ? '+' : '') + fmtShares(h.shareChange)
                              : h.change === 'sold' && h.shares > 0
                                ? '-' + fmtShares(h.shares)
                                : '—'}
                          </td>
                          {/* % change to portfolio */}
                          <td className="px-5 py-3 font-mono text-[12px]" style={{ color: 'var(--text-dim)' }}>
                            {h.pct > 0 ? h.pct.toFixed(2) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  )
}
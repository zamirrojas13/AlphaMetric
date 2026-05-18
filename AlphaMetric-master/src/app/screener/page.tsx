'use client'
import AppShell from '@/components/layout/AppShell'
import StockLogo from '@/components/ui/StockLogo'
import Link from 'next/link'
import { usePlan } from '@/hooks/usePlan'
import { useState, useEffect } from 'react'

interface Stock {
  symbol: string; name: string; sector: string; industry: string; exchange: string
  price: number; priceChange: number; change: number; mktCap: number
  pe: number | null; pb: number | null; ps: number | null; pfcf: number | null; evEbitda: number | null
  eps: number | null; fcfPerShare: number | null
  netMargin: number | null; grossMargin: number | null; operatingMargin: number | null
  roe: number | null; roa: number | null; roic: number | null
  debtToEquity: number | null; currentRatio: number | null
  yearHigh: number | null; yearLow: number | null
  volume: number; beta: number | null; divYield: number
}

type SortCol = 'mktCap' | 'change' | 'price' | 'pe' | 'netMargin' | 'grossMargin' | 'roe' | 'roic' | 'debtToEquity'

const SECTORS = [
  '', 'Technology', 'Healthcare', 'Financials', 'Consumer Cyclical', 'Industrials',
  'Energy', 'Communication Services', 'Real Estate', 'Utilities', 'Basic Materials', 'Consumer Defensive',
]

const MIN_CAPS = [
  { label: 'Any',    value: '' },
  { label: '$300M+', value: '0.3' },
  { label: '$1B+',   value: '1' },
  { label: '$10B+',  value: '10' },
  { label: '$50B+',  value: '50' },
  { label: '$200B+', value: '200' },
]

function fmt(v: number | null | undefined, type: 'pct' | 'x' | '$' | 'cap'): string {
  if (v == null || !isFinite(v)) return '—'
  if (type === 'pct')  return `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`
  if (type === 'x')    return `${v.toFixed(1)}x`
  if (type === '$')    return `$${v.toFixed(2)}`
  if (type === 'cap') {
    const a = Math.abs(v)
    if (a >= 1e12) return `$${(a / 1e12).toFixed(2)}T`
    if (a >= 1e9)  return `$${(a / 1e9).toFixed(1)}B`
    return `$${(a / 1e6).toFixed(0)}M`
  }
  return String(v)
}

function SortTh({ col, label, current, asc, onToggle }: { col: SortCol; label: string; current: SortCol; asc: boolean; onToggle: (c: SortCol) => void }) {
  const active = current === col
  return (
    <th className="text-right px-3 py-2.5 text-[10px] uppercase tracking-wide font-semibold cursor-pointer select-none whitespace-nowrap"
      style={{ color: active ? 'var(--gold)' : 'var(--text-faint)' }}
      onClick={() => onToggle(col)}>
      {label}{active ? (asc ? ' ↑' : ' ↓') : ''}
    </th>
  )
}

export default function ScreenerPage() {
  const { isPro } = usePlan()
  const [stocks,  setStocks]  = useState<Stock[]>([])
  const [loading, setLoading] = useState(true)
  const [sector,  setSector]  = useState('')
  const [minCap,  setMinCap]  = useState('')
  const [sort,    setSort]    = useState<SortCol>('mktCap')
  const [asc,     setAsc]     = useState(false)

  useEffect(() => {
    setLoading(true)
    const limit = isPro ? '250' : '100'
    const params = new URLSearchParams({ limit })
    if (sector) params.set('sector', sector)
    if (minCap) params.set('marketCapMin', String(Number(minCap) * 1e9))
    if (!isPro) params.set('exchange', 'NASDAQ,NYSE')
    fetch(`/api/screener?${params}`)
      .then(r => r.json())
      .then(d => setStocks(Array.isArray(d) ? d : []))
      .catch(() => setStocks([]))
      .finally(() => setLoading(false))
  }, [sector, minCap, isPro])

  function toggleSort(col: SortCol) {
    if (sort === col) setAsc(a => !a)
    else { setSort(col); setAsc(false) }
  }

  const sorted = [...stocks].sort((a, b) => {
    const av = (a[sort] as number | null) ?? (asc ? Infinity : -Infinity)
    const bv = (b[sort] as number | null) ?? (asc ? Infinity : -Infinity)
    return asc ? av - bv : bv - av
  })

  return (
    <AppShell>
      <div className="max-w-full">
        <div className="mb-6">
          <div className="text-[9px] uppercase tracking-[2px] mb-1" style={{ color: 'var(--gold)' }}>Market Intelligence</div>
          <h1 className="font-serif text-3xl">Stock Screener</h1>
        </div>

        {!isPro && (
          <div className="flex items-center gap-2 mb-4 px-3 py-2.5 rounded-lg text-[11px]"
            style={{ background: 'rgba(217,178,106,0.07)', border: '1px solid rgba(217,178,106,0.2)', color: 'var(--gold)' }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            Free plan: US stocks only · up to 100 results. Upgrade to Pro for global markets &amp; full results.
          </div>
        )}

        {/* Filters */}
        <div className="card p-4 mb-4 flex flex-wrap gap-4 items-end">
          <div>
            <div className="text-[10px] uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-faint)' }}>Sector</div>
            <select value={sector} onChange={e => setSector(e.target.value)}
              className="px-3 py-2 rounded-lg text-[13px] outline-none"
              style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)', color: 'var(--text)', minWidth: 160 }}>
              {SECTORS.map(s => <option key={s} value={s}>{s || 'All Sectors'}</option>)}
            </select>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-faint)' }}>Min Market Cap</div>
            <select value={minCap} onChange={e => setMinCap(e.target.value)}
              className="px-3 py-2 rounded-lg text-[13px] outline-none"
              style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)', color: 'var(--text)', minWidth: 140 }}>
              {MIN_CAPS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
          <div className="text-[12px] ml-auto self-center" style={{ color: 'var(--text-faint)' }}>
            {loading ? 'Loading…' : `${sorted.length.toLocaleString()} results`}
          </div>
        </div>

        {/* Table */}
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-separate" style={{ borderSpacing: 0 }}>
              <thead>
                <tr style={{ background: 'var(--surface2)' }}>
                  <th className="sticky left-0 text-left px-4 py-2.5 text-[10px] uppercase tracking-wide font-semibold z-10"
                    style={{ color: 'var(--text-faint)', background: 'var(--surface2)', borderBottom: '1px solid var(--border-dim)', minWidth: 200 }}>
                    Company
                  </th>
                  {[
                    { col: 'mktCap'       as SortCol, label: 'Mkt Cap' },
                    { col: 'price'        as SortCol, label: 'Price' },
                    { col: 'change'       as SortCol, label: 'Change' },
                    { col: 'pe'           as SortCol, label: 'P/E' },
                    { col: 'netMargin'    as SortCol, label: 'Net Mgn' },
                    { col: 'grossMargin'  as SortCol, label: 'Gross Mgn' },
                    { col: 'roe'          as SortCol, label: 'ROE' },
                    { col: 'roic'         as SortCol, label: 'ROIC' },
                    { col: 'debtToEquity' as SortCol, label: 'D/E' },
                  ].map(({ col, label }) => (
                    <SortTh key={col} col={col} label={label} current={sort} asc={asc} onToggle={toggleSort} />
                  ))}
                  <th className="text-left px-3 py-2.5 text-[10px] uppercase tracking-wide font-semibold hidden lg:table-cell"
                    style={{ color: 'var(--text-faint)', borderBottom: '1px solid var(--border-dim)' }}>
                    Sector
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading
                  ? Array.from({ length: 12 }).map((_, i) => (
                    <tr key={i}>
                      {[200, 80, 70, 70, 60, 70, 80, 60, 60, 60, 100].map((w, j) => (
                        <td key={j} className="px-3 py-3" style={{ borderBottom: '1px solid var(--border-dim)' }}>
                          <div className="h-3 rounded animate-pulse ml-auto" style={{ background: 'var(--surface2)', width: w }} />
                        </td>
                      ))}
                    </tr>
                  ))
                  : sorted.map((s, i) => {
                    const isLast = i === sorted.length - 1
                    const border = isLast ? undefined : '1px solid rgba(255,255,255,0.04)'
                    return (
                      <tr key={s.symbol} className="group hover:bg-white/[0.02] transition-colors">
                        <td className="sticky left-0 px-4 py-2.5 group-hover:bg-[var(--surface2)] transition-colors z-10"
                          style={{ borderBottom: border, background: 'var(--surface)' }}>
                          <Link href={`/stock/${s.symbol}`} className="flex items-center gap-2.5">
                            <StockLogo symbol={s.symbol} size={28} rounded="rounded-lg" />
                            <div className="min-w-0">
                              <div className="font-mono text-[12px] font-semibold" style={{ color: 'var(--gold)' }}>{s.symbol}</div>
                              <div className="text-[11px] truncate max-w-[140px]" style={{ color: 'var(--text-faint)' }}>{s.name}</div>
                            </div>
                          </Link>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[12px]" style={{ borderBottom: border, color: 'var(--text)' }}>
                          {fmt(s.mktCap, 'cap')}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[12px]" style={{ borderBottom: border, color: 'var(--text)' }}>
                          {fmt(s.price, '$')}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[12px] font-semibold" style={{ borderBottom: border, color: s.change >= 0 ? 'var(--green)' : 'var(--red)' }}>
                          {s.change >= 0 ? '+' : ''}{s.change?.toFixed(2)}%
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[12px]" style={{ borderBottom: border, color: 'var(--text-dim)' }}>
                          {s.pe != null ? `${s.pe.toFixed(1)}x` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[12px]" style={{ borderBottom: border, color: s.netMargin != null ? (s.netMargin >= 0 ? 'var(--text-dim)' : 'var(--red)') : 'var(--text-faint)' }}>
                          {s.netMargin != null ? `${s.netMargin.toFixed(1)}%` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[12px]" style={{ borderBottom: border, color: 'var(--text-dim)' }}>
                          {s.grossMargin != null ? `${s.grossMargin.toFixed(1)}%` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[12px]" style={{ borderBottom: border, color: s.roe != null ? (s.roe >= 15 ? 'var(--green)' : 'var(--text-dim)') : 'var(--text-faint)' }}>
                          {s.roe != null ? `${s.roe.toFixed(1)}%` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[12px]" style={{ borderBottom: border, color: s.roic != null ? (s.roic >= 10 ? 'var(--green)' : 'var(--text-dim)') : 'var(--text-faint)' }}>
                          {s.roic != null ? `${s.roic.toFixed(1)}%` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[12px]" style={{ borderBottom: border, color: s.debtToEquity != null ? (s.debtToEquity > 2 ? 'var(--red)' : 'var(--text-dim)') : 'var(--text-faint)' }}>
                          {s.debtToEquity != null ? s.debtToEquity.toFixed(2) : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-[11px] hidden lg:table-cell" style={{ borderBottom: border, color: 'var(--text-faint)' }}>
                          {s.sector}
                        </td>
                      </tr>
                    )
                  })
                }
              </tbody>
            </table>
          </div>

          {!loading && sorted.length === 0 && (
            <div className="p-10 text-center text-[13px]" style={{ color: 'var(--text-faint)' }}>
              No results match your filters.
            </div>
          )}
        </div>

        {!loading && sorted.length > 0 && (
          <p className="mt-3 text-[10px]" style={{ color: 'var(--text-faint)' }}>
            Source: Financial Modeling Prep · Fundamentals are TTM · Screener data updates hourly
          </p>
        )}
      </div>
    </AppShell>
  )
}

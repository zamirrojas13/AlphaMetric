'use client'
import AppShell from '@/components/layout/AppShell'
import StockLogo from '@/components/ui/StockLogo'
import Link from 'next/link'
import { useState, useEffect } from 'react'

interface Quote { symbol: string; price: number; change: number; changePercentage: number; marketCap?: number }

const INDICES = [
  { sym: 'SPY',  label: 'S&P 500' },
  { sym: 'QQQ',  label: 'NASDAQ'  },
  { sym: 'DIA',  label: 'Dow Jones'},
  { sym: 'IWM',  label: 'Russell 2000' },
]

const SECTORS = [
  { sym: 'XLK',  label: 'Technology'  },
  { sym: 'XLF',  label: 'Financials'  },
  { sym: 'XLV',  label: 'Healthcare'  },
  { sym: 'XLE',  label: 'Energy'      },
  { sym: 'XLY',  label: 'Cons. Discr.'},
  { sym: 'XLP',  label: 'Cons. Staples'},
  { sym: 'XLI',  label: 'Industrials' },
  { sym: 'XLRE', label: 'Real Estate' },
  { sym: 'XLB',  label: 'Materials'   },
  { sym: 'XLU',  label: 'Utilities'   },
  { sym: 'XLC',  label: 'Comm. Svc.'  },
]

const TOP_STOCKS = ['AAPL','NVDA','MSFT','GOOGL','AMZN','META','TSLA','JPM','V','UNH']

export default function MarketPage() {
  const [quotes,  setQuotes]  = useState<Record<string, Quote>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const all = [...INDICES.map(i=>i.sym), ...SECTORS.map(s=>s.sym), ...TOP_STOCKS].join(',')
    fetch(`/api/quotes?symbols=${all}`)
      .then(r => r.json())
      .then((data: Quote[]) => {
        const map: Record<string, Quote> = {}
        data.forEach(q => { if (q) map[q.symbol] = q })
        setQuotes(map)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const q = (sym: string) => quotes[sym]
  const color = (v?: number) => !v ? 'var(--text)' : v >= 0 ? 'var(--green)' : 'var(--red)'
  const fmtPct = (v?: number) => !v ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`

  return (
    <AppShell>
      <div className="max-w-5xl">
        <div className="mb-8">
          <div className="text-[9px] uppercase tracking-[2px] mb-1" style={{ color: 'var(--gold)' }}>Market Intelligence</div>
          <h1 className="font-serif text-3xl">Market Overview</h1>
        </div>

        {/* Indices */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {INDICES.map(idx => {
            const data = q(idx.sym)
            return (
              <div key={idx.sym} className="card p-5">
                <div className="text-[9px] uppercase tracking-wide mb-1" style={{ color: 'var(--text-faint)' }}>{idx.label}</div>
                <div className="font-mono text-lg font-semibold mb-0.5">{data ? `$${data.price.toFixed(2)}` : '—'}</div>
                <div className="font-mono text-[12px]" style={{ color: color(data?.changePercentage) }}>
                  {fmtPct(data?.changePercentage)}
                </div>
              </div>
            )
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Sector heatmap */}
          <div>
            <h2 className="font-semibold text-[15px] mb-4">Sector Performance</h2>
            <div className="card overflow-hidden">
              {SECTORS.map((sec, i) => {
                const data = q(sec.sym)
                const pct  = data?.changePercentage ?? 0
                const abs  = Math.min(Math.abs(pct), 3)
                const intensity = abs / 3
                const bg = pct >= 0
                  ? `rgba(34,200,122,${0.06 + intensity * 0.18})`
                  : `rgba(255,79,106,${0.06 + intensity * 0.18})`
                return (
                  <div key={sec.sym}
                    className="flex items-center justify-between px-4 py-2.5"
                    style={{ borderBottom: i < SECTORS.length - 1 ? '1px solid var(--border-dim)' : 'none', background: bg }}>
                    <span className="text-[13px]">{sec.label}</span>
                    <div className="flex items-center gap-4">
                      <span className="font-mono text-[12px]" style={{ color: 'var(--text-dim)' }}>{data ? `$${data.price.toFixed(2)}` : '—'}</span>
                      <span className="font-mono text-[12px] font-semibold w-16 text-right" style={{ color: color(pct) }}>{fmtPct(pct)}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Top stocks */}
          <div>
            <h2 className="font-semibold text-[15px] mb-4">Large Caps</h2>
            <div className="card overflow-hidden">
              {TOP_STOCKS.map((sym, i) => {
                const data = q(sym)
                return (
                  <Link key={sym} href={`/stock/${sym}`}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/[0.03] transition-colors"
                    style={{ borderBottom: i < TOP_STOCKS.length - 1 ? '1px solid var(--border-dim)' : 'none' }}>
                    <StockLogo symbol={sym} size={28} rounded="rounded-lg" />
                    <span className="font-mono text-[12px] font-semibold flex-1" style={{ color: 'var(--gold)' }}>{sym}</span>
                    <span className="font-mono text-[13px]">{data ? `$${data.price.toFixed(2)}` : '—'}</span>
                    <span className="font-mono text-[12px] w-16 text-right" style={{ color: color(data?.changePercentage) }}>
                      {fmtPct(data?.changePercentage)}
                    </span>
                  </Link>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  )
}

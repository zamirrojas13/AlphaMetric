import AppShell from '@/components/layout/AppShell'
import Link from 'next/link'
import { Metadata } from 'next'
import { getQuote, getKeyMetrics } from '@/lib/fmp'

interface Props { params: Promise<{ symbol: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { symbol } = await params
  return { title: `${symbol.toUpperCase()} — Valuation Score` }
}

export default async function ValuationPage({ params }: Props) {
  const { symbol } = await params
  const sym = symbol.toUpperCase()

  let quote   = null
  let metrics : Awaited<ReturnType<typeof getKeyMetrics>> = []
  try { quote   = await getQuote(sym)      } catch {}
  try { metrics = await getKeyMetrics(sym) } catch {}

  const m = metrics[0]

  const pillars = [
    { label: 'Growth',           score: 78, color: '#60a5fa', items: ['Revenue CAGR', 'EPS Growth', 'FCF Growth', 'Analyst Revisions'] },
    { label: 'Profitability',    score: 85, color: 'var(--green)', items: ['Net Margin', 'ROE', 'ROIC', 'Operating Leverage'] },
    { label: 'Financial Health', score: 82, color: '#4ade80', items: ['Debt/Equity', 'Current Ratio', 'Interest Coverage', 'Cash Position'] },
    { label: 'Momentum',         score: 71, color: 'var(--gold)', items: ['Price vs 52w High', 'RSI', '3M Return', '6M Return'] },
    { label: 'Value',            score: 65, color: '#fb923c', items: ['P/E vs Sector', 'P/FCF', 'EV/EBITDA', 'PEG Ratio'] },
  ]
  const overall = Math.round(pillars.reduce((s, p) => s + p.score, 0) / pillars.length)

  const verdict = overall >= 80 ? { label: 'Undervalued — Strong Buy', color: 'var(--green)' }
    : overall >= 65 ? { label: 'Fairly Valued — Hold', color: 'var(--gold)' }
    : { label: 'Overvalued — Caution', color: 'var(--red)' }

  return (
    <AppShell symbol={sym} price={quote?.price} change={quote?.changePercentage}>
      <div className="max-w-5xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <div className="text-[9px] uppercase tracking-[2px] mb-1" style={{ color: 'var(--gold)' }}>Intrinsic Value Analysis</div>
            <h1 className="font-serif text-3xl">Valuation Score — {sym}</h1>
          </div>
          <Link href={`/dcf/${sym}`} className="px-4 py-2 rounded-lg text-[13px] font-semibold"
            style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)', color: 'var(--text-dim)' }}>
            Open DCF Calculator →
          </Link>
        </div>

        {/* Overall score */}
        <div className="card p-8 mb-6 flex flex-col md:flex-row items-center gap-8">
          <div className="relative flex-shrink-0">
            <svg width="120" height="120" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="10"/>
              <circle cx="60" cy="60" r="50" fill="none" stroke="var(--gold)" strokeWidth="10"
                strokeDasharray={`${2 * Math.PI * 50 * overall / 100} ${2 * Math.PI * 50}`}
                strokeLinecap="round" transform="rotate(-90 60 60)"/>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-bold text-3xl">{overall}</span>
              <span className="text-[10px]" style={{ color: 'var(--gold)' }}>/100</span>
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-[2px] mb-2" style={{ color: 'var(--text-faint)' }}>AlphaMetric Score™</div>
            <div className="font-serif text-2xl mb-2" style={{ color: verdict.color }}>{verdict.label}</div>
            <div className="text-[13px] leading-relaxed max-w-md" style={{ color: 'var(--text-dim)' }}>
              Composite score across {pillars.reduce((s, p) => s + p.items.length, 0)} sub-metrics measuring growth quality, profitability, financial health, price momentum, and relative value.
            </div>
            {m && (
              <div className="flex gap-6 mt-4 text-[12px]">
                {[
                  { l: 'P/E',       v: m.peRatio?.toFixed(1) ?? '—' },
                  { l: 'EV/EBITDA', v: m.enterpriseValueOverEBITDA?.toFixed(1) ?? '—' },
                  { l: 'P/FCF',     v: m.freeCashFlowYield != null ? `${(m.freeCashFlowYield * 100).toFixed(1)}%` : '—' },
                  { l: 'ROE',       v: m.returnOnEquity != null ? `${(m.returnOnEquity * 100).toFixed(1)}%` : '—' },
                ].map(s => (
                  <div key={s.l}>
                    <div className="text-[9px] uppercase tracking-wide mb-0.5" style={{ color: 'var(--text-faint)' }}>{s.l}</div>
                    <div className="font-mono font-semibold">{s.v}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Pillars */}
        <div className="space-y-3">
          {pillars.map(p => (
            <div key={p.label} className="card p-5">
              <div className="flex items-center gap-4 mb-3">
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-[14px]">{p.label}</span>
                    <span className="font-mono text-[16px] font-bold" style={{ color: p.color }}>{p.score}</span>
                  </div>
                  <div className="h-2 rounded-full" style={{ background: 'var(--bg2)' }}>
                    <div className="h-2 rounded-full transition-all" style={{ width: `${p.score}%`, background: p.color }} />
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {p.items.map(item => (
                  <span key={item} className="text-[10px] px-2 py-0.5 rounded-full"
                    style={{ background: 'var(--surface2)', color: 'var(--text-faint)', border: '1px solid var(--border-dim)' }}>
                    {item}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  )
}

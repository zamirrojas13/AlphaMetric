import { Metadata } from 'next'
import AppShell from '@/components/layout/AppShell'
import Link from 'next/link'
import { getQuote } from '@/lib/fmp'

interface Props { params: Promise<{ symbol: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { symbol } = await params
  return { title: `${symbol.toUpperCase()} — Valuation Score` }
}

export default async function ValuationPage({ params }: Props) {
  const { symbol } = await params
  const sym = symbol.toUpperCase()
  let quote = null
  try { quote = await getQuote(sym) } catch {}

  return (
    <AppShell symbol={sym} price={quote?.price} change={quote?.changePercentage}>
      <div className="max-w-5xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <div className="text-[9px] uppercase tracking-[2px] mb-1" style={{ color: 'var(--gold)' }}>Intrinsic Value Analysis</div>
            <h1 className="font-serif text-3xl">Valuation Score — {sym}</h1>
          </div>
          <Link href={`/stock/${sym}/dcf`} className="px-4 py-2 rounded-lg text-[13px] font-semibold transition-all" style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)', color: 'var(--text-dim)' }}>
            Open DCF Calculator →
          </Link>
        </div>

        {/* Score ring */}
        <div className="card p-8 mb-6 text-center">
          <div className="text-[10px] uppercase tracking-[2px] mb-4" style={{ color: 'var(--text-faint)' }}>Overall AlphaMetric Score™</div>
          <div className="font-serif text-8xl mb-2" style={{ color: 'var(--gold)' }}>74</div>
          <div className="text-xl font-semibold mb-2">Fairly Valued</div>
          <div className="text-[13px] max-w-md mx-auto" style={{ color: 'var(--text-dim)' }}>
            Strong quality company trading at a modest premium. Justified by best-in-class free cash flow and Services growth trajectory.
          </div>
        </div>

        {/* Category breakdown */}
        <div className="space-y-3">
          {[
            { icon:'💰', label:'Value Metrics',     score:72, weight:30, color:'var(--green)' },
            { icon:'📈', label:'Growth Quality',    score:58, weight:24, color:'var(--gold)' },
            { icon:'🏦', label:'Financial Health',  score:88, weight:20, color:'var(--blue, #4A90E2)' },
            { icon:'🎯', label:'Analyst Sentiment', score:82, weight:15, color:'#9B6DFF' },
            { icon:'⚡', label:'Price Momentum',    score:65, weight:11, color:'var(--red)' },
          ].map(c => (
            <div key={c.label} className="card p-5">
              <div className="flex items-center gap-4">
                <span className="text-xl">{c.icon}</span>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-[13px]">{c.label}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-[11px]" style={{ color: 'var(--text-faint)' }}>Weight: {c.weight}%</span>
                      <span className="font-mono text-[15px] font-semibold" style={{ color: c.color }}>{c.score}/100</span>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full" style={{ background: 'var(--bg2)' }}>
                    <div className="h-1.5 rounded-full transition-all" style={{ width: `${c.score}%`, background: c.color }} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  )
}
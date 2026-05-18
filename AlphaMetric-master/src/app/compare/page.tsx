'use client'
import AppShell from '@/components/layout/AppShell'
import StockLogo from '@/components/ui/StockLogo'
import SymbolAutocomplete from '@/components/ui/SymbolAutocomplete'
import { usePlan } from '@/hooks/usePlan'
import { FREE_TOP_STOCKS } from '@/lib/plan'
import { useState } from 'react'

interface Quote { symbol:string; price:number; change:number; changePercentage:number; marketCap?:number; pe?:number; eps?:number }

function StatRow({ label, a, b, higherIsBetter = true }: { label:string; a:string|number|null; b:string|number|null; higherIsBetter?:boolean }) {
  const aNum = typeof a === 'number' ? a : null
  const bNum = typeof b === 'number' ? b : null
  const aWins = aNum != null && bNum != null && (higherIsBetter ? aNum > bNum : aNum < bNum)
  const bWins = aNum != null && bNum != null && (higherIsBetter ? bNum > aNum : bNum < aNum)
  return (
    <div className="flex items-center px-4 py-3 border-b" style={{ borderColor: 'var(--border-dim)' }}>
      <span className="flex-1 text-center font-mono text-[13px] font-semibold" style={{ color: aWins ? 'var(--green)' : 'var(--text)' }}>
        {a != null ? (typeof a === 'number' ? a.toLocaleString() : a) : '—'}
      </span>
      <span className="w-32 text-center text-[11px]" style={{ color: 'var(--text-faint)' }}>{label}</span>
      <span className="flex-1 text-center font-mono text-[13px] font-semibold" style={{ color: bWins ? 'var(--green)' : 'var(--text)' }}>
        {b != null ? (typeof b === 'number' ? b.toLocaleString() : b) : '—'}
      </span>
    </div>
  )
}

export default function ComparePage() {
  const { isPro } = usePlan()
  const [symA, setSymA] = useState('AAPL')
  const [symB, setSymB] = useState('MSFT')
  const [qA,   setQA]   = useState<Quote | null>(null)
  const [qB,   setQB]   = useState<Quote | null>(null)
  const [loading, setLoading] = useState(false)

  async function fetchBoth(a: string, b: string) {
    if (!a || !b) return
    setLoading(true)
    try {
      const res  = await fetch(`/api/quotes?symbols=${a},${b}`)
      const data: Quote[] = await res.json()
      setQA(data.find(q => q.symbol === a) ?? null)
      setQB(data.find(q => q.symbol === b) ?? null)
    } catch { /* keep previous */ }
    setLoading(false)
  }

  const fmtCap = (v?: number) => !v ? null : v >= 1e12 ? `$${(v/1e12).toFixed(2)}T` : `$${(v/1e9).toFixed(1)}B`

  return (
    <AppShell>
      <div className="max-w-3xl">
        <div className="mb-8">
          <div className="text-[9px] uppercase tracking-[2px] mb-1" style={{ color: 'var(--gold)' }}>Research</div>
          <h1 className="font-serif text-3xl">Stock Comparison</h1>
        </div>

        {/* Symbol pickers */}
        <div className="card p-5 mb-6">
          {!isPro && (
            <div className="flex items-center gap-2 mb-4 px-3 py-2 rounded-lg text-[11px]"
              style={{ background: 'rgba(217,178,106,0.07)', border: '1px solid rgba(217,178,106,0.2)', color: 'var(--gold)' }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              Free plan: compare any 2 of the top 10 stocks. <span className="underline cursor-pointer ml-1">Upgrade to Pro</span> for all stocks.
            </div>
          )}
          <div className="grid grid-cols-2 gap-6">
            {[
              { label: 'Stock A', val: symA, set: setSymA },
              { label: 'Stock B', val: symB, set: setSymB },
            ].map(({ label, val, set }) => (
              <div key={label}>
                <div className="text-[10px] uppercase tracking-wide mb-2" style={{ color: 'var(--text-faint)' }}>{label}</div>
                {isPro ? (
                  <SymbolAutocomplete
                    value={val}
                    onChange={(sym) => set(sym)}
                    placeholder="Search symbol…"
                    inputStyle={{
                      width: '100%', padding: '8px 12px', borderRadius: 8,
                      fontSize: 14, fontFamily: 'monospace',
                      background: 'var(--bg2)', border: '1px solid var(--border-dim)',
                      color: 'var(--text)', outline: 'none',
                    }}
                  />
                ) : (
                  <select value={val} onChange={e => set(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg font-mono text-[14px] outline-none"
                    style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)', color: 'var(--text)' }}>
                    {FREE_TOP_STOCKS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                )}
              </div>
            ))}
          </div>
          <button
            onClick={() => fetchBoth(symA, symB)}
            disabled={loading}
            className="mt-4 w-full py-2.5 rounded-lg text-[13px] font-semibold transition-all"
            style={{ background: 'var(--gold)', color: '#000', opacity: loading ? 0.7 : 1 }}>
            {loading ? 'Loading…' : 'Compare →'}
          </button>
        </div>

        {/* Comparison table */}
        {(qA || qB) && (
          <div className="card overflow-hidden">
            {/* Headers */}
            <div className="flex items-center px-4 py-4 border-b" style={{ borderColor: 'var(--border-dim)', background: 'var(--surface2)' }}>
              <div className="flex-1 flex items-center justify-center gap-3">
                {qA && <StockLogo symbol={qA.symbol} size={32} rounded="rounded-lg" />}
                <span className="font-mono text-[15px] font-bold" style={{ color: 'var(--gold)' }}>{symA}</span>
              </div>
              <div className="w-32" />
              <div className="flex-1 flex items-center justify-center gap-3">
                {qB && <StockLogo symbol={qB.symbol} size={32} rounded="rounded-lg" />}
                <span className="font-mono text-[15px] font-bold" style={{ color: 'var(--gold)' }}>{symB}</span>
              </div>
            </div>
            <StatRow label="Price"      a={qA?.price    ? `$${qA.price.toFixed(2)}`  : null} b={qB?.price    ? `$${qB.price.toFixed(2)}`  : null} higherIsBetter={false} />
            <StatRow label="% Change"   a={qA?.changePercentage ?? null} b={qB?.changePercentage ?? null} />
            <StatRow label="Market Cap" a={fmtCap(qA?.marketCap)} b={fmtCap(qB?.marketCap)} />
            <StatRow label="P/E Ratio"  a={qA?.pe ?? null} b={qB?.pe ?? null} higherIsBetter={false} />
            <StatRow label="EPS"        a={qA?.eps != null ? `$${qA.eps.toFixed(2)}` : null} b={qB?.eps != null ? `$${qB.eps.toFixed(2)}` : null} />
          </div>
        )}

        {!qA && !qB && (
          <div className="card p-10 text-center text-[13px]" style={{ color: 'var(--text-faint)' }}>
            Enter two symbols above and click Compare to see a side-by-side breakdown.
          </div>
        )}
      </div>
    </AppShell>
  )
}

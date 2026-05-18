'use client'
import { useState, useCallback } from 'react'
import { computeDCF } from '@/lib/dcf'
import type { DCFInputs } from '@/types'
import { fmtMoney, clamp } from '@/lib/utils'

interface Props {
  symbol: string
  currentPrice: number
  defaultInputs: DCFInputs
}

export default function DCFCalculator({ symbol, currentPrice, defaultInputs }: Props) {
  const [inp, setInp] = useState<DCFInputs>(defaultInputs)

  const set = useCallback((key: keyof DCFInputs, val: number) => {
    setInp(prev => ({ ...prev, [key]: val }))
  }, [])

  const R = computeDCF(inp)
  const upside = (R.perShare / currentPrice - 1) * 100
  const mosAdj = R.perShare * (1 - inp.mos / 100)

  const verdictColor =
    upside > 20 ? 'var(--green)' :
    upside > 5  ? 'var(--green)' :
    upside > -5 ? 'var(--gold)'  :
                  'var(--red)'

  const verdictText =
    upside > 20 ? 'Significantly Undervalued' :
    upside > 5  ? 'Modestly Undervalued' :
    upside > -5 ? 'Fairly Valued' :
    upside > -15? 'Modestly Overvalued' :
                  'Significantly Overvalued'

  const Slider = ({ label, id, min, max, step, help }: {
    label: string; id: keyof DCFInputs; min: number; max: number; step: number; help?: string
  }) => (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[11px]" style={{ color: 'var(--text-dim)' }}>{label}</span>
        <span className="font-mono text-[13px]" style={{ color: 'var(--gold)' }}>
          {typeof inp[id] === 'number' ? (inp[id] as number).toFixed(step < 1 ? 1 : 0) : inp[id]}
          {id.includes('growth') || id === 'wacc' || id === 'mos' ? '%' : id === 'shares' || id === 'fcf' || id === 'cash' || id === 'debt' ? 'B' : ''}
        </span>
      </div>
      <input
        type="range" min={min} max={max} step={step}
        value={inp[id] as number}
        onChange={e => set(id, parseFloat(e.target.value))}
      />
    </div>
  )

  return (
    <div className="max-w-6xl">
      <div className="mb-6">
        <div className="text-[9px] uppercase tracking-[2px] mb-1" style={{ color: 'var(--gold)' }}>Intrinsic Value Analysis</div>
        <h1 className="font-serif text-3xl">DCF Calculator — {symbol}</h1>
      </div>

      <div className="grid grid-cols-[1fr_320px] gap-6">
        {/* Left: Inputs */}
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-4">
            {/* Card 1: Base financials */}
            <div className="card p-5">
              <div className="font-semibold text-[13px] mb-4">
                Base Financials
              </div>
              <Slider label="Free Cash Flow (TTM)" id="fcf"   min={0.1}  max={200}  step={0.1} />
              <Slider label="Cash & Equivalents"   id="cash"  min={0}    max={500}  step={0.1} />
              <Slider label="Total Debt"           id="debt"  min={0}    max={500}  step={0.1} />
              <Slider label="Shares Outstanding"   id="shares"min={0.1}  max={30}   step={0.01}/>
            </div>

            {/* Card 2: Growth */}
            <div className="card p-5">
              <div className="font-semibold text-[13px] mb-4">
                Growth Assumptions
              </div>
              <Slider label="Phase 1 Growth (Yrs 1–5)" id="growth1"    min={0}  max={40} step={0.1} />
              <Slider label="Phase 2 Growth (Yrs 6–10)"id="growth2"    min={0}  max={25} step={0.1} />
              <Slider label="Terminal Growth Rate"      id="termGrowth" min={0}  max={6}  step={0.1} />
            </div>

            {/* Card 3: WACC */}
            <div className="card p-5">
              <div className="font-semibold text-[13px] mb-4">
                Discount Rate
              </div>
              <Slider label="WACC"             id="wacc" min={4}  max={16} step={0.1} />
              <Slider label="Margin of Safety" id="mos"  min={0}  max={50} step={1} />
            </div>
          </div>

          {/* Projection table */}
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-white/[0.06] font-semibold text-[13px]">10-Year Cash Flow Projections</div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead>
                  <tr>
                    <th className="text-left p-3 font-medium" style={{ color: 'var(--text-faint)' }}>Metric</th>
                    {Array.from({length: 10}, (_, i) => (
                      <th key={i} className="text-right p-3 font-mono font-medium" style={{ color: 'var(--text-faint)' }}>Yr {i+1}</th>
                    ))}
                    <th className="text-right p-3 font-mono font-medium" style={{ color: 'var(--gold)' }}>Terminal</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-white/[0.03]">
                    <td className="p-3" style={{ color: 'var(--text-dim)' }}>Projected FCF</td>
                    {R.cashFlows.map((v, i) => (
                      <td key={i} className="text-right p-3 font-mono" style={{ color: 'var(--gold)' }}>
                        {fmtMoney(v / 1e9)}B
                      </td>
                    ))}
                    <td className="text-right p-3 font-mono" style={{ color: 'var(--text-faint)' }}>—</td>
                  </tr>
                  <tr className="border-t border-white/[0.03]">
                    <td className="p-3" style={{ color: 'var(--text-dim)' }}>Present Value</td>
                    {R.pvs.map((v, i) => (
                      <td key={i} className="text-right p-3 font-mono" style={{ color: 'var(--green)' }}>
                        {fmtMoney(v / 1e9)}B
                      </td>
                    ))}
                    <td className="text-right p-3 font-mono" style={{ color: 'var(--gold)' }}>
                      {fmtMoney(R.tvPV / 1e9)}B
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Result */}
        <div className="space-y-4">
          <div className="card p-6" style={{ borderColor: 'rgba(201,168,76,0.2)' }}>
            <div className="text-[10px] uppercase tracking-[2px] mb-4" style={{ color: 'var(--text-faint)' }}>
              Live Result
            </div>
            <div className="text-[11px] mb-1" style={{ color: 'var(--text-faint)' }}>Intrinsic Fair Value</div>
            <div className="font-serif text-5xl mb-1" style={{ color: 'var(--gold)' }}>
              ${Math.round(R.perShare)}
            </div>
            <div className="font-mono text-[12px] mb-4" style={{ color: 'var(--text-dim)' }}>
              w/ {inp.mos}% safety margin: ${mosAdj.toFixed(0)}
            </div>

            <div
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-bold mb-5"
              style={{ background: `${verdictColor}20`, color: verdictColor, border: `1px solid ${verdictColor}40` }}
            >
              {verdictText}
            </div>

            <div className="space-y-2.5 text-[12px]">
              {[
                { label: 'Current Price',     value: `$${currentPrice.toFixed(2)}` },
                { label: 'Upside / Downside', value: `${upside >= 0 ? '+' : ''}${upside.toFixed(1)}%`, color: verdictColor },
                { label: 'PV of FCF (10yr)',  value: fmtMoney(R.sumPV / 1e9) + 'B' },
                { label: 'PV of Terminal V.', value: fmtMoney(R.tvPV / 1e9) + 'B' },
                { label: 'Net Cash',          value: fmtMoney(R.netCash / 1e9) + 'B', color: R.netCash >= 0 ? 'var(--green)' : 'var(--red)' },
                { label: 'Total Equity Value',value: fmtMoney(R.equityVal / 1e9) + 'B' },
              ].map(r => (
                <div key={r.label} className="flex items-center justify-between">
                  <span style={{ color: 'var(--text-dim)' }}>{r.label}</span>
                  <span className="font-mono" style={{ color: r.color || 'var(--text)' }}>{r.value}</span>
                </div>
              ))}
            </div>
          </div>

          <button
            className="w-full py-3 rounded-xl font-semibold text-[13px] transition-all hover:opacity-90"
            style={{ background: 'var(--gold)', color: '#000' }}
            onClick={() => alert('Save snapshot — wire to Supabase in production!')}
          >
            Save Snapshot
          </button>
        </div>
      </div>
    </div>
  )
}
'use client'
import AppShell from '@/components/layout/AppShell'
import { useState, useEffect, useCallback } from 'react'
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine, Cell } from 'recharts'
import { useTooltipStyle } from '@/hooks/useTooltipStyle'
import StockLogo from '@/components/ui/StockLogo'
import { usePlan } from '@/hooks/usePlan'
import { FREE_TOP_STOCKS } from '@/lib/plan'

interface FinRow { date: string; calendarYear: string; [k: string]: unknown }

const METRICS = [
  { id: 'fcf',       label: 'Free Cash Flow',       key: 'freeCashFlow',            multipleLabel: 'P/FCF',     perShare: false },
  { id: 'ocf',       label: 'Operating Cash Flow',   key: 'operatingCashFlow',       multipleLabel: 'P/OCF',     perShare: false },
  { id: 'netIncome', label: 'Net Income',            key: 'netIncome',               multipleLabel: 'P/E',       perShare: false },
  { id: 'eps',       label: 'EPS (Diluted)',          key: 'epsdiluted',              multipleLabel: 'P/E',       perShare: true  },
  { id: 'bookValue', label: 'Book Value',            key: 'totalStockholdersEquity', multipleLabel: 'P/B',       perShare: false },
  { id: 'opIncome',  label: 'Operating Income',      key: 'operatingIncome',         multipleLabel: 'P/OI',      perShare: false },
  { id: 'ebitda',    label: 'EBITDA',                key: 'ebitda',                  multipleLabel: 'EV/EBITDA', perShare: false },
]

function fmtB(n: number | null) {
    if (n == null || isNaN(n)) return '—'
  const abs = Math.abs(n)
  if (abs >= 1e12) return '$' + (n/1e12).toFixed(2) + 'T'
  if (abs >= 1e9)  return '$' + (n/1e9).toFixed(2) + 'B'
  if (abs >= 1e6)  return '$' + (n/1e6).toFixed(2) + 'M'
  return '$' + n.toFixed(2)
}
function fmtPrice(n: number) { return '$' + n.toFixed(2) }
function fmtPct(n: number)   { return (n >= 0 ? '+' : '') + n.toFixed(2) + '%' }

function runDCF(p: {
  latestMetric: number; growthRate: number; decayRate: number
  terminalGrowthRate: number; discountRate: number; exitMultiple: number
  years: number; isPerShare: boolean; impliedShares: number; currentPrice: number
}) {
  const dr = p.discountRate / 100
  const tgr = p.terminalGrowthRate / 100
  let metricVal = p.latestMetric
  let growRate  = p.growthRate
  let pvSum     = 0
  const yearlyProjected: Array<{ year: number; metricValue: number }> = []

  for (let y = 1; y <= p.years; y++) {
    if (p.decayRate > 0) growRate = growRate * (1 - p.decayRate / 100)
    metricVal = metricVal * (1 + growRate / 100)
    const perShare = p.isPerShare ? metricVal : metricVal / p.impliedShares
    pvSum += perShare / Math.pow(1 + dr, y)
    yearlyProjected.push({ year: y, metricValue: metricVal })
  }

  const finalPerShare = p.isPerShare ? metricVal : metricVal / p.impliedShares
  const terminalValue = finalPerShare * (1 + tgr) / Math.max(dr - tgr, 0.001)
  const pvTV = terminalValue / Math.pow(1 + dr, p.years)
  const exitPrice = finalPerShare * p.exitMultiple
  const pvExit = exitPrice / Math.pow(1 + dr, p.years)
  const fairValue = (pvSum + pvTV * 0.5 + pvSum + pvExit * 0.5) / 2
  const futurePrice = exitPrice
  const impliedCAGR = p.currentPrice > 0 && futurePrice > 0
    ? (Math.pow(futurePrice / p.currentPrice, 1 / p.years) - 1) * 100 : 0
  const marginOfSafety = p.currentPrice > 0 ? ((fairValue - p.currentPrice) / p.currentPrice) * 100 : 0

   return { fairValue, futurePrice, impliedCAGR, marginOfSafety, pvTV, pvExit, yearlyProjected }
}

export default function DCFPage() {
  const { isPro } = usePlan()
  const tooltipStyle = useTooltipStyle()
  const [sym,               setSym]               = useState('')
  const [symInput,          setSymInput]          = useState('')
  const [searchResults,     setSearchResults]     = useState<{symbol:string;name:string}[]>([])
  const [showDropdown,      setShowDropdown]      = useState(false)
  const [metric,            setMetric]            = useState('fcf')
  const [growthRate,        setGrowthRate]        = useState(15)
  const [decayRate,         setDecayRate]         = useState(5)
  const [terminalGrowthRate,setTerminalGrowthRate]= useState(3)
  const [exitMultiple,      setExitMultiple]      = useState(25)
  const [desiredReturn,     setDesiredReturn]     = useState(10)
  const [years,             setYears]             = useState(5)
  const [price,             setPrice]             = useState<number|null>(null)
  const [marketCap,         setMarketCap]         = useState<number|null>(null)
  const [companyName,       setCompanyName]       = useState('')
  const [historicalRows,    setHistoricalRows]    = useState<FinRow[]>([])
  const [loading,           setLoading]           = useState(false)

  const metricDef = METRICS.find(m => m.id === metric) || METRICS[0]

  // Search stocks
  useEffect(() => {
    if (!symInput || symInput.length < 1) { setSearchResults([]); return }
    const t = setTimeout(async () => {
      try {
        const r = await fetch('/api/search?q=' + encodeURIComponent(symInput))
        const d = await r.json()
        setSearchResults(Array.isArray(d) ? d.slice(0,8) : [])
        setShowDropdown(true)
      } catch { setSearchResults([]) }
    }, 250)
    return () => clearTimeout(t)
  }, [symInput])

  const loadStock = useCallback(async (symbol: string, name: string) => {
    setSym(symbol)
    setSymInput(symbol)
    setCompanyName(name)
    setShowDropdown(false)
    setLoading(true)

    try {
      const [quotes, income, cashflow, balance] = await Promise.all([
        fetch('/api/quotes?symbols=' + symbol).then(r => r.json()),
        fetch('/api/financials?symbol=' + symbol + '&type=income-statement&period=annual&limit=10').then(r => r.json()),
        fetch('/api/financials?symbol=' + symbol + '&type=cash-flow-statement&period=annual&limit=10').then(r => r.json()),
        fetch('/api/financials?symbol=' + symbol + '&type=balance-sheet-statement&period=annual&limit=10').then(r => r.json()),
   ])

      const q = Array.isArray(quotes) ? quotes[0] : null
      if (q) { setPrice(q.price || null); setMarketCap(q.marketCap || null) }

      const byYear: Record<string, FinRow> = {}
      const merge = (rows: FinRow[]) => {
        if (!Array.isArray(rows)) return
        rows.forEach(r => {
          const yr = String(r.calendarYear || r.date || '').substring(0, 4)
          if (!yr || yr.length !== 4) return
          if (!byYear[yr]) byYear[yr] = { date: yr, calendarYear: yr }
          Object.assign(byYear[yr], r)
        })
      }
      merge(income); merge(cashflow); merge(balance)
      const sorted = Object.values(byYear).sort((a, b) => a.calendarYear.localeCompare(b.calendarYear))
      setHistoricalRows(sorted)

      const mDef = METRICS.find(m => m.id === metric) || METRICS[0]
      const vals = sorted.map(r => Number(r[mDef.key])).filter(v => v > 0)
      if (vals.length >= 2) {
        const cagr = (Math.pow(vals[vals.length-1]/vals[0], 1/(vals.length-1)) - 1) * 100
        setGrowthRate(Math.round(Math.max(-50, Math.min(100, cagr)) * 10) / 10)
      }
      if (q?.price && q?.marketCap && sorted.length > 0) {
        const latestVal = Number(sorted[sorted.length-1][mDef.key])
        if (latestVal > 0) {
          if (mDef.perShare) setExitMultiple(Math.round(Math.min(q.price/latestVal, 150)))
          else setExitMultiple(Math.round(Math.min(q.marketCap/latestVal, 100)))
        }
      }
    } catch {}
    setLoading(false)
       }, [metric])

  // Re-calc CAGR when metric changes
  useEffect(() => {
    if (historicalRows.length === 0) return
    const mDef = METRICS.find(m => m.id === metric) || METRICS[0]
    const vals = historicalRows.map(r => Number(r[mDef.key])).filter(v => v > 0)
    if (vals.length >= 2) {
      const cagr = (Math.pow(vals[vals.length-1]/vals[0], 1/(vals.length-1)) - 1) * 100
      setGrowthRate(Math.round(Math.max(-50, Math.min(100, cagr)) * 10) / 10)
    }
    if (price && marketCap && historicalRows.length > 0) {
      const latestVal = Number(historicalRows[historicalRows.length-1][mDef.key])
      if (latestVal > 0) {
        if (mDef.perShare) setExitMultiple(Math.round(Math.min(price/latestVal, 150)))
        else setExitMultiple(Math.round(Math.min(marketCap/latestVal, 100)))
      }
    }
  }, [metric, historicalRows, price, marketCap])

  const latestRow    = historicalRows[historicalRows.length - 1]
  const latestValue  = latestRow ? (Number(latestRow[metricDef.key]) || null) : null
  const impliedShares = price && marketCap ? marketCap / price : 1e9
  const currentYear   = new Date().getFullYear()

  const dcfResult = latestValue && price && marketCap ? runDCF({
    latestMetric: latestValue, growthRate, decayRate,
    terminalGrowthRate, discountRate: desiredReturn, exitMultiple,
    years, isPerShare: metricDef.perShare, impliedShares, currentPrice: price,
      }) : null

  // Build metric bar chart data
  const metricChartData = [
    ...historicalRows
      .filter(r => Number(r[metricDef.key]) > 0)
      .map(r => ({ year: r.calendarYear, value: Number(r[metricDef.key]), projected: false })),
    ...(dcfResult ? dcfResult.yearlyProjected.map(d => ({
      year: String(currentYear + d.year),
      value: d.metricValue,
      projected: true,
    })) : []),
  ]

  // Build stock price chart data
  const priceChartData = [
    ...(price ? [{ year: String(currentYear), price, projected: false }] : []),
    ...(dcfResult ? [{ year: String(currentYear + years), price: dcfResult.futurePrice, projected: true }] : []),
  ]

  const { fairValue, futurePrice, impliedCAGR, marginOfSafety } = dcfResult || {}

  return (
    <AppShell>
      <div className="max-w-7xl">
        <div className="mb-6">
          <div className="text-[9px] uppercase tracking-[2px] mb-1" style={{ color: 'var(--gold)' }}>Research</div>
          <h1 className="font-serif text-3xl mb-1">DCF Calculator</h1>
          <p className="text-[13px]" style={{ color: 'var(--text-dim)' }}>Two-stage discounted cash flow model with terminal value — institutional methodology</p>
          </div>

        {/* Stock Picker */}
        <div className="card p-5 mb-6">
          {!isPro && (
            <div className="flex items-center gap-2 mb-3 px-3 py-2 rounded-lg text-[11px]"
              style={{ background: 'rgba(217,178,106,0.07)', border: '1px solid rgba(217,178,106,0.2)', color: 'var(--gold)' }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              Free plan: top 10 stocks only · max 5-year projection. Upgrade to Pro for any stock &amp; 10-year models.
            </div>
          )}
          <div className="text-[11px] uppercase tracking-[1px] mb-2" style={{ color: 'var(--text-faint)' }}>Select a Stock to Analyze</div>
          {isPro ? (
            <div className="relative">
              <input
                className="w-full px-4 py-3 rounded-lg text-[15px] font-mono uppercase outline-none"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)' }}
                placeholder="Type a ticker or company name — e.g. AAPL, FIX, Tesla…"
                value={symInput}
                onChange={e => { setSymInput(e.target.value); setShowDropdown(true) }}
                onFocus={() => symInput && setShowDropdown(true)}
              />
              {showDropdown && searchResults.length > 0 && (
                <div className="absolute top-full left-0 right-0 z-50 rounded-xl overflow-hidden shadow-2xl mt-1"
                  style={{ background: 'var(--surface2)', border: '1px solid var(--border)' }}>
                  {searchResults.map(r => (
                    <button key={r.symbol} onClick={() => loadStock(r.symbol, r.name)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.06]">
                      <span className="font-mono text-[13px] font-bold w-16" style={{ color: 'var(--gold)' }}>{r.symbol}</span>
                      <span className="text-[13px]" style={{ color: 'var(--text-dim)' }}>{r.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <select
              className="w-full px-4 py-3 rounded-lg text-[15px] font-mono uppercase outline-none"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)' }}
              value={symInput}
              onChange={e => { const s = e.target.value; setSymInput(s); if (s) loadStock(s, s) }}>
              <option value="">Select a stock…</option>
              {FREE_TOP_STOCKS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          )}
          {sym && companyName && (
            <div className="flex items-center gap-3 mt-3">
              <StockLogo symbol={sym} size={32} rounded="rounded-lg" />
              <div>
                <div className="font-semibold text-[14px]">{sym}</div>
                <div className="text-[12px]" style={{ color: 'var(--text-dim)' }}>{companyName}</div>
              </div>
              {price && <div className="ml-auto font-mono text-[18px] font-bold">{fmtPrice(price)}</div>}
            </div>
          )}
        </div>

        {!sym ? (
          <div className="card p-20 text-center">
            <div className="mb-4 flex justify-center"><svg width="44" height="44" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" style={{opacity:0.3}}><rect x="2" y="1" width="12" height="14" rx="1.5"/><rect x="4" y="3" width="8" height="3" rx="0.5"/><circle cx="5" cy="9" r="0.75" fill="currentColor" stroke="none"/><circle cx="8" cy="9" r="0.75" fill="currentColor" stroke="none"/><circle cx="11" cy="9" r="0.75" fill="currentColor" stroke="none"/><circle cx="5" cy="12" r="0.75" fill="currentColor" stroke="none"/><circle cx="8" cy="12" r="0.75" fill="currentColor" stroke="none"/><circle cx="11" cy="12" r="0.75" fill="currentColor" stroke="none"/></svg></div>
                        <div className="font-semibold text-[16px] mb-2">Search for a stock above</div>
            <div className="text-[13px]" style={{ color: 'var(--text-dim)' }}>Type any ticker or company name to run a DCF valuation</div>
          </div>
        ) : loading ? (
          <div className="card p-20 text-center" style={{ color: 'var(--text-faint)' }}>Loading financial data for {sym}…</div>
        ) : (
          <div className="grid grid-cols-3 gap-6">
            {/* Inputs */}
            <div className="space-y-4">
              <div className="card p-5">
                <div className="font-semibold text-[14px] mb-1" style={{ color: 'var(--gold)' }}>Model Inputs</div>
                <div className="text-[10px] mb-4" style={{ color: 'var(--text-faint)' }}>Two-stage DCF · Exit multiple blend · Gordon Growth terminal value</div>

                <div className="mb-4">
                  <label className="text-[11px] uppercase tracking-[1px] mb-1.5 block" style={{ color: 'var(--text-faint)' }}>Valuation Metric</label>
                  <select value={metric} onChange={e => setMetric(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg text-[13px] outline-none"
                    style={{ background: 'var(--bg)', border: '1px solid var(--border-dim)', color: 'var(--text)' }}>
                    {METRICS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                                      </select>
                </div>

                <div className="mb-4">
                  <label className="text-[11px] uppercase tracking-[1px] mb-1.5 block" style={{ color: 'var(--text-faint)' }}>Projection Horizon</label>
                  <div className="flex gap-2">
                    {[3,5,10].map(y => {
                      const locked = !isPro && y === 10
                      return (
                        <button key={y} onClick={() => !locked && setYears(y)}
                          className="flex-1 py-2 rounded-lg text-[13px] font-semibold transition-all relative"
                          style={{ background: years===y ? 'var(--gold)' : 'var(--bg)', color: years===y ? '#000' : locked ? 'var(--text-faint)' : 'var(--text-dim)', border: '1px solid var(--border-dim)', opacity: locked ? 0.5 : 1, cursor: locked ? 'not-allowed' : 'pointer' }}>
                          {y}yr{locked && ' 🔒'}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {[
                  { label: 'Stage 1 CAGR',            value: growthRate,         set: setGrowthRate,         hint: 'Auto-filled from historical data',           suffix: '%' },
                  { label: 'Annual Growth Decay',      value: decayRate,          set: setDecayRate,          hint: 'Reduces growth each year (0 = no decay)',    suffix: '%' },
                  { label: 'Terminal Growth Rate',     value: terminalGrowthRate, set: setTerminalGrowthRate, hint: 'Perpetuity rate — typically 2–4% (GDP)',     suffix: '%' },
                  { label: metricDef.multipleLabel + ' Exit Multiple', value: exitMultiple, set: setExitMultiple, hint: 'Valuation multiple at end of forecast', suffix: 'x' },
                                    { label: 'Discount Rate (WACC)',     value: desiredReturn,      set: setDesiredReturn,      hint: 'Required rate of return / cost of capital',  suffix: '%' },
                ].map(inp => (
                  <div key={inp.label} className="mb-4">
                    <label className="text-[11px] uppercase tracking-[1px] mb-1.5 block" style={{ color: 'var(--text-faint)' }}>{inp.label}</label>
                    <div className="flex items-center gap-2">
                      <input type="number" value={inp.value}
                        onChange={e => inp.set(parseFloat(e.target.value) || 0)}
                        className="flex-1 px-3 py-2 rounded-lg text-[13px] font-mono outline-none"
                        style={{ background: 'var(--bg)', border: '1px solid var(--border-dim)', color: 'var(--text)' }} />
                      <span className="text-[12px] w-5 text-right" style={{ color: 'var(--text-dim)' }}>{inp.suffix}</span>
                    </div>
                    <div className="text-[10px] mt-1" style={{ color: 'var(--text-faint)' }}>{inp.hint}</div>
                  </div>
                ))}
              </div>

              <div className="card p-5">
                <div className="text-[11px] uppercase tracking-[1px] mb-3" style={{ color: 'var(--text-faint)' }}>Current Snapshot</div>
                <div className="space-y-2.5">
                  {[
                    { label: 'Stock Price',   value: price ? fmtPrice(price) : '—' },
                    { label: 'Market Cap',    value: marketCap ? fmtB(marketCap) : '—' },
                    { label: `Latest ${metricDef.label}`, value: latestValue ? fmtB(latestValue) : '—' },
                    { label: 'Data Points',   value: historicalRows.filter(r => Number(r[metricDef.key]) > 0).length + ' years' },
                  ].map(s => (
                    <div key={s.label} className="flex justify-between text-[12px]">
                      <span style={{ color: 'var(--text-dim)' }}>{s.label}</span>
                      <span className="font-mono font-semibold">{s.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Results */}
            <div className="col-span-2 space-y-5">
              {/* Summary */}
              <div className="card p-6">
                {dcfResult && fairValue && futurePrice && price ? (
                  <>
                    <div className="text-[14px] font-medium mb-2" style={{ color: (marginOfSafety??0) >= 0 ? 'var(--green)' : 'var(--red)' }}>
                      {sym} is <strong>{Math.abs(marginOfSafety??0).toFixed(1)}% {(marginOfSafety??0) >= 0 ? 'undervalued' : 'overvalued'}</strong> based on a {years}-year two-stage DCF using {metricDef.label}.
                                          </div>
                    <div className="text-[13px] mb-5" style={{ color: 'var(--text-dim)' }}>
                      At a {desiredReturn}% discount rate, fair value is <strong style={{ color: 'var(--gold)' }}>{fmtPrice(fairValue)}</strong>.
                      Buying at {fmtPrice(price)} implies a {years}yr CAGR of <strong style={{ color: (impliedCAGR??0) >= desiredReturn ? 'var(--green)' : 'var(--red)' }}>{fmtPct(impliedCAGR??0)}</strong>.
                    </div>

                    <div className="grid grid-cols-4 gap-4">
                      {[
                        { label: "Today's Price",     value: fmtPrice(price),        color: 'var(--text)',   sub: 'Current market price' },
                        { label: `${years}yr Target`, value: fmtPrice(futurePrice),  color: 'var(--green)',  sub: `At ${exitMultiple}x ${metricDef.multipleLabel}` },
                        { label: 'Blended Fair Value',value: fmtPrice(fairValue),     color: (marginOfSafety??0) >= 0 ? 'var(--green)' : 'var(--red)', sub: 'DCF + exit multiple blend' },
                        { label: 'Implied CAGR',      value: fmtPct(impliedCAGR??0), color: (impliedCAGR??0) >= desiredReturn ? 'var(--green)' : 'var(--red)', sub: `vs ${desiredReturn}% hurdle rate` },
                      ].map(s => (
                        <div key={s.label} className="rounded-xl p-4" style={{ background: 'var(--surface2)' }}>
                          <div className="text-[10px] uppercase tracking-[1px] mb-1" style={{ color: 'var(--text-faint)' }}>{s.label}</div>
                          <div className="font-mono text-[18px] font-bold mb-0.5" style={{ color: s.color }}>{s.value}</div>
                          <div className="text-[10px]" style={{ color: 'var(--text-faint)' }}>{s.sub}</div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-5">
                      <div className="flex justify-between text-[11px] mb-1.5" style={{ color: 'var(--text-faint)' }}>
                        <span>Margin of Safety</span>
                        <span style={{ color: (marginOfSafety??0) >= 0 ? 'var(--green)' : 'var(--red)' }}>{fmtPct(marginOfSafety??0)}</span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg)' }}>
                        <div className="h-2 rounded-full" style={{
                          width: Math.min(Math.abs(marginOfSafety??0), 100) + '%',
                          background: (marginOfSafety??0) >= 0 ? 'var(--green)' : 'var(--red)',
                        }} />
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-4" style={{ color: 'var(--text-faint)' }}>
                    {latestValue ? 'Adjust inputs to run the model.' : `No ${metricDef.label} data available for ${sym}.`}
                  </div>
                )}
              </div>

              {/* Metric Bar Chart */}
              {metricChartData.length > 0 && (
                <div className="card p-5">
                  <div className="font-semibold text-[13px] mb-1">{metricDef.label} — Historical & Projected</div>
                  <div className="text-[11px] mb-4" style={{ color: 'var(--text-faint)' }}>
                    Blue = reported · Gold = projected at {growthRate}% CAGR, {decayRate}% annual decay
                  </div>
                  <ResponsiveContainer width="100%" height={260}>
                    <ComposedChart data={metricChartData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                      <XAxis dataKey="year" tick={{ fill: '#454D60', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#454D60', fontSize: 11 }} axisLine={false} tickLine={false}
                        tickFormatter={v => { const a=Math.abs(v); if(a>=1e9) return '$'+(v/1e9).toFixed(0)+'B'; if(a>=1e6) return '$'+(v/1e6).toFixed(0)+'M'; return v.toFixed(1) }} />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(v:number) => [fmtB(v), metricDef.label]}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <ReferenceLine x={String(currentYear)} stroke="rgba(255,255,255,0.12)" strokeDasharray="4 4" />
                      <Bar dataKey="value" name={metricDef.label} radius={[3,3,0,0]} isAnimationActive={false}>
                        {metricChartData.map((entry, index) => (
                          <Cell key={index} fill={entry.projected ? '#C9A84C' : '#3B4D6B'} fillOpacity={entry.projected ? 0.85 : 1} />
                        ))}
                      </Bar>
                    </ComposedChart>
                  </ResponsiveContainer>
                  <div className="flex gap-5 mt-2 text-[11px]" style={{ color: 'var(--text-faint)' }}>
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm inline-block" style={{ background:'#3B4D6B' }}/>Historical</span>
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm inline-block" style={{ background:'#C9A84C' }}/>Projected</span>
                  </div>
                </div>
              )}

              {/* Price Line Chart */}
              {priceChartData.length >= 2 && (
                <div className="card p-5">
                  <div className="font-semibold text-[13px] mb-1">Stock Price — Today vs {years}-Year Target</div>
                  <div className="text-[11px] mb-4" style={{ color: 'var(--text-faint)' }}>
                    Based on {exitMultiple}x {metricDef.multipleLabel} applied to projected {metricDef.label}
                  </div>
                  <ResponsiveContainer width="100%" height={220}>
                    <ComposedChart data={priceChartData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                      <XAxis dataKey="year" tick={{ fill:'#454D60', fontSize:11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill:'#454D60', fontSize:11 }} axisLine={false} tickLine={false}
                        tickFormatter={v => '$'+(v>=1000?(v/1000).toFixed(0)+'K':v.toFixed(0))} />
                                              <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(v:number) => ['$'+v.toFixed(2), 'Stock Price']}
                      />
                      {fairValue && (
                        <ReferenceLine y={fairValue} stroke="rgba(201,168,76,0.5)" strokeDasharray="5 3"
                          label={{ value:'Fair Value '+fmtPrice(fairValue), fill:'#C9A84C', fontSize:10, position:'right' }} />
                      )}
                      <Line type="monotone" dataKey="price" name="Price" stroke="#C9A84C" strokeWidth={3}
                        dot={{ r:6, fill:'#C9A84C', stroke:'#080A0E', strokeWidth:2 }}
                        strokeDasharray="0"
                        connectNulls
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Methodology note */}
              <div className="rounded-xl p-4 text-[11px] leading-6" style={{ background:'rgba(201,168,76,0.06)', border:'1px solid rgba(201,168,76,0.15)', color:'var(--text-faint)' }}>
                <strong style={{ color:'var(--gold)' }}>Methodology:</strong> Two-stage DCF — Stage 1 projects {metricDef.label} for {years} years at {growthRate}% CAGR (decaying {decayRate}%/year), discounted at {desiredReturn}%. Stage 2 uses Gordon Growth Model at {terminalGrowthRate}% perpetuity. Fair value = 50% PV of terminal value + 50% PV of {exitMultiple}x {metricDef.multipleLabel} exit — standard institutional blending.
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  )
}
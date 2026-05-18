'use client'
import AppShell from '@/components/layout/AppShell'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState, useEffect } from 'react'
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts'
import { useTooltipStyle } from '@/hooks/useTooltipStyle'

interface FinRow { date: string; calendarYear: string; [k: string]: unknown }

const METRICS = [
  { id: 'fcf',       label: 'Free Cash Flow',       key: 'freeCashFlow',            multipleLabel: 'P/FCF',      perShare: false },
  { id: 'ocf',       label: 'Operating Cash Flow',   key: 'operatingCashFlow',       multipleLabel: 'P/OCF',      perShare: false },
  { id: 'netIncome', label: 'Net Income',            key: 'netIncome',               multipleLabel: 'P/E',        perShare: false },
  { id: 'eps',       label: 'EPS (Diluted)',          key: 'epsdiluted',              multipleLabel: 'P/E',        perShare: true  },
  { id: 'bookValue', label: 'Book Value',            key: 'totalStockholdersEquity', multipleLabel: 'P/B',        perShare: false },
  { id: 'opIncome',  label: 'Operating Income',      key: 'operatingIncome',         multipleLabel: 'P/OI',       perShare: false },
  { id: 'ebitda',    label: 'EBITDA',                key: 'ebitda',                  multipleLabel: 'EV/EBITDA',  perShare: false },
]

function fmtB(n: number | null) {
  if (n == null || isNaN(n)) return '—'
  const abs = Math.abs(n)
  if (abs >= 1e12) return '$' + (n/1e12).toFixed(2) + 'T'
  if (abs >= 1e9)  return '$' + (n/1e9).toFixed(2) + 'B'
  if (abs >= 1e6)  return '$' + (n/1e6).toFixed(2) + 'M'
  if (abs >= 1e3)  return '$' + (n/1e3).toFixed(1) + 'K'
  return '$' + n.toFixed(2)
}
function fmtPrice(n: number) { return '$' + n.toFixed(2) }
function fmtPct(n: number)   { return (n >= 0 ? '+' : '') + n.toFixed(2) + '%' }

/**
 * Institutional DCF Engine
 *
 * Two-stage model used by top-tier investment banks:
 * Stage 1: Explicit forecast period (3/5/10 years) with declining growth (decay)
 * Stage 2: Terminal value using Gordon Growth Model at perpetuity growth rate
 * Discount rate = WACC approximation based on desired return of equity
 *
 * Fair Value = PV of Stage 1 cash flows + PV of Terminal Value
 * All discounted back at the desired rate of return.
 */
function runDCF(params: {
  latestMetric: number      // latest annual metric value (e.g. FCF in $)
  growthRate: number        // year-1 growth rate (%)
  decayRate: number         // annual decay of growth rate (%)
  terminalGrowthRate: number// perpetuity growth rate (%)
  discountRate: number      // WACC / desired return (%)
  exitMultiple: number      // P/FCF, P/E etc at end of projection
  years: number             // projection horizon
  isPerShare: boolean       // if true, metric is already per-share (EPS)
  impliedShares: number     // market cap / current price
  currentPrice: number
}) {
  const {
    latestMetric, growthRate, decayRate, terminalGrowthRate,
    discountRate, exitMultiple, years, isPerShare, impliedShares, currentPrice
  } = params

  const dr = discountRate / 100
  const tgr = terminalGrowthRate / 100

  let metricVal = latestMetric
  let growRate  = growthRate
  let pvSum     = 0
  const yearlyData: Array<{ year: number; metricValue: number; presentValue: number; discountFactor: number }> = []

  // Stage 1: Explicit forecast period
  for (let y = 1; y <= years; y++) {
    if (decayRate > 0) growRate = growRate * (1 - decayRate / 100)
    metricVal = metricVal * (1 + growRate / 100)

    const discountFactor = Math.pow(1 + dr, y)
    let cashFlowForDiscount: number

    if (isPerShare) {
      cashFlowForDiscount = metricVal
    } else {
      cashFlowForDiscount = metricVal / impliedShares
    }

    const pv = cashFlowForDiscount / discountFactor
    pvSum += pv
    yearlyData.push({ year: y, metricValue: metricVal, presentValue: pv, discountFactor })
  }

  // Stage 2: Terminal Value (Gordon Growth Model)
  // TV = FinalMetric * (1 + tgr) / (dr - tgr)
  const finalMetricPerShare = isPerShare ? metricVal : metricVal / impliedShares
  const terminalValue = finalMetricPerShare * (1 + tgr) / Math.max(dr - tgr, 0.001)
  const pvTerminalValue = terminalValue / Math.pow(1 + dr, years)

  // Method 2: Exit Multiple approach
  // Fair value using exit multiple at end of projection
  const exitPricePerShare = isPerShare
    ? metricVal * exitMultiple
    : (metricVal / impliedShares) * exitMultiple
  const pvExitPrice = exitPricePerShare / Math.pow(1 + dr, years)

  // Blend: 50% DCF terminal value, 50% exit multiple (institutional standard)
  const blendedFairValue = (pvSum + pvTerminalValue * 0.5 + pvSum + pvExitPrice * 0.5) / 2

  // Future price = exit multiple approach (what the stock trades at in N years)
  const futurePrice = exitPricePerShare

  // Implied CAGR from current price to future price
  const impliedCAGR = currentPrice > 0 && futurePrice > 0
    ? (Math.pow(futurePrice / currentPrice, 1 / years) - 1) * 100
    : 0

  // Margin of safety
  const marginOfSafety = currentPrice > 0 ? ((blendedFairValue - currentPrice) / currentPrice) * 100 : 0

  return {
    fairValue: blendedFairValue,
    futurePrice,
    impliedCAGR,
    marginOfSafety,
    pvTerminalValue,
    pvExitPrice,
    terminalValuePct: blendedFairValue > 0 ? (pvTerminalValue / blendedFairValue) * 100 : 0,
    yearlyData,
  }
}

export default function DCFPage() {
  const tooltipStyle = useTooltipStyle()
  const params = useParams()
  const sym    = (params?.symbol as string)?.toUpperCase() || ''

  const [metric,             setMetric]             = useState('fcf')
  const [growthRate,         setGrowthRate]         = useState(15)
  const [decayRate,          setDecayRate]          = useState(5)
  const [terminalGrowthRate, setTerminalGrowthRate] = useState(3)
  const [exitMultiple,       setExitMultiple]       = useState(25)
  const [desiredReturn,      setDesiredReturn]      = useState(10)
  const [years,              setYears]              = useState(5)
  const [price,              setPrice]              = useState<number | null>(null)
  const [marketCap,          setMarketCap]          = useState<number | null>(null)
  const [historicalRows,     setHistoricalRows]     = useState<FinRow[]>([])
  const [loading,            setLoading]            = useState(true)

  const metricDef = METRICS.find(m => m.id === metric) || METRICS[0]

  useEffect(() => {
    if (!sym) return
    setLoading(true)
    Promise.all([
      fetch('/api/quotes?symbols=' + sym).then(r => r.json()),
      fetch('/api/financials?symbol=' + sym + '&type=income-statement&period=annual&limit=10').then(r => r.json()),
      fetch('/api/financials?symbol=' + sym + '&type=cash-flow-statement&period=annual&limit=10').then(r => r.json()),
      fetch('/api/financials?symbol=' + sym + '&type=balance-sheet-statement&period=annual&limit=10').then(r => r.json()),
    ]).then(([quotes, income, cashflow, balance]) => {
      const q = Array.isArray(quotes) ? quotes[0] : null
      if (q) {
        setPrice(q.price || null)
        setMarketCap(q.marketCap || null)
      }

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

      // Auto-calc historical CAGR for selected metric
      const vals = sorted.map(r => Number(r[metricDef.key])).filter(v => v > 0)
      if (vals.length >= 2) {
        const cagr = (Math.pow(vals[vals.length-1] / vals[0], 1 / (vals.length-1)) - 1) * 100
        setGrowthRate(Math.round(Math.max(-50, Math.min(100, cagr)) * 10) / 10)
      }

      // Auto-set exit multiple from current valuation
      if (q?.price && q?.marketCap && sorted.length > 0) {
        const latestVal = Number(sorted[sorted.length-1][metricDef.key])
        if (latestVal > 0) {
          if (metricDef.perShare) {
            setExitMultiple(Math.round(Math.min(q.price / latestVal, 150)))
          } else {
            setExitMultiple(Math.round(Math.min(q.marketCap / latestVal, 100)))
          }
        }
      }

      setLoading(false)
    }).catch(() => setLoading(false))
  }, [sym, metric])

  const latestRow    = historicalRows[historicalRows.length - 1]
  const latestValue  = latestRow ? (Number(latestRow[metricDef.key]) || null) : null
  const impliedShares = price && marketCap ? marketCap / price : 1e9
  const currentYear   = new Date().getFullYear()

  // Run the institutional DCF model
  const dcfResult = latestValue && price && marketCap ? runDCF({
    latestMetric:      latestValue,
    growthRate,
    decayRate,
    terminalGrowthRate,
    discountRate:      desiredReturn,
    exitMultiple,
    years,
    isPerShare:        metricDef.perShare,
    impliedShares,
    currentPrice:      price,
  }) : null

  // Build chart data: historical bars + projected bars + stock price line
  const histChartData = historicalRows
    .filter(r => Number(r[metricDef.key]) > 0)
    .map(r => ({
      year:         r.calendarYear,
      metricValue:  Number(r[metricDef.key]),
      stockPrice:   null as number | null,
      isProjected:  false,
    }))

  const projChartData = dcfResult ? dcfResult.yearlyData.map((d, i) => ({
    year:        String(currentYear + d.year),
    metricValue: d.metricValue,
    stockPrice:  i === dcfResult.yearlyData.length - 1 ? dcfResult.futurePrice : null,
    isProjected: true,
  })) : []

  // Add current price bridge point
  const bridgePoint = price ? [{
    year:        String(currentYear),
    metricValue: latestValue || 0,
    stockPrice:  price,
    isProjected: false,
  }] : []

  const chartData = [...histChartData, ...bridgePoint, ...projChartData]

  // Price line: connect current price to future price
  const priceLineData = chartData.map(d => ({
    ...d,
    priceLine: d.stockPrice,
  }))

  const { fairValue, futurePrice, impliedCAGR, marginOfSafety } = dcfResult || {}

  return (
    <AppShell>
      <div className="max-w-7xl">
        <div className="flex items-center gap-2 text-[12px] mb-6" style={{ color: 'var(--text-faint)' }}>
          <Link href="/dashboard" className="hover:text-white">Dashboard</Link>
          <span>/</span>
          <Link href={'/stock/' + sym} className="hover:text-white">{sym}</Link>
          <span>/</span>
          <span style={{ color: 'var(--text)' }}>DCF Calculator</span>
        </div>

        <div className="flex gap-1 mb-8 border-b border-white/[0.06]">
          {[
            { label: 'Overview',        href: '/stock/' + sym },
            { label: 'Financials',      href: '/stock/' + sym + '/financials' },
            { label: 'Valuation Score', href: '/stock/' + sym + '/valuation' },
            { label: 'DCF Calculator',  href: '/stock/' + sym + '/dcf', active: true },
            { label: 'AI Report',       href: '/reports' },
          ].map(t => (
            <Link key={t.label} href={t.href}
              className="px-4 py-2.5 text-[13px] font-medium rounded-t-lg transition-colors border-b-2"
              style={{ color: t.active ? 'var(--gold)' : 'var(--text-dim)', borderColor: t.active ? 'var(--gold)' : 'transparent' }}>
              {t.label}
            </Link>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-32" style={{ color: 'var(--text-faint)' }}>
            Loading financial data…
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-6">

            {/* ── Inputs ── */}
            <div className="space-y-4">
              <div className="card p-5">
                <div className="font-semibold text-[14px] mb-1" style={{ color: 'var(--gold)' }}>DCF Model Inputs</div>
                <div className="text-[10px] mb-4" style={{ color: 'var(--text-faint)' }}>Two-stage discounted cash flow with terminal value</div>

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
                    {[3, 5, 10].map(y => (
                      <button key={y} onClick={() => setYears(y)}
                        className="flex-1 py-2 rounded-lg text-[13px] font-semibold transition-all"
                        style={{ background: years === y ? 'var(--gold)' : 'var(--bg)', color: years === y ? '#000' : 'var(--text-dim)', border: '1px solid var(--border-dim)' }}>
                        {y}yr
                      </button>
                    ))}
                  </div>
                </div>

                {[
                  { label: 'Stage 1 CAGR Growth Rate', value: growthRate, set: setGrowthRate, hint: 'Historical CAGR auto-filled — edit to adjust', suffix: '%' },
                  { label: 'Annual Growth Decay Rate',  value: decayRate, set: setDecayRate,  hint: 'Reduces growth rate each year (0 = no decay)', suffix: '%' },
                  { label: 'Terminal Growth Rate',      value: terminalGrowthRate, set: setTerminalGrowthRate, hint: 'Perpetuity growth (typically 2–4% = GDP)', suffix: '%' },
                  { label: metricDef.multipleLabel + ' Exit Multiple', value: exitMultiple, set: setExitMultiple, hint: 'Valuation multiple applied at end of forecast', suffix: 'x' },
                  { label: 'Discount Rate (WACC)',      value: desiredReturn, set: setDesiredReturn, hint: 'Required rate of return / cost of capital', suffix: '%' },
                ].map(inp => (
                  <div key={inp.label} className="mb-4">
                    <label className="text-[11px] uppercase tracking-[1px] mb-1.5 block" style={{ color: 'var(--text-faint)' }}>{inp.label}</label>
                    <div className="flex items-center gap-2">
                      <input type="number" value={inp.value}
                        onChange={e => inp.set(parseFloat(e.target.value) || 0)}
                        className="flex-1 px-3 py-2 rounded-lg text-[13px] font-mono outline-none"
                        style={{ background: 'var(--bg)', border: '1px solid var(--border-dim)', color: 'var(--text)' }} />
                      <span className="text-[12px] w-5" style={{ color: 'var(--text-dim)' }}>{inp.suffix}</span>
                    </div>
                    <div className="text-[10px] mt-1" style={{ color: 'var(--text-faint)' }}>{inp.hint}</div>
                  </div>
                ))}
              </div>

              {/* Current data snapshot */}
              <div className="card p-5">
                <div className="text-[11px] uppercase tracking-[1px] mb-3" style={{ color: 'var(--text-faint)' }}>Current Snapshot</div>
                <div className="space-y-2.5">
                  {[
                    { label: 'Stock Price',         value: price ? fmtPrice(price) : '—' },
                    { label: 'Market Cap',           value: marketCap ? fmtB(marketCap) : '—' },
                    { label: `Latest ${metricDef.label}`, value: latestValue ? fmtB(latestValue) : '—' },
                    { label: 'Data Points',          value: historicalRows.filter(r => Number(r[metricDef.key]) > 0).length + ' years' },
                  ].map(s => (
                    <div key={s.label} className="flex justify-between text-[12px]">
                      <span style={{ color: 'var(--text-dim)' }}>{s.label}</span>
                      <span className="font-mono font-semibold">{s.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* ── Results ── */}
            <div className="col-span-2 space-y-5">

              {/* Summary banner */}
              <div className="card p-6">
                {dcfResult && fairValue && futurePrice && price ? (
                  <>
                    <div className="text-[14px] font-medium mb-2" style={{ color: (marginOfSafety ?? 0) >= 0 ? 'var(--green)' : 'var(--red)' }}>
                      {sym} is <strong>{Math.abs(marginOfSafety ?? 0).toFixed(1)}% {(marginOfSafety ?? 0) >= 0 ? 'undervalued' : 'overvalued'}</strong> based on a {years}-year two-stage DCF using {metricDef.label}.
                    </div>
                    <div className="text-[13px] mb-5" style={{ color: 'var(--text-dim)' }}>
                      At a {desiredReturn}% discount rate, the model implies a fair value of{' '}
                      <strong style={{ color: 'var(--gold)' }}>{fmtPrice(fairValue)}</strong>.
                      Buying today at {fmtPrice(price)} implies a {years}-year CAGR of{' '}
                      <strong style={{ color: (impliedCAGR ?? 0) >= desiredReturn ? 'var(--green)' : 'var(--red)' }}>{fmtPct(impliedCAGR ?? 0)}</strong>.
                    </div>

                    <div className="grid grid-cols-4 gap-4">
                      {[
                        { label: "Today's Price",    value: fmtPrice(price),            color: 'var(--text)',    sub: 'Current market price' },
                        { label: `${years}yr Target`, value: fmtPrice(futurePrice),     color: 'var(--green)',   sub: `At ${exitMultiple}x ${metricDef.multipleLabel}` },
                        { label: 'Blended Fair Value',value: fmtPrice(fairValue),        color: (marginOfSafety ?? 0) >= 0 ? 'var(--green)' : 'var(--red)', sub: '50% DCF + 50% exit multiple' },
                        { label: 'Implied CAGR',      value: fmtPct(impliedCAGR ?? 0),  color: (impliedCAGR ?? 0) >= desiredReturn ? 'var(--green)' : 'var(--red)', sub: `vs ${desiredReturn}% hurdle rate` },
                      ].map(s => (
                        <div key={s.label} className="rounded-xl p-4" style={{ background: 'var(--surface2)' }}>
                          <div className="text-[10px] uppercase tracking-[1px] mb-1" style={{ color: 'var(--text-faint)' }}>{s.label}</div>
                          <div className="font-mono text-[18px] font-bold mb-1" style={{ color: s.color }}>{s.value}</div>
                          <div className="text-[10px]" style={{ color: 'var(--text-faint)' }}>{s.sub}</div>
                        </div>
                      ))}
                    </div>

                    {/* Margin of safety bar */}
                    <div className="mt-5">
                      <div className="flex justify-between text-[11px] mb-1.5" style={{ color: 'var(--text-faint)' }}>
                        <span>Margin of Safety</span>
                        <span style={{ color: (marginOfSafety ?? 0) >= 0 ? 'var(--green)' : 'var(--red)' }}>{fmtPct(marginOfSafety ?? 0)}</span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg)' }}>
                        <div className="h-2 rounded-full transition-all" style={{
                          width: Math.min(Math.abs(marginOfSafety ?? 0), 100) + '%',
                          background: (marginOfSafety ?? 0) >= 0 ? 'var(--green)' : 'var(--red)',
                        }} />
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-[13px] py-4 text-center" style={{ color: 'var(--text-faint)' }}>
                    {latestValue ? 'Adjust inputs to run the model.' : `No ${metricDef.label} data available for ${sym}.`}
                  </div>
                )}
              </div>

              {/* Stock Price Line Chart */}
              {priceLineData.filter(d => d.priceLine != null).length >= 2 && (
                <div className="card p-5">
                  <div className="font-semibold text-[13px] mb-1">Stock Price Projection</div>
                  <div className="text-[11px] mb-4" style={{ color: 'var(--text-faint)' }}>Current price bridged to {years}-year target via {metricDef.multipleLabel} exit multiple</div>
                  <ResponsiveContainer width="100%" height={260}>
                    <ComposedChart data={priceLineData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                      <XAxis dataKey="year" tick={{ fill: '#454D60', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#454D60', fontSize: 11 }} axisLine={false} tickLine={false}
                        tickFormatter={v => '$' + (v >= 1000 ? (v/1000).toFixed(0) + 'K' : v.toFixed(0))} />
                      <Tooltip contentStyle={tooltipStyle}
                        formatter={(v: number, name: string) => ['$' + v.toFixed(2), name]} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <ReferenceLine x={String(currentYear)} stroke="rgba(255,255,255,0.12)" strokeDasharray="4 4"
                        label={{ value: 'Today', fill: '#454D60', fontSize: 10, position: 'top' }} />
                      {fairValue && (
                        <ReferenceLine y={fairValue} stroke="rgba(201,168,76,0.4)" strokeDasharray="4 4"
                          label={{ value: 'Fair Value', fill: '#C9A84C', fontSize: 10, position: 'right' }} />
                      )}
                      <Line type="monotone" dataKey="priceLine" name="Price" stroke="#C9A84C" strokeWidth={2.5}
                        dot={(p) => p.payload.stockPrice != null ? <circle key={p.key} cx={p.cx} cy={p.cy} r={5} fill="#C9A84C" stroke="#080A0E" strokeWidth={2} /> : <g key={p.key}/>}
                        connectNulls />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Metric Bar Chart */}
              {chartData.filter(d => d.metricValue > 0).length > 0 && (
                <div className="card p-5">
                  <div className="font-semibold text-[13px] mb-1">{metricDef.label}: Historical & Projected</div>
                  <div className="text-[11px] mb-4" style={{ color: 'var(--text-faint)' }}>
                    Blue = reported · Gold = projected at {growthRate}% CAGR with {decayRate}% annual decay
                  </div>
                  <ResponsiveContainer width="100%" height={240}>
                    <ComposedChart data={chartData.filter(d => d.metricValue > 0)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                      <XAxis dataKey="year" tick={{ fill: '#454D60', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#454D60', fontSize: 11 }} axisLine={false} tickLine={false}
                        tickFormatter={v => { const a = Math.abs(v); if (a >= 1e9) return '$'+(v/1e9).toFixed(0)+'B'; if (a >= 1e6) return '$'+(v/1e6).toFixed(0)+'M'; return v.toFixed(1) }} />
                      <Tooltip contentStyle={tooltipStyle}
                        formatter={(v: number) => [fmtB(v), metricDef.label]} />
                      <ReferenceLine x={String(currentYear)} stroke="rgba(255,255,255,0.12)" strokeDasharray="4 4" />
                      <Bar dataKey="metricValue" name={metricDef.label} radius={[3,3,0,0]} isAnimationActive={false}
                        fill="#3B4D6B">
                        {chartData.filter(d => d.metricValue > 0).map((entry, index) => (
                          <rect key={index} fill={entry.isProjected ? '#C9A84C99' : '#3B4D6B'} />
                        ))}
                      </Bar>
                    </ComposedChart>
                  </ResponsiveContainer>
                  <div className="flex gap-5 mt-2 text-[11px]" style={{ color: 'var(--text-faint)' }}>
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm inline-block" style={{ background: '#3B4D6B' }} />Historical (Reported)</span>
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm inline-block" style={{ background: '#C9A84C' }} />Projected (Model)</span>
                  </div>
                </div>
              )}

              {/* Model methodology note */}
              <div className="rounded-xl p-4 text-[11px] leading-6" style={{ background: 'rgba(201,168,76,0.06)', border: '1px solid rgba(201,168,76,0.15)', color: 'var(--text-faint)' }}>
                <strong style={{ color: 'var(--gold)' }}>Model Methodology:</strong> Two-stage DCF.
                Stage 1 projects {metricDef.label} for {years} years at {growthRate}% CAGR decaying {decayRate}%/year, discounted at {desiredReturn}%.
                Stage 2 applies Gordon Growth Model at {terminalGrowthRate}% perpetuity rate.
                Fair value = 50% PV of terminal value + 50% PV of exit at {exitMultiple}x {metricDef.multipleLabel} — standard institutional blending methodology.
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  )
}
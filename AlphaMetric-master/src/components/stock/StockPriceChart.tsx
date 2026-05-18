'use client'
import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import {
  AreaChart, Area, LineChart, Line, XAxis, YAxis, Tooltip,
  ResponsiveContainer, ReferenceLine, Brush,
} from 'recharts'
import { useTooltipStyle } from '@/hooks/useTooltipStyle'

const INTERVALS = ['1D', '1M', '3M', '1Y', '3Y', '5Y', 'MAX'] as const
type Interval = typeof INTERVALS[number]

type Mode = 'price' | 'drawdown' | 'growth'
const MODES: { id: Mode; label: string }[] = [
  { id: 'price',    label: 'Price' },
  { id: 'drawdown', label: 'Drawdowns' },
  { id: 'growth',   label: '$1K Growth' },
]

const RANGE_MAP: Record<Interval, string> = {
  '1D': '1d', '1M': '1mo', '3M': '3mo', '1Y': '1y', '3Y': '3y', '5Y': '5y', 'MAX': 'max',
}

const COMPARE_COLORS = ['#8B5CF6', '#F59E0B', '#10B981', '#EF4444', '#3B82F6']

function fmtLabel(t: number, iv: Interval): string {
  const d = new Date(t)
  if (iv === '1D') return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
  if (['1M', '3M'].includes(iv))
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
}

function fmtDollar(v: number): string {
  if (v >= 1_000_000) return '$' + (v / 1_000_000).toFixed(2) + 'M'
  if (v >= 1_000)     return '$' + (v / 1_000).toFixed(2) + 'K'
  return '$' + v.toFixed(2)
}

// Binary search: find the point in pts whose timestamp is closest to t
function findClosest(pts: Point[], t: number): Point | null {
  if (!pts.length) return null
  let lo = 0, hi = pts.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (pts[mid].t < t) lo = mid + 1
    else hi = mid
  }
  return pts[lo]
}

interface Point { t: number; c: number }

export default function StockPriceChart({ symbol, livePrice }: { symbol: string; livePrice?: number | null }) {
  const [interval, setIntervalKey] = useState<Interval>('1Y')
  const [mode, setMode]            = useState<Mode>('price')
  const [points, setPoints]        = useState<Point[]>([])
  const [prev, setPrev]            = useState<number | null>(null)
  const [loading, setLoading]      = useState(true)

  // Compare
  const [compareSymbols, setCompareSymbols] = useState<string[]>([])
  const [compareData, setCompareData]       = useState<Record<string, Point[]>>({})
  const [compareQuery, setCompareQuery]     = useState('')
  const [compareResults, setCompareResults] = useState<{ symbol: string; name: string }[]>([])
  const [showSearch, setShowSearch]         = useState(false)

  // Fullscreen
  const [isFullscreen, setIsFullscreen] = useState(false)

  const cardRef     = useRef<HTMLDivElement>(null)
  const chartRef    = useRef<HTMLDivElement>(null)
  const searchRef   = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const tooltipStyle = useTooltipStyle()

  // Fetch main symbol
  useEffect(() => {
    setLoading(true)
    fetch(`/api/stock-chart?symbol=${symbol}&range=${RANGE_MAP[interval]}`)
      .then(r => r.json())
      .then(d => { setPoints(d.points ?? []); setPrev(d.prev ?? null) })
      .catch(() => setPoints([]))
      .finally(() => setLoading(false))
  }, [symbol, interval])

  // Fetch compare symbols — reset data when interval changes
  useEffect(() => {
    if (!compareSymbols.length) return
    setCompareData({})
    compareSymbols.forEach(sym => {
      fetch(`/api/stock-chart?symbol=${sym}&range=${RANGE_MAP[interval]}`)
        .then(r => r.json())
        .then(d => setCompareData(prev => ({ ...prev, [sym]: d.points ?? [] })))
        .catch(() => {})
    })
  }, [compareSymbols, interval])

  // Compare search autocomplete
  useEffect(() => {
    if (!compareQuery.trim()) { setCompareResults([]); return }
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(compareQuery)}`)
        const d = await r.json()
        setCompareResults(Array.isArray(d) ? d.slice(0, 6) : [])
      } catch { setCompareResults([]) }
    }, 250)
    return () => clearTimeout(t)
  }, [compareQuery])

  // Close dropdown on outside click
  useEffect(() => {
    if (!showSearch) return
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node))
        setShowSearch(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [showSearch])

  // Fullscreen change
  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handler)
    return () => document.removeEventListener('fullscreenchange', handler)
  }, [])

  // ── Main chart data (single symbol) ────────────────────────────────────────
  const chartData = useMemo(() => {
    if (!points.length) return []
    const firstPrice = points[0].c
    if (mode === 'drawdown') {
      let runMax = -Infinity
      return points.map(p => {
        runMax = Math.max(runMax, p.c)
        return { date: fmtLabel(p.t, interval), value: parseFloat(((p.c - runMax) / runMax * 100).toFixed(2)), t: p.t }
      })
    }
    if (mode === 'growth') {
      return points.map(p => ({ date: fmtLabel(p.t, interval), value: parseFloat((1000 * (p.c / firstPrice)).toFixed(2)), t: p.t }))
    }
    return points.map(p => ({ date: fmtLabel(p.t, interval), value: p.c, t: p.t }))
  }, [points, interval, mode])

  // ── Compare chart data — timestamp-aligned, mode-aware ─────────────────────
  const compareChartData = useMemo(() => {
    if (!compareSymbols.length || !points.length) return []

    const mainBase = points[0].c

    // For growth mode: find each compare symbol's price at the SAME start timestamp as main
    const compareBases: Record<string, number> = {}
    compareSymbols.forEach(sym => {
      const pts = compareData[sym]
      if (!pts?.length) return
      const startPt = findClosest(pts, points[0].t)
      if (startPt) compareBases[sym] = startPt.c
    })

    let mainRunMax = -Infinity
    const compareRunMaxes: Record<string, number> = {}
    compareSymbols.forEach(sym => { compareRunMaxes[sym] = -Infinity })

    return points.map(p => {
      mainRunMax = Math.max(mainRunMax, p.c)

      const row: Record<string, number | string> = {
        date: fmtLabel(p.t, interval),
        t: p.t,
      }

      // Main symbol value
      if (mode === 'drawdown') {
        row[symbol] = parseFloat(((p.c - mainRunMax) / mainRunMax * 100).toFixed(2))
      } else if (mode === 'growth') {
        row[symbol] = parseFloat((1000 * (p.c / mainBase)).toFixed(2))
      } else {
        row[symbol] = parseFloat(p.c.toFixed(2)) // actual price
      }

      // Compare symbols — timestamp-aligned
      compareSymbols.forEach(sym => {
        const pts = compareData[sym]
        if (!pts?.length) return
        const pt = findClosest(pts, p.t)
        if (!pt) return

        compareRunMaxes[sym] = Math.max(compareRunMaxes[sym], pt.c)

        if (mode === 'drawdown') {
          row[sym] = parseFloat(((pt.c - compareRunMaxes[sym]) / compareRunMaxes[sym] * 100).toFixed(2))
        } else if (mode === 'growth') {
          const base = compareBases[sym]
          if (base) row[sym] = parseFloat((1000 * (pt.c / base)).toFixed(2))
        } else {
          row[sym] = parseFloat(pt.c.toFixed(2)) // actual price
        }
      })

      return row
    })
  }, [compareSymbols, points, compareData, symbol, interval, mode])

  // ── Price stats ─────────────────────────────────────────────────────────────
  const first     = points[0]?.c ?? null
  const last      = livePrice ?? points[points.length - 1]?.c ?? null
  const base      = prev ?? first
  const change    = last != null && base != null ? last - base : null
  const changePct = change != null && base != null && base !== 0 ? (change / base) * 100 : null
  const isUp      = change == null || change >= 0
  const mainColor = mode === 'drawdown' ? '#FF4F6A' : isUp ? '#22C87A' : '#FF4F6A'

  const tickEvery = Math.max(1, Math.floor(chartData.length / 7))

  // ── Formatters ──────────────────────────────────────────────────────────────
  const yFmt = (v: number) => {
    if (mode === 'drawdown') return v.toFixed(1) + '%'
    return fmtDollar(v)
  }

  const compareYFmt = (v: number) => {
    if (mode === 'drawdown') return v.toFixed(1) + '%'
    return fmtDollar(v)
  }

  const singleTooltipFmt = (v: unknown) => {
    const n = v as number
    if (mode === 'drawdown') return [n.toFixed(2) + '%', 'Drawdown']
    if (mode === 'growth')   return [fmtDollar(n), '$1K Growth']
    return [fmtDollar(n), 'Price']
  }

  const compareTooltipFmt = (v: unknown, name: unknown) => {
    const n = v as number
    const label = name as string
    if (mode === 'drawdown') return [n.toFixed(2) + '%', label]
    if (mode === 'growth')   return [fmtDollar(n), label]
    return [fmtDollar(n), label]
  }

  const refLine = mode === 'drawdown' ? 0 : mode === 'growth' ? 1000 : (base ?? undefined)
  const compareRefLine = mode === 'drawdown' ? 0 : mode === 'growth' ? 1000 : null

  // ── Download ────────────────────────────────────────────────────────────────
  const downloadChart = useCallback(() => {
    const el = chartRef.current
    if (!el) return
    const svg = el.querySelector('svg')
    if (!svg) return
    const svgData = new XMLSerializer().serializeToString(svg)
    const canvas  = document.createElement('canvas')
    const ctx     = canvas.getContext('2d')
    if (!ctx) return
    const scale = 2
    canvas.width  = svg.clientWidth  * scale
    canvas.height = svg.clientHeight * scale
    const img = new Image()
    img.onload = () => {
      ctx.fillStyle = '#0B1220'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.scale(scale, scale)
      ctx.drawImage(img, 0, 0)
      const a = document.createElement('a')
      a.download = `${symbol}-${interval}-chart.png`
      a.href = canvas.toDataURL('image/png')
      a.click()
    }
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgData)
  }, [symbol, interval])

  // ── Fullscreen ──────────────────────────────────────────────────────────────
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) cardRef.current?.requestFullscreen()
    else document.exitFullscreen()
  }, [])

  const addCompare = (sym: string) => {
    if (sym === symbol || compareSymbols.includes(sym) || compareSymbols.length >= 4) return
    setCompareSymbols(p => [...p, sym])
    setCompareQuery(''); setCompareResults([]); setShowSearch(false)
  }

  const removeCompare = (sym: string) => {
    setCompareSymbols(p => p.filter(s => s !== sym))
    setCompareData(p => { const n = { ...p }; delete n[sym]; return n })
  }

  const isComparing = compareSymbols.length > 0

  return (
    <div ref={cardRef} className="card p-5 flex flex-col"
      style={{ minHeight: 480, background: isFullscreen ? 'var(--bg)' : undefined }}>

      {/* ── Top row ── */}
      <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">

        {/* Left: chips + compare button + intervals */}
        <div className="flex items-center gap-1 flex-wrap">
          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold mr-1"
            style={{ background: `${mainColor}22`, color: mainColor, border: `1px solid ${mainColor}44` }}>
            {symbol}
          </span>

          {compareSymbols.map((sym, i) => (
            <span key={sym} className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold mr-1"
              style={{ background: `${COMPARE_COLORS[i]}22`, color: COMPARE_COLORS[i], border: `1px solid ${COMPARE_COLORS[i]}44` }}>
              {sym}
              <button onClick={() => removeCompare(sym)} className="hover:opacity-70 leading-none">×</button>
            </span>
          ))}

          {compareSymbols.length < 4 && (
            <div ref={dropdownRef} className="relative mr-2">
              <button
                onClick={() => { setShowSearch(s => !s); setTimeout(() => searchRef.current?.focus(), 50) }}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold transition-colors"
                style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)', color: 'var(--text-faint)' }}>
                <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><circle cx="7" cy="7" r="5"/><path d="M11 11l3 3"/></svg>
                Compare
              </button>
              {showSearch && (
                <div className="absolute left-0 top-8 z-50 rounded-xl shadow-2xl overflow-hidden"
                  style={{ background: 'var(--surface2)', border: '1px solid var(--border)', minWidth: 230 }}>
                  <div className="flex items-center gap-2 px-3 py-2.5 border-b border-white/[0.06]">
                    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="var(--text-faint)" strokeWidth="1.5" strokeLinecap="round"><circle cx="7" cy="7" r="5"/><path d="M11 11l3 3"/></svg>
                    <input ref={searchRef}
                      className="flex-1 bg-transparent text-[13px] outline-none"
                      style={{ color: 'var(--text)', fontFamily: 'Poppins,sans-serif' }}
                      placeholder="Search symbol…"
                      value={compareQuery}
                      onChange={e => setCompareQuery(e.target.value)} />
                  </div>
                  {compareResults.length > 0 && (
                    <div className="py-1 max-h-52 overflow-y-auto">
                      {compareResults.map(r => (
                        <button key={r.symbol} onClick={() => addCompare(r.symbol)}
                          className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-white/[0.04] transition-colors">
                          <span className="font-mono text-[12px] font-semibold w-14 flex-shrink-0" style={{ color: 'var(--gold)' }}>{r.symbol}</span>
                          <span className="text-[12px] truncate" style={{ color: 'var(--text-dim)' }}>{r.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {compareQuery && compareResults.length === 0 && (
                    <div className="px-3 py-3 text-[12px]" style={{ color: 'var(--text-faint)' }}>No results</div>
                  )}
                </div>
              )}
            </div>
          )}

          {INTERVALS.map(iv => (
            <button key={iv} onClick={() => setIntervalKey(iv)}
              className="px-2.5 py-1 rounded text-[11px] font-semibold transition-colors"
              style={{
                background: interval === iv ? 'var(--gold)' : 'transparent',
                color:      interval === iv ? '#000' : 'var(--text-faint)',
                border:     '1px solid var(--border-dim)',
              }}>
              {iv}
            </button>
          ))}
        </div>

        {/* Right: mode + download + fullscreen */}
        <div className="flex items-center gap-2">
          <div className="flex gap-1 p-0.5 rounded-lg" style={{ background: 'var(--surface2)' }}>
            {MODES.map(m => (
              <button key={m.id} onClick={() => setMode(m.id)}
                className="px-3 py-1 rounded-md text-[11px] font-semibold transition-colors"
                style={{
                  background: mode === m.id ? 'var(--surface)' : 'transparent',
                  color:      mode === m.id ? 'var(--gold)' : 'var(--text-faint)',
                  boxShadow:  mode === m.id ? '0 1px 3px rgba(0,0,0,0.3)' : 'none',
                }}>
                {m.label}
              </button>
            ))}
          </div>

          <button onClick={downloadChart} title="Download chart"
            className="p-1.5 rounded-lg transition-colors hover:bg-white/[0.06]"
            style={{ border: '1px solid var(--border-dim)', color: 'var(--text-faint)' }}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 2v8M5 7l3 3 3-3"/><path d="M2 13h12"/>
            </svg>
          </button>

          <button onClick={toggleFullscreen} title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="p-1.5 rounded-lg transition-colors hover:bg-white/[0.06]"
            style={{ border: '1px solid var(--border-dim)', color: 'var(--text-faint)' }}>
            {isFullscreen ? (
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 1v4H1M11 1v4h4M5 15v-4H1M11 15v-4h4"/>
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 6V1h5M10 1h5v5M15 10v5h-5M6 15H1v-5"/>
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* ── Subtitle ── */}
      {!isComparing && mode === 'price' && last != null && (
        <div className="flex items-baseline gap-3 mb-3">
          <span className="font-mono text-[22px] font-semibold">{fmtDollar(last)}</span>
          {changePct != null && (
            <span className="font-mono text-[13px]" style={{ color: isUp ? 'var(--green)' : 'var(--red)' }}>
              {isUp ? '+' : ''}{change!.toFixed(2)} ({isUp ? '+' : ''}{changePct.toFixed(2)}%)
            </span>
          )}
        </div>
      )}
      {!isComparing && mode === 'growth' && (
        <div className="mb-3"><span className="font-mono text-[12px]" style={{ color: 'var(--text-faint)' }}>Growth of $1,000 investment</span></div>
      )}
      {!isComparing && mode === 'drawdown' && (
        <div className="mb-3"><span className="font-mono text-[12px]" style={{ color: 'var(--text-faint)' }}>% decline from all-time high</span></div>
      )}
      {isComparing && mode === 'price' && (
        <div className="mb-3"><span className="font-mono text-[12px]" style={{ color: 'var(--text-faint)' }}>Price comparison</span></div>
      )}
      {isComparing && mode === 'drawdown' && (
        <div className="mb-3"><span className="font-mono text-[12px]" style={{ color: 'var(--text-faint)' }}>% decline from period high</span></div>
      )}
      {isComparing && mode === 'growth' && (
        <div className="mb-3"><span className="font-mono text-[12px]" style={{ color: 'var(--text-faint)' }}>Growth of $1,000 investment</span></div>
      )}

      {/* ── Chart ── */}
      <div ref={chartRef} className="relative" style={{ height: 380 }}>
        {loading ? (
          <div className="h-full flex items-center justify-center text-[13px]" style={{ color: 'var(--text-faint)' }}>Loading…</div>
        ) : chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-[13px]" style={{ color: 'var(--text-faint)' }}>No price data</div>
        ) : isComparing ? (
          <ResponsiveContainer width="100%" height={380}>
            <LineChart data={compareChartData} margin={{ left: 0, right: 4, top: 8, bottom: 4 }}>
              <XAxis dataKey="date"
                tick={{ fontSize: 10, fill: 'var(--text-faint)' }}
                interval={tickEvery - 1}
                tickLine={false} axisLine={false} />
              <YAxis
                tick={{ fontSize: 10, fill: 'var(--text-faint)' }}
                tickFormatter={compareYFmt}
                width={62} tickLine={false} axisLine={false}
                domain={mode === 'drawdown' ? (['auto', 0] as [string | number, string | number]) : ['auto', 'auto']} />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={compareTooltipFmt}
                labelStyle={{ color: 'var(--text-faint)', fontSize: 11 }} />
              {compareRefLine != null && (
                <ReferenceLine y={compareRefLine} stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
              )}
              <Line dataKey={symbol} stroke={mainColor} strokeWidth={2} dot={false}
                activeDot={{ r: 4, fill: mainColor, stroke: 'var(--bg)', strokeWidth: 2 }} />
              {compareSymbols.map((sym, i) => (
                <Line key={sym} dataKey={sym} stroke={COMPARE_COLORS[i]} strokeWidth={2} dot={false}
                  activeDot={{ r: 4, fill: COMPARE_COLORS[i], stroke: 'var(--bg)', strokeWidth: 2 }} />
              ))}
              <Brush
                dataKey="date"
                height={22}
                stroke="rgba(201,168,76,0.2)"
                fill="var(--bg2)"
                travellerWidth={7}
                tickFormatter={() => ''}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height={380}>
            <AreaChart data={chartData} margin={{ left: 0, right: 4, top: 8, bottom: 4 }}>
              <defs>
                <linearGradient id={`sg-${symbol}-${mode}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={mainColor} stopOpacity={0.25} />
                  <stop offset="95%" stopColor={mainColor} stopOpacity={0}    />
                </linearGradient>
              </defs>
              <XAxis dataKey="date"
                tick={{ fontSize: 10, fill: 'var(--text-faint)' }}
                interval={tickEvery - 1}
                tickLine={false} axisLine={false} />
              <YAxis domain={mode === 'drawdown' ? (['auto', 0] as [string | number, string | number]) : ['auto', 'auto']}
                tick={{ fontSize: 10, fill: 'var(--text-faint)' }}
                tickFormatter={yFmt}
                width={62} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={singleTooltipFmt}
                labelStyle={{ color: 'var(--text-faint)', fontSize: 11 }} />
              {refLine != null && (
                <ReferenceLine y={refLine} stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
              )}
              <Area type="monotone" dataKey="value"
                stroke={mainColor} strokeWidth={2}
                fill={`url(#sg-${symbol}-${mode})`} dot={false}
                activeDot={{ r: 4, fill: mainColor, stroke: 'var(--bg)', strokeWidth: 2 }} />
              <Brush
                dataKey="date"
                height={22}
                stroke="rgba(201,168,76,0.2)"
                fill="var(--bg2)"
                travellerWidth={7}
                tickFormatter={() => ''}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}

        <div className="absolute bottom-1 right-2 flex items-center gap-1 pointer-events-none select-none">
          <span className="text-[9px]" style={{ color: 'var(--text-faint)' }}>Powered by</span>
          <span className="text-[9px] font-bold" style={{ color: 'var(--gold)' }}>AlphaMetric</span>
        </div>
      </div>
    </div>
  )
}
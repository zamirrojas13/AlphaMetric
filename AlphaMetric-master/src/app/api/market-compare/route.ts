import { NextRequest, NextResponse } from 'next/server'

const FMP_KEY = process.env.FMP_API_KEY || ''
const FMP_BASE = 'https://financialmodelingprep.com/stable'
const YF       = 'https://query1.finance.yahoo.com/v8/finance/chart'
const YF_HDR   = { 'User-Agent': 'Mozilla/5.0' }

interface HistResult { dates: string[]; closes: number[] }

const RANGE_MAP: Record<string, { fmpInterval: string; yRange: string; daysBack: number }> = {
  '1d':  { fmpInterval: '5min', yRange: '1d',  daysBack: 2   },
  '1w':  { fmpInterval: '1d',   yRange: '5d',  daysBack: 7   },
  '1m':  { fmpInterval: '1d',   yRange: '1mo', daysBack: 32  },
  'ytd': { fmpInterval: '1d',   yRange: 'ytd', daysBack: 370 },
  '1y':  { fmpInterval: '1d',   yRange: '1y',  daysBack: 370 },
  'max': { fmpInterval: '1d',   yRange: '2y',  daysBack: 750 },
}

function daysAgo(n: number) { return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10) }
function startOfYear()      { return new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10) }

// ── FMP fetch (primary) ───────────────────────────────────────────────────────
async function fetchFmp(symbol: string, fmpInterval: string, daysBack: number, rangeKey: string): Promise<HistResult | null> {
  if (!FMP_KEY) return null
  const isIntraday = fmpInterval !== '1d'
  try {
    const to   = new Date().toISOString().slice(0, 10)
    const from = rangeKey === 'ytd' ? startOfYear() : daysAgo(daysBack)

    let url: string
    if (isIntraday) {
      url = `${FMP_BASE}/historical-chart/${fmpInterval}?symbol=${symbol}&from=${from}&to=${to}&apikey=${FMP_KEY}`
    } else {
      url = `${FMP_BASE}/historical-price-eod/full?symbol=${symbol}&from=${from}&to=${to}&apikey=${FMP_KEY}`
    }

    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) return null
    const data = await res.json()
    const rows: Record<string, unknown>[] = Array.isArray(data) ? data : (data?.historical ?? [])
    if (!rows.length) return null

    const dates: string[] = []
    const closes: number[] = []

    // FMP returns newest-first for intraday, newest-first for EOD too
    const sorted = [...rows].sort((a, b) => String(a.date).localeCompare(String(b.date)))
    for (const r of sorted) {
      const dateStr = String(r.date ?? '')
      const price   = Number(r.close)
      if (!dateStr || !isFinite(price) || price <= 0) continue
      // Intraday: extract HH:MM from datetime string
      const label = isIntraday
        ? (() => {
            const d = new Date(dateStr)
            return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/New_York' })
          })()
        : dateStr.slice(0, 10)
      dates.push(label)
      closes.push(price)
    }
    if (!dates.length) return null
    return { dates, closes }
  } catch { return null }
}

// ── Yahoo fallback ────────────────────────────────────────────────────────────
async function fetchYahoo(symbol: string, interval: string, yRange: string): Promise<HistResult | null> {
  try {
    const res    = await fetch(`${YF}/${symbol}?interval=${interval}&range=${yRange}`, { headers: YF_HDR })
    const data   = await res.json()
    const result = data?.chart?.result?.[0]
    if (!result) return null
    const timestamps: number[]      = result.timestamp || []
    const closes: (number | null)[] = result.indicators?.quote?.[0]?.close || []
    const dates: string[] = []
    const valid: number[] = []
    timestamps.forEach((ts, i) => {
      const c = closes[i]
      if (c != null) {
        const d = new Date(ts * 1000)
        const dateStr = interval === '5m'
          ? d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/New_York' })
          : d.toISOString().slice(0, 10)
        dates.push(dateStr)
        valid.push(c)
      }
    })
    if (dates.length === 0) return null
    return { dates, closes: valid }
  } catch { return null }
}

// ── Unified fetch: FMP first, Yahoo fallback ──────────────────────────────────
async function fetchHistory(symbol: string, rangeKey: string): Promise<HistResult | null> {
  const cfg = RANGE_MAP[rangeKey] ?? RANGE_MAP['ytd']
  const fmpInterval = cfg.fmpInterval === '1d' ? '1d' : '5min'
  const yInterval   = cfg.fmpInterval === '5min' ? '5m' : '1d'

  const fmp = await fetchFmp(symbol, fmpInterval, cfg.daysBack, rangeKey)
  if (fmp && fmp.dates.length > 0) return fmp

  return fetchYahoo(symbol, yInterval, cfg.yRange)
}

export async function GET(req: NextRequest) {
  const symbolsParam = req.nextUrl.searchParams.get('symbols') || ''
  const sharesParam  = req.nextUrl.searchParams.get('shares')  || ''
  const rangeParam   = req.nextUrl.searchParams.get('range')   || 'ytd'

  const isIntraday = rangeParam === '1d'

  // startDate: for MAX range, normalize everything from this date (portfolio inception)
  const startDate = req.nextUrl.searchParams.get('startDate') || null

  // jan1shares: shares held at the START of the period (for accurate YTD/1Y/etc. baseline)
  const jan1SharesParam = req.nextUrl.searchParams.get('jan1shares') || ''

  const portfolioSymbols = symbolsParam.split(',').filter(Boolean)
  const sharesMap: Record<string, number> = {}
  sharesParam.split(',').forEach(s => {
    const [sym, sh] = s.split(':')
    if (sym && sh) sharesMap[sym] = parseFloat(sh)
  })
  const jan1SharesMap: Record<string, number> = {}
  jan1SharesParam.split(',').forEach(s => {
    const [sym, sh] = s.split(':')
    if (sym && sh) jan1SharesMap[sym] = parseFloat(sh)
  })

  // Fetch indices + portfolio stocks in parallel
  const [spyHist, qqqHist, diaHist, ...stockHists] = await Promise.all([
    fetchHistory('SPY', rangeParam),
    fetchHistory('QQQ', rangeParam),
    fetchHistory('DIA', rangeParam),
    ...portfolioSymbols.map(s => fetchHistory(s, rangeParam)),
  ])

  if (!spyHist) return NextResponse.json([])

  interface StockMap { sym: string; base: number; sharesForCalc: number; map: Record<string, number> }
  const stockMaps: StockMap[] = []
  if (!isIntraday) {
    portfolioSymbols.forEach((sym, i) => {
      const hist = stockHists[i]
      const sharesForCalc = jan1SharesMap[sym] ?? sharesMap[sym]
      if (!hist || !sharesForCalc) return
      const map: Record<string, number> = {}
      hist.dates.forEach((d, j) => { map[d] = hist.closes[j] })
      const base = startDate ? priceAtDate(hist, startDate) : hist.closes[0]
      stockMaps.push({ sym, base, sharesForCalc, map })
    })
  }

  function priceAtDate(hist: HistResult, targetDate: string): number {
    const targetMs = new Date(targetDate).getTime()
    let bestIdx = 0, bestDiff = Infinity
    hist.dates.forEach((d, i) => {
      const diff = Math.abs(new Date(d).getTime() - targetMs)
      if (diff < bestDiff && hist.closes[i] != null) { bestDiff = diff; bestIdx = i }
    })
    return hist.closes[bestIdx] ?? hist.closes[0]
  }

  function normalizeMap(hist: HistResult, baseOverride?: number): Record<string, number> {
    const base = baseOverride ?? hist.closes[0]
    const m: Record<string, number> = {}
    hist.dates.forEach((d, i) => { m[d] = ((hist.closes[i] - base) / base) * 100 })
    return m
  }

  const spyBase = startDate ? priceAtDate(spyHist, startDate) : undefined
  const spyMap  = normalizeMap(spyHist, spyBase)
  const qqqMap  = qqqHist ? normalizeMap(qqqHist, startDate ? priceAtDate(qqqHist, startDate) : undefined) : {}
  const diaMap  = diaHist ? normalizeMap(diaHist, startDate ? priceAtDate(diaHist, startDate) : undefined) : {}

  const lastKnown: Record<string, number> = {}

  const result = spyHist.dates.map(date => {
    let numerator   = 0
    let denominator = 0
    let hasPortfolio = false
    if (!isIntraday) {
      for (const { sym, base, sharesForCalc, map } of stockMaps) {
        if (map[date] != null) lastKnown[sym] = map[date]
        const price = lastKnown[sym]
        if (price != null) {
          numerator   += sharesForCalc * price
          denominator += sharesForCalc * base
          hasPortfolio = true
        }
      }
    }
    const portfolioPct = (hasPortfolio && denominator > 0)
      ? parseFloat((((numerator / denominator) - 1) * 100).toFixed(2))
      : null

    return {
      date,
      portfolio: portfolioSymbols.length > 0 && !isIntraday ? portfolioPct : null,
      spy: spyMap[date]  != null ? parseFloat(spyMap[date].toFixed(2))  : null,
      qqq: qqqMap[date]  != null ? parseFloat(qqqMap[date].toFixed(2))  : null,
      dia: diaMap[date]  != null ? parseFloat(diaMap[date].toFixed(2))  : null,
    }
  })

  return NextResponse.json(result)
}
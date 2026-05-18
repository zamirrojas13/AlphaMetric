import { NextRequest, NextResponse } from 'next/server'

const FMP_KEY = process.env.FMP_API_KEY || ''
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'

type Point = { t: number; c: number }

// ── Date helpers (computed per-request, not at module load) ───────────────────
function daysAgo(n: number)   { return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10) }
function monthsAgo(n: number) { const d = new Date(); d.setMonth(d.getMonth() - n);         return d.toISOString().slice(0, 10) }
function yearsAgo(n: number)  { const d = new Date(); d.setFullYear(d.getFullYear() - n);    return d.toISOString().slice(0, 10) }
function startOfYear()        { return new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10) }

function fromDate(range: string): string {
  switch (range) {
    case '1d':  return daysAgo(2)
    case '5d':  return daysAgo(7)
    case '1mo': return monthsAgo(1)
    case '3mo': return monthsAgo(3)
    case '6mo': return monthsAgo(6)
    case 'ytd': return startOfYear()
    case '1y':  return yearsAgo(1)
    case '3y':  return yearsAgo(3)
    case '5y':  return yearsAgo(5)
    case '10y': return yearsAgo(10)
    default:    return '1900-01-01'
  }
}

const FMP_INTRADAY: Record<string, string> = { '1d': '5min', '5d': '15min' }

// ── FMP intraday (1d / 5d) ────────────────────────────────────────────────────
async function fetchFmpIntraday(sym: string, interval: string, from: string): Promise<Point[]> {
  try {
    const to  = new Date().toISOString().slice(0, 10)
    const url = `https://financialmodelingprep.com/stable/historical-chart/${interval}?symbol=${sym}&from=${from}&to=${to}&apikey=${FMP_KEY}`
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) return []
    const data = await res.json()
    if (!Array.isArray(data)) return []
    return data
      .map((p: Record<string, unknown>) => ({ t: new Date(String(p.date)).getTime(), c: Number(p.close) }))
      .filter((p): p is Point => isFinite(p.t) && isFinite(p.c) && p.c > 0)
      .sort((a, b) => a.t - b.t)
  } catch { return [] }
}

// ── FMP daily EOD ─────────────────────────────────────────────────────────────
async function fetchFmpDaily(sym: string, from: string): Promise<Point[]> {
  try {
    const url = `https://financialmodelingprep.com/stable/historical-price-eod/full?symbol=${sym}&from=${from}&apikey=${FMP_KEY}`
    const res = await fetch(url, { next: { revalidate: 3600 } })
    if (!res.ok) return []
    const data = await res.json()
    const rows: Record<string, unknown>[] = Array.isArray(data) ? data : (data?.historical ?? [])
    return rows
      .map((p) => ({ t: new Date(String(p.date)).getTime(), c: Number(p.adjClose ?? p.close) }))
      .filter((p): p is Point => isFinite(p.t) && isFinite(p.c) && p.c > 0)
      .sort((a, b) => a.t - b.t)
  } catch { return [] }
}

// ── Yahoo Finance fallback ────────────────────────────────────────────────────
const YF_INTERVAL: Record<string, string> = {
  '1d': '5m', '5d': '15m', '1mo': '1d', '3mo': '1d', '6mo': '1d',
  'ytd': '1d', '1y': '1d', '3y': '1wk', '5y': '1wk', '10y': '1mo', 'max': '1mo',
}

async function fetchYahoo(sym: string, range: string): Promise<{ points: Point[]; prev: number | null }> {
  try {
    const interval = YF_INTERVAL[range] ?? '1d'
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=${interval}&range=${range}`
    const res = await fetch(url, { headers: { 'User-Agent': UA }, cache: 'no-store' })
    if (!res.ok) return { points: [], prev: null }
    const json   = await res.json()
    const result = json?.chart?.result?.[0]
    if (!result) return { points: [], prev: null }
    const timestamps: number[]      = result.timestamp ?? []
    const closes: (number | null)[] = result.indicators?.quote?.[0]?.close ?? []
    const meta                      = result.meta ?? {}
    const points = timestamps
      .map((t, i) => ({ t: t * 1000, c: closes[i] }))
      .filter((p): p is Point => p.c != null && isFinite(p.c) && p.c > 0)
    const prev = meta.regularMarketPreviousClose ?? meta.previousClose ?? null
    return { points, prev }
  } catch { return { points: [], prev: null } }
}

// ── Handler ───────────────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const sym   = (searchParams.get('symbol') ?? '').toUpperCase()
  const range = searchParams.get('range') ?? '1y'
  if (!sym) return NextResponse.json({ points: [] }, { status: 400 })

  if (FMP_KEY) {
    const isIntraday = range === '1d' || range === '5d'

    if (isIntraday) {
      const interval = FMP_INTRADAY[range]
      const points   = await fetchFmpIntraday(sym, interval, fromDate(range))
      if (points.length > 0) {
        // Get previous day close for daily % change baseline
        let prev: number | null = null
        if (range === '1d') {
          const eod = await fetchFmpDaily(sym, daysAgo(5))
          const today = new Date().toISOString().slice(0, 10)
          prev = eod.filter(p => new Date(p.t).toISOString().slice(0, 10) < today).at(-1)?.c ?? null
        }
        return NextResponse.json({ points, prev })
      }
    } else {
      const points = await fetchFmpDaily(sym, fromDate(range))
      if (points.length > 0) {
        const prev = range === 'max' ? null : points[0]?.c ?? null
        return NextResponse.json({ points, prev: null }) // base = first point in range
      }
    }
  }

  // ── Yahoo fallback ──────────────────────────────────────────────────────────
  const { points, prev } = await fetchYahoo(sym, range)
  return NextResponse.json({ points, prev: prev ?? null })
}
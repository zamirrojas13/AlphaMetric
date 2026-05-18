import { NextRequest, NextResponse } from 'next/server'

const FMP_KEY = process.env.FMP_API_KEY || ''

// Returns the last-trading-day closing price for each calendar year
export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get('symbol')
  if (!symbol) return NextResponse.json([])

  // ── FMP historical EOD prices ─────────────────────────────────────────────
  if (FMP_KEY) {
    try {
      const res = await fetch(
        `https://financialmodelingprep.com/stable/historical-price-eod/full?symbol=${encodeURIComponent(symbol)}&apikey=${FMP_KEY}`,
        { cache: 'no-store' }
      )
      if (res.ok) {
        const data = await res.json()
        // FMP returns newest-first; first occurrence per year = last trading day of that year
        const raw: { date: string; close: number }[] = Array.isArray(data) ? data : (data.historical ?? [])
        const byYear: Record<string, number> = {}
        raw.forEach(p => {
          const yr = p.date?.substring(0, 4)
          if (yr && p.close != null && !byYear[yr]) byYear[yr] = p.close
        })
        const result = Object.entries(byYear)
          .map(([year, price]) => ({ year, price }))
          .sort((a, b) => a.year.localeCompare(b.year))
        if (result.length > 0) return NextResponse.json(result)
      }
    } catch { /* fall through to Yahoo */ }
  }

  // ── Yahoo Finance fallback ────────────────────────────────────────────────
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1mo&range=15y`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store' }
    )
    if (res.ok) {
      const data  = await res.json()
      const result = data?.chart?.result?.[0]
      const timestamps: number[]              = result?.timestamp ?? []
      const closes: (number | null)[]         = result?.indicators?.quote?.[0]?.close ?? []

      const byYear: Record<string, number> = {}
      timestamps.forEach((ts, i) => {
        const date = new Date(ts * 1000)
        const yr   = String(date.getFullYear())
        const close = closes[i]
        if (close != null) byYear[yr] = close   // last month in each year wins
      })

      const out = Object.entries(byYear)
        .map(([year, price]) => ({ year, price }))
        .sort((a, b) => a.year.localeCompare(b.year))
      return NextResponse.json(out)
    }
  } catch { /* give up */ }

  return NextResponse.json([])
}
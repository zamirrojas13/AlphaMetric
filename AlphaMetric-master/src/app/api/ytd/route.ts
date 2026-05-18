import { NextRequest, NextResponse } from 'next/server'

const FMP_KEY  = process.env.FMP_API_KEY || ''
const FMP_BASE = 'https://financialmodelingprep.com/stable'

export async function GET(req: NextRequest) {
  const symbols = req.nextUrl.searchParams.get('symbols')
  if (!symbols) return NextResponse.json([])

  const range     = req.nextUrl.searchParams.get('range')     || '1y'
  const startDate = req.nextUrl.searchParams.get('startDate') || null

  const symList = symbols.split(',').map(s => s.trim()).filter(Boolean)

  // ── Fetch price closest to a target date via FMP historical EOD ──────────────
  async function fmpPriceAt(sym: string, from: string, to: string): Promise<number | null> {
    if (!FMP_KEY) return null
    try {
      const url = `${FMP_BASE}/historical-price-eod/light?symbol=${sym}&from=${from}&to=${to}&apikey=${FMP_KEY}`
      const res  = await fetch(url, { cache: 'no-store' })
      if (!res.ok) return null
      const data = await res.json()
      if (!Array.isArray(data) || data.length === 0) return null
      if (JSON.stringify(data[0]).includes('subscription')) return null
      // FMP returns newest-first — take the last entry (closest to `from` date)
      const sorted = [...data].sort((a, b) => String(a.date).localeCompare(String(b.date)))
      const targetMs = new Date(from).getTime()
      let best: number | null = null, bestDiff = Infinity
      for (const row of sorted) {
        if (!row.date || row.close == null) continue
        const diff = Math.abs(new Date(String(row.date)).getTime() - targetMs)
        if (diff < bestDiff) { bestDiff = diff; best = row.close }
      }
      return best
    } catch { return null }
  }

  // ── Fetch via Yahoo Finance chart API ────────────────────────────────────────
  async function yahooPriceAt(sym: string, targetMs: number, p1: number, p2: number): Promise<number | null> {
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${sym}?interval=1d&period1=${p1}&period2=${p2}`
      const res  = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store' })
      if (!res.ok) return null
      const data   = await res.json()
      const r      = data?.chart?.result?.[0]
      const closes: (number | null)[] = r?.indicators?.quote?.[0]?.close ?? []
      const timestamps: number[]      = r?.timestamp ?? []
      if (!timestamps.length) return null
      let best = -1, bestDiff = Infinity
      timestamps.forEach((ts, i) => {
        if (closes[i] == null) return
        const diff = Math.abs(ts * 1000 - targetMs)
        if (diff < bestDiff) { bestDiff = diff; best = i }
      })
      return best >= 0 ? closes[best] : null
    } catch { return null }
  }

  async function fetchSym(sym: string): Promise<{ symbol: string; startPrice: number | null }> {
    if (startDate) {
      const targetMs = new Date(startDate).getTime()
      // Try FMP first (reliable, no rate-limiting issues)
      const from = new Date(targetMs - 4 * 86400000).toISOString().slice(0, 10)
      const to   = new Date(targetMs + 7 * 86400000).toISOString().slice(0, 10)
      const fmp  = await fmpPriceAt(sym, from, to)
      if (fmp != null) return { symbol: sym, startPrice: fmp }
      // Fall back to Yahoo Finance
      const p1   = Math.floor((targetMs - 5  * 86400000) / 1000)
      const p2   = Math.floor((targetMs + 25 * 86400000) / 1000)
      const yp   = await yahooPriceAt(sym, targetMs, p1, p2)
      return { symbol: sym, startPrice: yp }
    }

    // Default: range-based fetch (for 1Y return)
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${sym}?interval=1d&range=${range}`
      const res  = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store' })
      if (!res.ok) return { symbol: sym, startPrice: null }
      const data   = await res.json()
      const r      = data?.chart?.result?.[0]
      const closes: (number | null)[] = r?.indicators?.quote?.[0]?.close ?? []
      const startPrice = closes.find(v => v != null) ?? null
      return { symbol: sym, startPrice }
    } catch { return { symbol: sym, startPrice: null } }
  }

  // Sequential fetch — one at a time, no rate-limiting
  const results: { symbol: string; startPrice: number | null }[] = []
  for (const sym of symList) {
    results.push(await fetchSym(sym))
  }

  return NextResponse.json(results)
}
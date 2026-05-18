import { NextRequest, NextResponse } from 'next/server'

const FMP_KEY = process.env.FMP_API_KEY || ''

// Index symbols FMP doesn't support — route directly to Yahoo
const INDEX_SYMS = new Set(['^GSPC', '^IXIC', '^DJI', '^TNX', '^VIX', '^RUT'])

// ── FMP single-symbol quote ───────────────────────────────────────────────────
async function fetchFmpQuote(sym: string): Promise<{ symbol: string; price: number; change: number; changePercentage: number } | null> {
  if (!FMP_KEY || INDEX_SYMS.has(sym)) return null
  try {
    const res = await fetch(
      `https://financialmodelingprep.com/stable/quote?symbol=${encodeURIComponent(sym)}&apikey=${FMP_KEY}`,
      { cache: 'no-store' }
    )
    if (!res.ok) return null
    const json = await res.json()
    const q = Array.isArray(json) ? json[0] : null
    if (!q || q.price == null) return null
    return {
      symbol:           q.symbol ?? sym,
      price:            q.price,
      change:           q.change           ?? 0,
      changePercentage: q.changePercentage ?? 0,
    }
  } catch { return null }
}

// ── Yahoo Finance fallback ────────────────────────────────────────────────────
async function fetchYahooQuote(sym: string): Promise<{ symbol: string; price: number; change: number; changePercentage: number } | null> {
  const encoded = encodeURIComponent(sym)

  // v8 chart with range=2d — gives us today + yesterday so we can compute exact daily change
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encoded}?interval=1d&range=2d`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store' }
    )
    if (res.ok) {
      const data   = await res.json()
      const result = data?.chart?.result?.[0]
      const meta   = result?.meta
      const closes: (number | null)[] = result?.indicators?.quote?.[0]?.close ?? []

      if (meta) {
        const price = meta.regularMarketPrice ?? meta.price

        // Best prev-close: use explicit field first, then second-to-last close in series
        const prevFromMeta = meta.regularMarketPreviousClose ?? meta.previousClose
        const prevFromData = closes.length >= 2
          ? closes.slice(0, -1).filter((v): v is number => v != null).at(-1) ?? null
          : null
        const prevClose = prevFromMeta ?? prevFromData

        if (price != null && prevClose != null) {
          const change = price - prevClose
          const pct    = prevClose !== 0 ? (change / prevClose) * 100 : 0
          return { symbol: sym, price, change, changePercentage: pct }
        }
        if (price != null) return { symbol: sym, price, change: 0, changePercentage: 0 }
      }
    }
  } catch { /* fall through */ }

  // v7 quote fallback
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encoded}`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store' }
    )
    if (res.ok) {
      const data = await res.json()
      const q    = data?.quoteResponse?.result?.[0]
      if (q?.regularMarketPrice != null) {
        const price     = q.regularMarketPrice
        const prevClose = q.regularMarketPreviousClose
        const change    = q.regularMarketChange ?? (prevClose != null ? price - prevClose : 0)
        const pct       = q.regularMarketChangePercent ?? (prevClose != null && prevClose !== 0 ? (change / prevClose) * 100 : 0)
        return { symbol: sym, price, change, changePercentage: pct }
      }
    }
  } catch { /* give up */ }

  return null
}

// ── Per-symbol: FMP first, Yahoo fallback ─────────────────────────────────────
async function fetchQuote(sym: string) {
  const fmp = await fetchFmpQuote(sym)
  if (fmp) return fmp
  return fetchYahooQuote(sym)
}

export async function GET(req: NextRequest) {
  const symbols = req.nextUrl.searchParams.get('symbols')
  if (!symbols) return NextResponse.json([])
  const symList = symbols.split(',').map(s => s.trim()).filter(Boolean)
  const results = await Promise.all(symList.map(fetchQuote))
  return NextResponse.json(results.filter(Boolean))
}
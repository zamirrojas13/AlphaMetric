import { NextRequest, NextResponse } from 'next/server'

const FMP_KEY = process.env.FMP_API_KEY || ''

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim()
  if (!q || q.length < 1) return NextResponse.json([])

  // FMP search
  if (FMP_KEY) {
    try {
      const res = await fetch(
        `https://financialmodelingprep.com/stable/search?query=${encodeURIComponent(q)}&limit=10&apikey=${FMP_KEY}`,
        { cache: 'no-store' }
      )
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data) && data.length > 0) {
          return NextResponse.json(
            data
              .filter((r: { symbol?: string; name?: string; exchangeShortName?: string }) =>
                r.symbol && r.name && r.exchangeShortName !== 'PNK'
              )
              .slice(0, 8)
              .map((r: { symbol: string; name: string }) => ({ symbol: r.symbol, name: r.name }))
          )
        }
      }
    } catch { /* fall through */ }
  }

  // Yahoo Finance fallback
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=8&newsCount=0`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store' }
    )
    if (res.ok) {
      const data = await res.json()
      const quotes: { symbol: string; shortname?: string; longname?: string; typeDisp?: string }[] =
        data?.quotes ?? []
      return NextResponse.json(
        quotes
          .filter(r => r.symbol && (r.shortname || r.longname))
          .slice(0, 8)
          .map(r => ({ symbol: r.symbol, name: r.shortname || r.longname || r.symbol }))
      )
    }
  } catch { /* give up */ }

  return NextResponse.json([])
}

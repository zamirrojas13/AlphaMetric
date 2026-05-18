import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get('q')
  if (!query) return NextResponse.json([])

  const fmpKey = process.env.FMP_API_KEY

  // Primary: FMP symbol search
  try {
    const res  = await fetch(`https://financialmodelingprep.com/stable/search-symbol?query=${encodeURIComponent(query)}&limit=8&apikey=${fmpKey}`)
    const data = await res.json()
    if (Array.isArray(data) && data.length > 0) {
      return NextResponse.json(data.slice(0, 8).map((r: { symbol: string; name?: string; companyName?: string }) => ({
        symbol: r.symbol,
        name:   r.name ?? r.companyName ?? '',
      })))
    }
  } catch { /* fall through */ }

  // Fallback: FMP name search
  try {
    const res  = await fetch(`https://financialmodelingprep.com/stable/search-name?query=${encodeURIComponent(query)}&limit=8&apikey=${fmpKey}`)
    const data = await res.json()
    if (Array.isArray(data) && data.length > 0) {
      return NextResponse.json(data.slice(0, 8).map((r: { symbol: string; name?: string; companyName?: string }) => ({
        symbol: r.symbol,
        name:   r.name ?? r.companyName ?? '',
      })))
    }
  } catch { /* fall through */ }

  return NextResponse.json([])
}

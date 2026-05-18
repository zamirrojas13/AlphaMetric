import { NextResponse } from 'next/server'

// SPDR sector ETFs mapped to GICS sector names
const SECTOR_ETFS: Array<{ symbol: string; sector: string }> = [
  { symbol: 'XLK',  sector: 'Technology' },
  { symbol: 'XLF',  sector: 'Financials' },
  { symbol: 'XLV',  sector: 'Health Care' },
  { symbol: 'XLC',  sector: 'Communication Services' },
  { symbol: 'XLY',  sector: 'Consumer Discretionary' },
  { symbol: 'XLP',  sector: 'Consumer Staples' },
  { symbol: 'XLE',  sector: 'Energy' },
  { symbol: 'XLU',  sector: 'Utilities' },
  { symbol: 'XLRE', sector: 'Real Estate' },
  { symbol: 'XLB',  sector: 'Materials' },
  { symbol: 'XLI',  sector: 'Industrials' },
]

async function getEtfChange(symbol: string): Promise<number | null> {
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=1d`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, next: { revalidate: 300 } }
    )
    const data = await res.json()
    const meta = data?.chart?.result?.[0]?.meta
    if (!meta) return null
    const price     = meta.regularMarketPrice ?? meta.price
    const prevClose = meta.previousClose ?? meta.chartPreviousClose ?? meta.regularMarketPreviousClose
    if (!price || !prevClose) return null
    return ((price - prevClose) / prevClose) * 100
  } catch {
    return null
  }
}

export async function GET() {
  const results = await Promise.all(
    SECTOR_ETFS.map(async ({ symbol, sector }) => {
      const change = await getEtfChange(symbol)
      return { sector, changesPercentage: change != null ? String(change.toFixed(4)) : '0', symbol }
    })
  )
  return NextResponse.json(results.filter(r => r.changesPercentage !== '0' || true))
}
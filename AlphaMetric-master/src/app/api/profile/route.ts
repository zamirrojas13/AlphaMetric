import { NextRequest, NextResponse } from 'next/server'

const cache: Record<string, { data: unknown; ts: number }> = {}
const TTL = 24 * 60 * 60 * 1000

const BASE = 'https://financialmodelingprep.com/stable'

export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get('symbol')
  if (!symbol) return NextResponse.json({ error: 'symbol required' }, { status: 400 })

  const sym = symbol.toUpperCase()

  if (cache[sym] && Date.now() - cache[sym].ts < TTL) {
    return NextResponse.json(cache[sym].data)
  }

  const key = process.env.FMP_API_KEY

  try {
    const [profileRes, ratiosRes, quoteRes, keyMetricsRes, estimatesRes] = await Promise.all([
      fetch(`${BASE}/profile?symbol=${sym}&apikey=${key}`),
      fetch(`${BASE}/ratios?symbol=${sym}&period=annual&limit=1&apikey=${key}`),
      fetch(`${BASE}/quote?symbol=${sym}&apikey=${key}`),
      fetch(`${BASE}/key-metrics?symbol=${sym}&period=annual&limit=1&apikey=${key}`),
      fetch(`${BASE}/analyst-estimates?symbol=${sym}&period=annual&limit=10&apikey=${key}`),
    ])

    const [profileData, ratiosData, quoteData, keyMetricsData, estimatesData] = await Promise.all([
      profileRes.json(),
      ratiosRes.json(),
      quoteRes.json(),
      keyMetricsRes.json(),
      estimatesRes.json(),
    ])

    const p  = Array.isArray(profileData)    && profileData.length    > 0 ? profileData[0]    : null
    const r  = Array.isArray(ratiosData)     && ratiosData.length     > 0 ? ratiosData[0]     : null
    const q  = Array.isArray(quoteData)      && quoteData.length      > 0 ? quoteData[0]      : null
    const km = Array.isArray(keyMetricsData) && keyMetricsData.length > 0 ? keyMetricsData[0] : null

    if (!p) return NextResponse.json({ error: 'No data found' }, { status: 404 })

    const n = (v: unknown): number | null =>
      typeof v === 'number' && isFinite(v) && v !== 0 ? v : null

    // --- Forward PE & PEG from analyst estimates ---
    // Find next fiscal year (closest future date) and most recent past fiscal year
    const today = new Date().toISOString().slice(0, 10)
    let forwardEpsAvg: number | null = null
    let trailingEpsAvg: number | null = null

    if (Array.isArray(estimatesData) && estimatesData.length > 0) {
      // Sort ascending by date
      const sorted = [...estimatesData].sort((a, b) => a.date.localeCompare(b.date))
      // Most recent past estimate = highest date <= today
      const past = sorted.filter((e: { date: string }) => e.date <= today)
      if (past.length > 0) trailingEpsAvg = past[past.length - 1].epsAvg ?? null
      // Next future estimate = lowest date > today
      const future = sorted.filter((e: { date: string }) => e.date > today)
      if (future.length > 0) forwardEpsAvg = future[0].epsAvg ?? null
    }

    const currentPrice = n(q?.price)
    const forwardPE = (currentPrice && forwardEpsAvg && forwardEpsAvg > 0)
      ? currentPrice / forwardEpsAvg
      : null

    let pegRatio: number | null = null
    if (forwardPE && trailingEpsAvg && forwardEpsAvg && trailingEpsAvg > 0) {
      const epsGrowthPct = ((forwardEpsAvg / trailingEpsAvg) - 1) * 100
      if (epsGrowthPct > 0) pegRatio = forwardPE / epsGrowthPct
    }

    const result = {
      symbol,
      name:        p.companyName  || sym,
      description: p.description  || null,
      sector:      p.sector       || null,
      industry:    p.industry     || null,
      country:     p.country      || null,
      currency:    p.currency     || 'USD',
      exchange:    p.exchangeShortName || p.exchange || null,
      marketCap:   n(q?.marketCap) ?? n(p.mktCap),
      beta:        n(q?.beta)      ?? n(p.beta),
      // Valuation
      peRatio:      n(q?.pe) ?? n(r?.priceToEarningsRatio),
      forwardPE:    n(forwardPE),
      pegRatio:     n(pegRatio),
      priceToSales: n(r?.priceToSalesRatio),
      pbRatio:      n(r?.priceToBookRatio),
      pFCF:         n(r?.priceToFreeCashFlowRatio),
      pOCF:         n(r?.priceToOperatingCashFlowRatio),
      // Margins (decimals: 0.33 = 33%)
      netMargin:    n(r?.netProfitMargin),
      grossMargin:  n(r?.grossProfitMargin),
      opMargin:     n(r?.operatingProfitMargin),
      // Returns
      roe:          n(km?.returnOnEquity),
      roa:          n(km?.returnOnAssets),
      currentRatio: n(r?.currentRatio),
      // Other
      eps:              n(q?.eps) ?? n(p.eps) ?? n(trailingEpsAvg),
      dividendYield:    n(r?.dividendYield),
      dividendPerShare: n(p.lastDiv),
      exDividendDate:   null,
      dividendDate:     null,
      week52High:       n(q?.yearHigh),
      week52Low:        n(q?.yearLow),
      sharesOutstanding: n(q?.sharesOutstanding) ?? n(km?.shares),
    }

    cache[sym] = { data: result, ts: Date.now() }
    return NextResponse.json(result)
  } catch (e) {
    console.error('profile error', sym, e)
    return NextResponse.json({ error: 'Failed to fetch' }, { status: 500 })
  }
}
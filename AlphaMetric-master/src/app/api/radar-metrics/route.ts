/**
 * GET /api/radar-metrics?symbols=NVDA,META,GOOGL
 *
 * Computes the 8 objective Radar metrics from real FMP data for each symbol.
 * Falls back gracefully if no API key is configured or a request fails.
 */

import { NextRequest, NextResponse } from 'next/server'

const FMP_KEY  = process.env.FMP_API_KEY || ''
const FMP_BASE = 'https://financialmodelingprep.com/stable'

// How long server caches each FMP response (seconds)
const CACHE_TTL = 3600

async function fmp<T>(path: string, params: Record<string, string> = {}): Promise<T | null> {
  if (!FMP_KEY) return null
  try {
    const url = new URL(`${FMP_BASE}${path}`)
    url.searchParams.set('apikey', FMP_KEY)
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
    const res = await fetch(url.toString(), { next: { revalidate: CACHE_TTL } })
    if (!res.ok) return null
    const json = await res.json()
    // FMP returns "{ '0': ... }" or subscription error string on free-tier blocks
    if (!Array.isArray(json) && typeof json === 'object' && json !== null) {
      const str = JSON.stringify(json)
      if (str.includes('subscription') || str.includes('Premium') || str.includes('exclusive')) return null
    }
    return json as T
  } catch {
    return null
  }
}

// FMP type shapes (only fields we need)
interface IncomeQ { revenue: number; grossProfitRatio: number; operatingIncomeRatio: number; epsdiluted: number }
interface BalanceA { totalDebt: number; totalStockholdersEquity: number }
interface CashflowA { freeCashFlow: number }
interface EarningsSurprise { date: string; actualEarningResult: number; estimatedEarning: number }
interface PriceTarget { publishedDate: string; priceTarget: number }
interface AnalystEstimate { date: string; epsAvg: number; numAnalystsEps: number }

export interface MetricsResult {
  symbol: string
  metrics: {
    revGrowth:   boolean
    epsBeat:     boolean
    grossMargin: boolean
    fcfPositive: boolean
    revAccel:    boolean
    opExpansion: boolean
    analystUp:   boolean
    lowDebt:     boolean
  }
  metricsMet: number
  source: 'live' | 'no_key' | 'error'
  detail?: string  // optional debug info shown in dev
}

async function computeForSymbol(sym: string): Promise<MetricsResult> {
  if (!FMP_KEY) {
    return { symbol: sym, metrics: fallbackMetrics(), metricsMet: 0, source: 'no_key' }
  }

  try {
    // Fetch all needed data in parallel — 5 requests per symbol
    const [income, balance, cashflow, surprises, targets] = await Promise.all([
      fmp<IncomeQ[]>('/income-statement', { symbol: sym, period: 'quarter', limit: '8' }),
      fmp<BalanceA[]>('/balance-sheet-statement', { symbol: sym, period: 'annual', limit: '1' }),
      fmp<CashflowA[]>('/cash-flow-statement', { symbol: sym, period: 'annual', limit: '1' }),
      fmp<EarningsSurprise[]>('/earnings-surprises', { symbol: sym, limit: '2' }),
      fmp<PriceTarget[]>('/price-target', { symbol: sym }),
    ])

    const i0 = income?.[0]  // most recent quarter
    const i1 = income?.[1]  // prior quarter
    const i4 = income?.[4]  // same quarter last year
    const i5 = income?.[5]  // two quarters prior (for acceleration comparison)
    const bs = balance?.[0]
    const cf = cashflow?.[0]

    // ── 1. Revenue Growth >15% YoY ─────────────────────────────────────────
    const revGrowth: boolean = (() => {
      if (!i0 || !i4 || !i4.revenue) return false
      return (i0.revenue - i4.revenue) / Math.abs(i4.revenue) > 0.15
    })()

    // ── 2. EPS Beat ────────────────────────────────────────────────────────
    // Primary: FMP earnings-surprises (actual vs consensus estimate)
    // Fallback: YoY EPS growth (positive = proxy for beat)
    const epsBeat: boolean = (() => {
      if (surprises && surprises.length > 0) {
        const latest = surprises[0]
        // Some tickers return 0 estimates on free tier — guard against that
        if (latest.estimatedEarning !== 0) {
          return latest.actualEarningResult >= latest.estimatedEarning
        }
      }
      // Fallback: positive YoY EPS growth
      if (i0 && i4 && i4.epsdiluted > 0) {
        return i0.epsdiluted > i4.epsdiluted
      }
      return false
    })()

    // ── 3. Gross Margin >40% ───────────────────────────────────────────────
    const grossMargin: boolean = (() => {
      if (!i0) return false
      return (i0.grossProfitRatio ?? 0) > 0.40
    })()

    // ── 4. Free Cash Flow Positive ─────────────────────────────────────────
    const fcfPositive: boolean = (() => {
      if (!cf) return false
      return (cf.freeCashFlow ?? 0) > 0
    })()

    // ── 5. Revenue Acceleration ────────────────────────────────────────────
    // Growth rate of most recent quarter (vs same qtr last year) vs prior quarter growth
    const revAccel: boolean = (() => {
      if (!i0 || !i1 || !i4 || !i5) return false
      if (!i4.revenue || !i5.revenue) return false
      const g0 = (i0.revenue - i4.revenue) / Math.abs(i4.revenue)
      const g1 = (i1.revenue - i5.revenue) / Math.abs(i5.revenue)
      return g0 > g1
    })()

    // ── 6. Operating Margin Expansion YoY ─────────────────────────────────
    const opExpansion: boolean = (() => {
      if (!i0 || !i4) return false
      const cur  = i0.operatingIncomeRatio ?? 0
      const prev = i4.operatingIncomeRatio ?? 0
      return cur > prev
    })()

    // ── 7. Analyst Activity (recent price targets posted in last 45 days) ──
    const analystUp: boolean = (() => {
      if (!targets || targets.length === 0) return false
      const cutoff = Date.now() - 45 * 24 * 3600 * 1000
      return targets.some(t => new Date(t.publishedDate).getTime() > cutoff)
    })()

    // ── 8. Low Debt (D/E < 1.0) ───────────────────────────────────────────
    const lowDebt: boolean = (() => {
      if (!bs) return false
      const debt   = bs.totalDebt ?? 0
      const equity = bs.totalStockholdersEquity ?? 0
      if (equity <= 0) return false
      return (debt / equity) < 1.0
    })()

    const metrics = { revGrowth, epsBeat, grossMargin, fcfPositive, revAccel, opExpansion, analystUp, lowDebt }
    const metricsMet = Object.values(metrics).filter(Boolean).length

    return { symbol: sym, metrics, metricsMet, source: 'live' }

  } catch (err) {
    return {
      symbol: sym,
      metrics: fallbackMetrics(),
      metricsMet: 0,
      source: 'error',
      detail: String(err),
    }
  }
}

function fallbackMetrics() {
  return { revGrowth: false, epsBeat: false, grossMargin: false, fcfPositive: false, revAccel: false, opExpansion: false, analystUp: false, lowDebt: false }
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('symbols') ?? ''
  const symbols = raw.split(',').map(s => s.trim().toUpperCase()).filter(Boolean).slice(0, 15)

  if (symbols.length === 0) {
    return NextResponse.json({ error: 'No symbols provided' }, { status: 400 })
  }

  if (!FMP_KEY) {
    return NextResponse.json({
      results: [],
      source: 'no_key',
      message: 'Add FMP_API_KEY to .env.local to enable live Radar metrics.',
    })
  }

  // Process all symbols in parallel
  const results = await Promise.all(symbols.map(computeForSymbol))

  return NextResponse.json({
    results,
    source: 'live',
    fetchedAt: new Date().toISOString(),
  })
}

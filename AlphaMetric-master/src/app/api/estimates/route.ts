import { NextRequest, NextResponse } from 'next/server'

const FMP_KEY = process.env.FMP_API_KEY || ''

export interface PriceTarget {
  targetHigh:   number | null
  targetLow:    number | null
  targetMean:   number | null
  targetMedian: number | null
  analysts:     number | null
  lastUpdated:  string | null
}

export interface Recommendation {
  period:     string
  strongBuy:  number
  buy:        number
  hold:       number
  sell:       number
  strongSell: number
}

export interface EpsEstimate {
  period:        string
  periodType:    'quarter' | 'annual'
  consensus:     number | null
  low:           number | null
  high:          number | null
  analysts:      number | null
  yearAgoEps:    number | null
}

export interface RevenueEstimate {
  period:        string
  periodType:    'quarter' | 'annual'
  consensus:     number | null
  low:           number | null
  high:          number | null
  analysts:      number | null
  yearAgoRev:    number | null
}

export interface EarningsSurprise {
  period:      string
  date:        string
  estimate:    number | null
  actual:      number | null
  surprise:    number | null
  surprisePct: number | null
}

export interface EstimatesResponse {
  priceTarget:       PriceTarget
  recommendations:   Recommendation[]
  epsEstimates:      EpsEstimate[]
  revenueEstimates:  RevenueEstimate[]
  earningsSurprises: EarningsSurprise[]
  nextEarningsDate:  string | null
}

const n = (v: unknown): number | null => {
  const x = typeof v === 'number' ? v : parseFloat(String(v ?? ''))
  return isFinite(x) ? x : null
}

// ── FMP price target ──────────────────────────────────────────────────────────
async function fmpPriceTarget(sym: string): Promise<PriceTarget> {
  const empty: PriceTarget = { targetHigh: null, targetLow: null, targetMean: null, targetMedian: null, analysts: null, lastUpdated: null }
  if (!FMP_KEY) return empty
  try {
    const res = await fetch(`https://financialmodelingprep.com/stable/price-target-summary?symbol=${sym}&apikey=${FMP_KEY}`, { cache: 'no-store' })
    if (!res.ok) return empty
    const data = await res.json()
    const d = Array.isArray(data) ? data[0] : data
    if (!d) return empty
    return {
      targetHigh:   n(d.targetHigh)          ?? n(d.lastQuarterAvgPriceTarget),
      targetLow:    n(d.targetLow)           ?? null,
      targetMean:   n(d.targetMean)          ?? n(d.lastQuarterAvgPriceTarget),
      targetMedian: n(d.targetMedian)        ?? null,
      analysts:     n(d.numberOfAnalysts)    ?? n(d.numberOfAnalystsLastQuarter),
      lastUpdated:  String(d.lastUpdated ?? d.publishedDate ?? ''),
    }
  } catch { return empty }
}

// ── FMP analyst recommendations ───────────────────────────────────────────────
async function fmpRecommendations(sym: string): Promise<Recommendation[]> {
  if (!FMP_KEY) return []
  try {
    const res = await fetch(`https://financialmodelingprep.com/stable/analyst-recommendation?symbol=${sym}&apikey=${FMP_KEY}`, { cache: 'no-store' })
    if (!res.ok) return []
    const data = await res.json()
    if (!Array.isArray(data)) return []
    return data.slice(0, 6).map((d: Record<string, unknown>) => ({
      period:     String(d.date ?? '').slice(0, 7),
      strongBuy:  Number(d.analystRatingsStrongBuy  ?? 0),
      buy:        Number(d.analystRatingsbuy        ?? d.analystRatingsBuy ?? 0),
      hold:       Number(d.analystRatingsHold       ?? 0),
      sell:       Number(d.analystRatingsSell       ?? 0),
      strongSell: Number(d.analystRatingsStrongSell ?? 0),
    }))
  } catch { return [] }
}

// ── FMP analyst estimates (EPS + Revenue) ─────────────────────────────────────
async function fmpAnalystEstimates(sym: string): Promise<{ eps: EpsEstimate[]; rev: RevenueEstimate[] }> {
  if (!FMP_KEY) return { eps: [], rev: [] }
  try {
    const res = await fetch(`https://financialmodelingprep.com/stable/analyst-estimates?symbol=${sym}&apikey=${FMP_KEY}`, { cache: 'no-store' })
    if (!res.ok) return { eps: [], rev: [] }
    const data = await res.json()
    if (!Array.isArray(data)) return { eps: [], rev: [] }
    const today = new Date().toISOString().slice(0, 10)
    const future = data.filter((d: Record<string, unknown>) => String(d.date ?? '') >= today).slice(0, 8)
    const eps: EpsEstimate[] = future.map((d: Record<string, unknown>) => ({
      period:     String(d.date ?? '').slice(0, 7),
      periodType: 'quarter' as const,
      consensus:  n(d.estimatedEpsAvg),
      low:        n(d.estimatedEpsLow),
      high:       n(d.estimatedEpsHigh),
      analysts:   n(d.numberAnalystsEstimatedEps),
      yearAgoEps: null,
    }))
    const rev: RevenueEstimate[] = future.map((d: Record<string, unknown>) => ({
      period:     String(d.date ?? '').slice(0, 7),
      periodType: 'quarter' as const,
      consensus:  n(d.estimatedRevenueAvg),
      low:        n(d.estimatedRevenueLow),
      high:       n(d.estimatedRevenueHigh),
      analysts:   n(d.numberAnalystEstimatedRevenue),
      yearAgoRev: null,
    }))
    return { eps, rev }
  } catch { return { eps: [], rev: [] } }
}

// ── FMP earnings surprises (beat/miss history) ────────────────────────────────
async function fmpEarningsSurprises(sym: string): Promise<EarningsSurprise[]> {
  if (!FMP_KEY) return []
  try {
    const res = await fetch(`https://financialmodelingprep.com/stable/earnings-history?symbol=${sym}&apikey=${FMP_KEY}`, { cache: 'no-store' })
    if (!res.ok) return []
    const data = await res.json()
    if (!Array.isArray(data)) return []
    return data.slice(0, 8).map((d: Record<string, unknown>) => {
      const est = n(d.epsEstimated)
      const act = n(d.eps)
      const sur = est != null && act != null ? act - est : null
      const pct = sur != null && est != null && est !== 0 ? (sur / Math.abs(est)) * 100 : null
      return {
        period:      String(d.fiscalDateEnding ?? d.date ?? ''),
        date:        String(d.date ?? ''),
        estimate:    est,
        actual:      act,
        surprise:    sur,
        surprisePct: pct,
      }
    })
  } catch { return [] }
}

// ── FMP next earnings date ─────────────────────────────────────────────────────
async function fmpNextEarnings(sym: string): Promise<string | null> {
  if (!FMP_KEY) return null
  try {
    const from = new Date().toISOString().slice(0, 10)
    const to   = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10)
    const res  = await fetch(`https://financialmodelingprep.com/stable/earnings-calendar?symbol=${sym}&from=${from}&to=${to}&apikey=${FMP_KEY}`, { cache: 'no-store' })
    if (!res.ok) return null
    const data = await res.json()
    if (!Array.isArray(data) || !data.length) return null
    const sorted = data.filter((e: Record<string, unknown>) => String(e.date ?? '') >= from)
      .sort((a: Record<string, unknown>, b: Record<string, unknown>) => String(a.date).localeCompare(String(b.date)))
    return sorted[0] ? String(sorted[0].date) : null
  } catch { return null }
}

// ── Handler ───────────────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const sym = req.nextUrl.searchParams.get('symbol')?.toUpperCase()
  if (!sym) return NextResponse.json({ error: 'symbol required' }, { status: 400 })

  const [fmpTarget, fmpRecs, fmpEstimates, fmpSurprises, fmpNext] = await Promise.all([
    fmpPriceTarget(sym),
    fmpRecommendations(sym),
    fmpAnalystEstimates(sym),
    fmpEarningsSurprises(sym),
    fmpNextEarnings(sym),
  ])

  return NextResponse.json({
    priceTarget:       fmpTarget,
    recommendations:   fmpRecs,
    epsEstimates:      fmpEstimates.eps,
    revenueEstimates:  fmpEstimates.rev,
    earningsSurprises: fmpSurprises,
    nextEarningsDate:  fmpNext,
  } satisfies EstimatesResponse)
}

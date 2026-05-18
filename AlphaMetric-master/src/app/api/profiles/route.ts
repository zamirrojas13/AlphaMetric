import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const FMP_KEY = process.env.FMP_API_KEY || ''

const CACHE_FILE = path.join(process.cwd(), '.profiles-cache.json')
const TTL = 24 * 60 * 60 * 1000

function loadCache(): Record<string, { data: unknown; ts: number }> {
  try { if (fs.existsSync(CACHE_FILE)) return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')) } catch {}
  return {}
}
function saveCache(c: Record<string, { data: unknown; ts: number }>) {
  try { fs.writeFileSync(CACHE_FILE, JSON.stringify(c)) } catch {}
}

const cache = loadCache()

const n = (v: unknown): number | null => {
  if (v == null) return null
  const x = typeof v === 'number' ? v : parseFloat(String(v))
  return isFinite(x) && x !== 0 ? x : null
}

// ── FMP primary ───────────────────────────────────────────────────────────────
async function fetchFmp(sym: string): Promise<unknown> {
  if (!FMP_KEY) return null
  try {
    const [profileRes, metricsRes, ratiosRes] = await Promise.all([
      fetch(`https://financialmodelingprep.com/stable/profile?symbol=${sym}&apikey=${FMP_KEY}`, { next: { revalidate: 86400 } }),
      fetch(`https://financialmodelingprep.com/stable/key-metrics-ttm?symbol=${sym}&apikey=${FMP_KEY}`, { next: { revalidate: 3600 } }),
      fetch(`https://financialmodelingprep.com/stable/ratios-ttm?symbol=${sym}&apikey=${FMP_KEY}`, { next: { revalidate: 3600 } }),
    ])

    const profileData  = profileRes.ok  ? await profileRes.json()  : null
    const metricsData  = metricsRes.ok  ? await metricsRes.json()  : null
    const ratiosData   = ratiosRes.ok   ? await ratiosRes.json()   : null

    const p = Array.isArray(profileData)  ? profileData[0]  : profileData
    const m = Array.isArray(metricsData)  ? metricsData[0]  : metricsData
    const r = Array.isArray(ratiosData)   ? ratiosData[0]   : ratiosData

    if (!p?.companyName) return null

    const str = JSON.stringify(p)
    if (str.includes('subscription') || str.includes('Premium')) return null

    const mktCap   = n(p.marketCap) ?? n(p.mktCap)
    const lastDiv  = n(p.lastDividend) ?? n(p.lastAnnualDividend) ?? n(p.lastDiv)
    const price    = n(p.price) ?? n(p.stockPrice) ?? 1
    const peRatio  = n(m?.peRatioTTM) ?? n(m?.priceEarningsRatioTTM) ?? n(r?.peRatioTTM) ?? n(r?.priceEarningsRatioTTM)
    const epsVal   = n(m?.epsTTM) ?? n(m?.netIncomePerShareTTM) ?? n(p.eps) ?? n(p.earningsPerShare)
    const divYieldPct = m?.dividendYieldPercentageTTM ?? m?.dividendYieldTTM
    const divYield = divYieldPct != null && divYieldPct !== 0
      ? n(divYieldPct > 1 ? divYieldPct / 100 : divYieldPct)
      : n(r?.dividendYieldTTM) ?? (lastDiv && price ? n(lastDiv / price) : null)

    return {
      symbol:      sym,
      name:        p.companyName ?? sym,
      description: p.description ?? null,
      sector:      p.sector      ?? null,
      industry:    p.industry    ?? null,
      country:     p.country     ?? null,
      currency:    p.currency    ?? 'USD',
      exchange:    p.exchangeShortName ?? p.exchange ?? null,
      marketCap:   mktCap,
      beta:        n(p.beta),
      peRatio,
      forwardPE:    n(m?.forwardPE)        ?? null,
      pegRatio:     n(m?.pegRatioTTM)      ?? n(m?.priceToEarningsGrowthRatioTTM) ?? null,
      priceToSales: n(m?.priceToSalesRatioTTM) ?? n(r?.priceToSalesRatioTTM),
      pbRatio:      n(m?.pbRatioTTM) ?? n(m?.priceToBookRatioTTM) ?? n(r?.priceToBookRatioTTM),
      pFCF:         n(m?.pfcfRatioTTM)     ?? n(m?.priceToFreeCashFlowsRatioTTM) ?? null,
      pOCF:         n(m?.pocfratioTTM)     ?? n(m?.priceToOperatingCashFlowsRatioTTM) ?? null,
      netMargin:    n(r?.netProfitMarginTTM),
      grossMargin:  n(r?.grossProfitMarginTTM),
      opMargin:     n(r?.operatingProfitMarginTTM),
      roe:          n(r?.returnOnEquityTTM),
      roa:          n(r?.returnOnAssetsTTM),
      currentRatio: n(r?.currentRatioTTM),
      eps:              epsVal,
      dividendYield:    divYield,
      dividendPerShare: lastDiv,
      exDividendDate:   p.exDividendDate ?? null,
      dividendDate:     p.dividendDate   ?? null,
      week52High:       n(p['52WeekHigh']) ?? n(p.range?.split('-')?.[1]),
      week52Low:        n(p['52WeekLow'])  ?? n(p.range?.split('-')?.[0]),
      sharesOutstanding: n(p.sharesOutstanding),
    }
  } catch { return null }
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('symbols')
  if (!raw) return NextResponse.json({})
  const allSyms = raw.split(',').map(s => s.trim().toUpperCase()).filter(Boolean)
  if (!allSyms.length) return NextResponse.json({})

  const result: Record<string, unknown> = {}
  const toFetch: string[] = []

  for (const sym of allSyms) {
    if (cache[sym] && Date.now() - cache[sym].ts < TTL) result[sym] = cache[sym].data
    else toFetch.push(sym)
  }

  for (const sym of toFetch) {
    const data = await fetchFmp(sym)
    if (data != null) cache[sym] = { data, ts: Date.now() }
    result[sym] = data
    saveCache(cache)
  }

  return NextResponse.json(result)
}

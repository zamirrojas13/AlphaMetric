/**
 * GET /api/radar-metrics?symbols=NVDA,META,GOOGL
 *
 * Computes 8 objective Radar metrics from real market data.
 * Uses Yahoo Finance by default (no API key required).
 * If FMP_API_KEY is set, upgrades to FMP for higher accuracy.
 */

import { NextRequest, NextResponse } from 'next/server'
import { yfFetch, yfn } from '@/lib/yahoo'

const FMP_KEY  = process.env.FMP_API_KEY || ''
const FMP_BASE = 'https://financialmodelingprep.com/stable'

// ── FMP helpers (used only when FMP_API_KEY is set) ───────────────────────────
async function fmp<T>(path: string, params: Record<string, string> = {}): Promise<T | null> {
  if (!FMP_KEY) return null
  try {
    const url = new URL(`${FMP_BASE}${path}`)
    url.searchParams.set('apikey', FMP_KEY)
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
    const res = await fetch(url.toString(), { next: { revalidate: 3600 } })
    if (!res.ok) return null
    const json = await res.json()
    if (typeof json === 'object' && !Array.isArray(json)) {
      const s = JSON.stringify(json)
      if (s.includes('subscription') || s.includes('Premium')) return null
    }
    return json as T
  } catch { return null }
}

// ── Shared result type ────────────────────────────────────────────────────────
export interface MetricsResult {
  symbol: string
  metrics: {
    revGrowth:   boolean   // Revenue growth >15% YoY
    epsBeat:     boolean   // EPS beat consensus estimate last quarter
    grossMargin: boolean   // Gross margin >40%
    fcfPositive: boolean   // Free cash flow positive
    revAccel:    boolean   // Revenue growth accelerating QoQ
    opExpansion: boolean   // Operating margin expanding YoY
    analystUp:   boolean   // Analyst upgrades / active coverage last 45 days
    lowDebt:     boolean   // Debt/Equity ratio below 1.0
  }
  metricsMet: number
  source: 'live_fmp' | 'live_yahoo' | 'error'
}

// ── Yahoo Finance implementation (no key needed) ──────────────────────────────
async function computeViaYahoo(sym: string): Promise<MetricsResult> {
  const empty = emptyMetrics(sym, 'error')

  try {
    // Single batched request for all modules we need
    const modules = [
      'financialData',                     // revenueGrowth, grossMargins, freeCashflow, operatingMargins
      'incomeStatementHistoryQuarterly',   // quarterly revenue + operating income for acceleration/expansion
      'balanceSheetHistory',               // annual debt/equity
      'earningsHistory',                   // actual vs estimated EPS per quarter
      'upgradeDowngradeHistory',           // analyst upgrade/downgrade actions
    ].join(',')

    const data = await yfFetch(sym, modules)
    if (!data) return empty

    // ── financialData snapshot ───────────────────────────────────────────────
    const fd = (data.financialData ?? {}) as Record<string, unknown>

    // 1. Revenue Growth >15% YoY
    const revenueGrowth = yfn(fd.revenueGrowth)
    const revGrowth = revenueGrowth !== null ? revenueGrowth > 0.15 : false

    // 3. Gross Margin >40%
    const grossMargins = yfn(fd.grossMargins)
    const grossMargin = grossMargins !== null ? grossMargins > 0.40 : false

    // 4. FCF Positive
    const fcf = yfn(fd.freeCashflow)
    const fcfPositive = fcf !== null ? fcf > 0 : false

    // ── Quarterly income for acceleration + margin expansion ─────────────────
    type IQRow = Record<string, unknown>
    const iqModule = data.incomeStatementHistoryQuarterly as Record<string, unknown> | undefined
    const iqRows: IQRow[] = (iqModule?.incomeStatementHistory as IQRow[]) ?? []
    // Sorted newest-first (Yahoo returns newest first)
    const i0 = iqRows[0], i1 = iqRows[1], i4 = iqRows[4] ?? null, i5 = iqRows[5] ?? null

    // 5. Revenue Acceleration — current qtr YoY growth vs prior qtr YoY growth
    // Yahoo Finance quarterly rows: each field is { raw: number, fmt: string }
    // yfn() handles these objects directly — no manual unwrapping needed
    let revAccel = false
    if (i0 && i1 && i4 && i5) {
      const r0 = yfn(i0.totalRevenue)
      const r1 = yfn(i1.totalRevenue)
      const r4 = yfn(i4.totalRevenue)
      const r5 = yfn(i5.totalRevenue)
      if (r0 && r1 && r4 && r5 && r4 > 0 && r5 > 0) {
        const g0 = (r0 - r4) / r4   // most recent qtr YoY growth
        const g1 = (r1 - r5) / r5   // prior qtr YoY growth
        revAccel = g0 > g1
      }
    }

    // 6. Operating Margin Expansion YoY
    // Compare operating margin of most recent quarter vs same quarter one year ago
    let opExpansion = false
    if (i0 && i4) {
      const op0 = yfn(i0.operatingIncome); const rev0 = yfn(i0.totalRevenue)
      const op4 = yfn(i4.operatingIncome); const rev4 = yfn(i4.totalRevenue)
      if (op0 != null && rev0 && rev0 > 0 && op4 != null && rev4 && rev4 > 0) {
        opExpansion = (op0 / rev0) > (op4 / rev4)
      }
    }
    // Fallback when only 4 quarters available: positive operating margin counts
    if (!opExpansion && !i4) {
      const opMgn = yfn(fd.operatingMargins)
      opExpansion = opMgn !== null && opMgn > 0.12
    }

    // ── EPS Beat ─────────────────────────────────────────────────────────────
    type EHRow = { epsActual?: { raw?: number }; epsEstimate?: { raw?: number }; quarter?: { raw?: number } }
    const ehModule = data.earningsHistory as Record<string, unknown> | undefined
    const ehRows: EHRow[] = (ehModule?.history as EHRow[]) ?? []
    let epsBeat = false
    if (ehRows.length > 0) {
      const latest = ehRows[0]
      const actual   = latest.epsActual?.raw   ?? null
      const estimate = latest.epsEstimate?.raw ?? null
      if (actual !== null && estimate !== null && estimate !== 0) {
        epsBeat = actual >= estimate
      } else if (actual !== null && estimate === null) {
        // No estimate available — use YoY EPS growth as proxy
        const prior = ehRows[4]?.epsActual?.raw ?? null
        if (prior !== null && prior > 0) epsBeat = actual > prior
      }
    }

    // ── Balance Sheet — D/E < 1.0 ────────────────────────────────────────────
    type BSRow = Record<string, { raw?: number }>
    const bsModule = data.balanceSheetHistory as Record<string, unknown> | undefined
    const bsRows: BSRow[] = (bsModule?.balanceSheetStatements as BSRow[]) ?? []
    let lowDebt = false
    if (bsRows.length > 0) {
      const bs = bsRows[0]
      const shortDebt = yfn(bs.shortLongTermDebt) ?? 0
      const longDebt  = yfn(bs.longTermDebt) ?? 0
      const totalDebt = shortDebt + longDebt
      const equity    = yfn(bs.totalStockholderEquity) ?? 0
      if (equity > 0) lowDebt = (totalDebt / equity) < 1.0
    }
    // Fallback: if balance sheet unavailable, use financialData debtToEquity
    if (!bsRows.length) {
      const de = yfn(fd.debtToEquity)
      if (de !== null) lowDebt = de < 100  // YF expresses D/E as percentage (100 = 1.0x)
    }

    // ── Analyst Upgrades — any upgrade action in last 45 days ─────────────────
    type UDRow = { epochGradeDate?: number; action?: string }
    const udModule = data.upgradeDowngradeHistory as Record<string, unknown> | undefined
    const udRows: UDRow[] = (udModule?.history as UDRow[]) ?? []
    const cutoff = Date.now() - 45 * 24 * 3600 * 1000
    const analystUp = udRows.some(r =>
      r.epochGradeDate && r.epochGradeDate * 1000 > cutoff &&
      (r.action === 'up' || r.action === 'init' || r.action === 'main')
    )

    const metrics = { revGrowth, epsBeat, grossMargin, fcfPositive, revAccel, opExpansion, analystUp, lowDebt }
    return {
      symbol: sym,
      metrics,
      metricsMet: Object.values(metrics).filter(Boolean).length,
      source: 'live_yahoo',
    }
  } catch {
    return empty
  }
}

// ── FMP implementation (if API key is set — more accurate) ────────────────────
async function computeViaFmp(sym: string): Promise<MetricsResult | null> {
  try {
    interface IncomeQ { revenue: number; grossProfitRatio: number; operatingIncomeRatio: number; epsdiluted: number }
    interface BalanceA { totalDebt: number; totalStockholdersEquity: number }
    interface CashA    { freeCashFlow: number }
    interface Surprise { actualEarningResult: number; estimatedEarning: number }
    interface Target   { publishedDate: string }

    const [income, balance, cashflow, surprises, targets] = await Promise.all([
      fmp<IncomeQ[]>('/income-statement', { symbol: sym, period: 'quarter', limit: '8' }),
      fmp<BalanceA[]>('/balance-sheet-statement', { symbol: sym, period: 'annual', limit: '1' }),
      fmp<CashA[]>('/cash-flow-statement', { symbol: sym, period: 'annual', limit: '1' }),
      fmp<Surprise[]>('/earnings-surprises', { symbol: sym, limit: '2' }),
      fmp<Target[]>('/price-target', { symbol: sym }),
    ])

    if (!income?.length) return null  // FMP blocked or no data — fall back to Yahoo

    const i0 = income[0], i1 = income[1], i4 = income[4], i5 = income[5]
    const bs = balance?.[0], cf = cashflow?.[0]

    const revGrowth   = i0 && i4 && i4.revenue ? (i0.revenue - i4.revenue) / Math.abs(i4.revenue) > 0.15 : false
    const grossMargin = i0 ? (i0.grossProfitRatio ?? 0) > 0.40 : false
    const fcfPositive = cf ? (cf.freeCashFlow ?? 0) > 0 : false
    const revAccel    = i0 && i1 && i4 && i5 && i4.revenue && i5.revenue
      ? ((i0.revenue - i4.revenue) / Math.abs(i4.revenue)) > ((i1.revenue - i5.revenue) / Math.abs(i5.revenue))
      : false
    const opExpansion = i0 && i4 ? (i0.operatingIncomeRatio ?? 0) > (i4.operatingIncomeRatio ?? 0) : false
    const lowDebt     = bs && bs.totalStockholdersEquity > 0 ? bs.totalDebt / bs.totalStockholdersEquity < 1.0 : false
    const epsBeat     = (() => {
      if (surprises?.length) {
        const s = surprises[0]
        if (s.estimatedEarning !== 0) return s.actualEarningResult >= s.estimatedEarning
      }
      return i0 && i4 && i4.epsdiluted > 0 ? i0.epsdiluted > i4.epsdiluted : false
    })()
    const analystUp = (() => {
      if (!targets?.length) return false
      const cutoff = Date.now() - 45 * 24 * 3600 * 1000
      return targets.some(t => new Date(t.publishedDate).getTime() > cutoff)
    })()

    const metrics = { revGrowth, epsBeat, grossMargin, fcfPositive, revAccel, opExpansion, analystUp, lowDebt }
    return { symbol: sym, metrics, metricsMet: Object.values(metrics).filter(Boolean).length, source: 'live_fmp' }
  } catch {
    return null
  }
}

function emptyMetrics(sym: string, source: MetricsResult['source']): MetricsResult {
  return {
    symbol: sym, source,
    metrics: { revGrowth: false, epsBeat: false, grossMargin: false, fcfPositive: false, revAccel: false, opExpansion: false, analystUp: false, lowDebt: false },
    metricsMet: 0,
  }
}

async function computeForSymbol(sym: string): Promise<MetricsResult> {
  // Try FMP first if key is available (more reliable quarterly data)
  if (FMP_KEY) {
    const fmpResult = await computeViaFmp(sym)
    if (fmpResult) return fmpResult
  }
  // Always fall back to Yahoo Finance (no key required)
  return computeViaYahoo(sym)
}

// ── Route handler ─────────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('symbols') ?? ''
  const symbols = raw.split(',').map(s => s.trim().toUpperCase()).filter(Boolean).slice(0, 15)
  if (!symbols.length) return NextResponse.json({ error: 'No symbols' }, { status: 400 })

  const results = await Promise.all(symbols.map(computeForSymbol))
  const liveCount = results.filter(r => r.source !== 'error').length

  return NextResponse.json({
    results,
    source: liveCount > 0 ? (FMP_KEY ? 'live_fmp' : 'live_yahoo') : 'error',
    fetchedAt: new Date().toISOString(),
  })
}

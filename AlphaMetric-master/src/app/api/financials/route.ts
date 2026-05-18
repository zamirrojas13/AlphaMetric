import { NextRequest, NextResponse } from 'next/server'

const FMP_KEY  = process.env.FMP_API_KEY || ''
const FMP_BASE = 'https://financialmodelingprep.com/stable'

const TYPE_MAP: Record<string, string> = {
  'income-statement':        'income-statement',
  'balance-sheet-statement': 'balance-sheet-statement',
  'cash-flow-statement':     'cash-flow-statement',
  'ratios':                  'ratios',
  'historical-price':        'historical-price',
}

// ── Tier 1: FMP ───────────────────────────────────────────────────────────────
async function fetchFmp(endpoint: string, sym: string, period: string, limit: string): Promise<Record<string,unknown>[] | null> {
  try {
    let url: string
    if (endpoint === 'ratios') {
      // FMP ratios endpoint — quarterly or annual historical ratios
      url = `${FMP_BASE}/ratios?symbol=${sym}&period=${period}&limit=${limit}&apikey=${FMP_KEY}`
    } else if (period === 'ttm') {
      const ep = endpoint === 'balance-sheet-statement' ? endpoint : endpoint + '-ttm'
      url = `${FMP_BASE}/${ep}?symbol=${sym}&apikey=${FMP_KEY}`
    } else {
      url = `${FMP_BASE}/${endpoint}?symbol=${sym}&period=${period}&limit=${limit}&apikey=${FMP_KEY}`
    }
    const res  = await fetch(url, { next: { revalidate: 3600 } })
    const json = await res.json()
    if (!Array.isArray(json) || json.length === 0) return null
    const str = JSON.stringify(json[0])
    if (str.includes('subscription') || str.includes('Premium')) return null
    return json as Record<string,unknown>[]
  } catch { return null }
}

// ── Tier 2: Yahoo Finance (unofficial, no key, real SEC data) ─────────────────
type YFValue = { raw?: number } | null | undefined

function yfn(v: YFValue): number | null {
  if (v == null) return null
  const n = typeof v === 'object' ? v?.raw : v
  return typeof n === 'number' && isFinite(n) ? n : null
}

function yfDate(v: { raw?: number; fmt?: string } | null | undefined): string {
  if (!v) return ''
  if (v.fmt) return v.fmt
  if (v.raw) return new Date(v.raw * 1000).toISOString().slice(0, 10)
  return ''
}

type YFRow = Record<string, YFValue & { fmt?: string }>

function mapYfIncome(r: YFRow): Record<string,unknown> {
  const date = yfDate(r.endDate as { raw?: number; fmt?: string })
  const rev  = yfn(r.totalRevenue)
  const cogs = yfn(r.costOfRevenue)
  const gp   = yfn(r.grossProfit) ?? (rev != null && cogs != null ? rev - cogs : null)
  const op   = yfn(r.operatingIncome) ?? yfn(r.ebit)
  const ni   = yfn(r.netIncome) ?? yfn(r.netIncomeApplicableToCommonShares)
  const rd   = yfn(r.researchDevelopment)
  const sga  = yfn(r.sellingGeneralAdministrative)
  const opex = yfn(r.totalOperatingExpenses)
  const intX = yfn(r.interestExpense)
  const tax  = yfn(r.incomeTaxExpense)
  const pbt  = yfn(r.incomeBeforeTax)
  const da   = yfn((r as Record<string, YFValue>).depreciationAndAmortization) ?? yfn((r as Record<string, YFValue>).depreciation)
  const ebitda = op != null && da != null ? op + da : null
  const safe = (n: number | null, d: number | null) => n != null && d ? n / d : null
  return {
    date, calendarYear: date.slice(0, 4),
    revenue: rev, costOfRevenue: cogs, grossProfit: gp,
    grossProfitRatio: safe(gp, rev),
    researchAndDevelopmentExpenses: rd,
    generalAndAdministrativeExpenses: null,
    sellingAndMarketingExpenses: null,
    sellingGeneralAndAdministrativeExpenses: sga,
    operatingExpenses: opex,
    operatingIncome: op, operatingIncomeRatio: safe(op, rev),
    ebitda, ebitdaratio: safe(ebitda, rev),
    interestExpense: intX != null ? -Math.abs(intX) : null,
    incomeBeforeTax: pbt, incomeTaxExpense: tax,
    netIncome: ni, netIncomeRatio: safe(ni, rev),
    eps: null, epsdiluted: null, weightedAverageShsOutDil: null,
  }
}

function mapYfBalance(r: YFRow): Record<string,unknown> {
  const date = yfDate(r.endDate as { raw?: number; fmt?: string })
  const cash = yfn(r.cash) ?? yfn((r as Record<string, YFValue>).cashAndCashEquivalents)
  const sti  = yfn(r.shortTermInvestments)
  const std  = yfn(r.shortLongTermDebt) ?? yfn((r as Record<string, YFValue>).shortTermDebt) ?? 0
  const ltd  = yfn(r.longTermDebt) ?? yfn(r.longTermDebtNoncurrent) ?? 0
  const td   = (std as number) + (ltd as number)
  return {
    date, calendarYear: date.slice(0, 4),
    cashAndCashEquivalents: cash,
    shortTermInvestments: sti,
    netReceivables: yfn(r.netReceivables),
    inventory: yfn(r.inventory),
    totalCurrentAssets: yfn(r.totalCurrentAssets),
    propertyPlantEquipmentNet: yfn(r.propertyPlantEquipment),
    goodwill: yfn(r.goodWill) ?? yfn((r as Record<string, YFValue>).goodwill),
    intangibleAssets: yfn(r.intangibleAssets),
    totalAssets: yfn(r.totalAssets),
    accountPayables: yfn(r.accountsPayable),
    shortTermDebt: std,
    totalCurrentLiabilities: yfn(r.totalCurrentLiabilities),
    longTermDebt: ltd,
    totalDebt: td,
    netDebt: cash != null ? td - (cash as number) : null,
    totalLiabilities: yfn(r.totalLiab) ?? yfn((r as Record<string, YFValue>).totalLiabilities),
    totalStockholdersEquity: yfn(r.totalStockholderEquity),
    retainedEarnings: yfn(r.retainedEarnings),
  }
}

function mapYfCashflow(r: YFRow): Record<string,unknown> {
  const date = yfDate(r.endDate as { raw?: number; fmt?: string })
  const ocf  = yfn(r.totalCashFromOperatingActivities)
  const capx = yfn(r.capitalExpenditures)
  const capxSigned = capx != null ? -Math.abs(capx) : null
  const fcf  = yfn(r.freeCashFlow) ?? (ocf != null && capx != null ? ocf - Math.abs(capx) : null)
  const invActs = yfn(r.totalCashFromInvestingActivities)
  const finActs = yfn(r.totalCashFromFinancingActivities)
  const netBorrow = yfn((r as Record<string, YFValue>).netBorrowings)
  const issuance  = yfn((r as Record<string, YFValue>).issuanceOfStock)
  return {
    date, calendarYear: date.slice(0, 4),
    operatingCashFlow: ocf,
    capitalExpenditure: capxSigned,
    freeCashFlow: fcf,
    netIncome: yfn(r.netIncome),
    depreciationAndAmortization: yfn(r.depreciation) ?? yfn((r as Record<string, YFValue>).depreciationAndAmortization),
    stockBasedCompensation: yfn((r as Record<string, YFValue>).stockBasedCompensation),
    changeInWorkingCapital: yfn(r.changeToOperatingActivities),
    accountsReceivables: yfn((r as Record<string, YFValue>).changeToAccountReceivables),
    inventory: yfn((r as Record<string, YFValue>).changeToInventory),
    otherWorkingCapital: yfn((r as Record<string, YFValue>).otherCashflowsFromOperatingActivities),
    acquisitionsNet: yfn((r as Record<string, YFValue>).acquisitionsNet) ?? yfn((r as Record<string, YFValue>).acquisitionsAndDisposals),
    purchasesOfInvestments: (() => { const v = yfn((r as Record<string, YFValue>).investments); return v != null && v < 0 ? v : null })(),
    salesMaturitiesOfInvestments: (() => { const v = yfn((r as Record<string, YFValue>).investments); return v != null && v > 0 ? v : null })(),
    otherInvestingActivites: yfn((r as Record<string, YFValue>).otherCashflowsFromInvestingActivities),
    netCashUsedForInvestingActivites: invActs,
    dividendsPaid: yfn(r.dividendsPaid),
    commonStockIssued: issuance != null ? Math.abs(issuance) : null,
    commonStockRepurchased: yfn(r.repurchaseOfStock),
    debtRepayment: netBorrow != null && netBorrow < 0 ? netBorrow : null,
    otherFinancingActivites: yfn((r as Record<string, YFValue>).otherCashflowsFromFinancingActivities),
    netCashUsedProvidedByFinancingActivities: finActs,
    effectOfForexChangesOnCash: yfn((r as Record<string, YFValue>).effectOfExchangeRate),
    netChangeInCash: yfn(r.changeInCash),
  }
}

// Yahoo Finance module names per statement type
const YF_MODULES: Record<string, { annual: string; quarterly: string }> = {
  'income-statement':        { annual: 'incomeStatementHistory',  quarterly: 'incomeStatementHistoryQuarterly' },
  'balance-sheet-statement': { annual: 'balanceSheetHistory',      quarterly: 'balanceSheetHistoryQuarterly' },
  'cash-flow-statement':     { annual: 'cashflowStatementHistory', quarterly: 'cashflowStatementHistoryQuarterly' },
}

// Yahoo Finance result key inside each module
const YF_KEY: Record<string, { annual: string; quarterly: string }> = {
  'income-statement':        { annual: 'incomeStatementHistory',    quarterly: 'incomeStatementHistory' },
  'balance-sheet-statement': { annual: 'balanceSheetStatements',    quarterly: 'balanceSheetStatements' },
  'cash-flow-statement':     { annual: 'cashflowStatements',        quarterly: 'cashflowStatements' },
}

const YF_MAP: Record<string, (r: YFRow) => Record<string,unknown>> = {
  'income-statement':        mapYfIncome,
  'balance-sheet-statement': mapYfBalance,
  'cash-flow-statement':     mapYfCashflow,
}

// ── Yahoo Finance crumb authentication ────────────────────────────────────────
// Yahoo Finance requires a session cookie + crumb for API access.
// We fetch both once, cache them for 20 hours, reuse on all subsequent calls.
let _yfCrumb = ''; let _yfCookie = ''; let _yfCrumbExp = 0
const YF_CACHE = new Map<string, { data: Record<string,unknown>; exp: number }>()

async function getYfAuth(): Promise<{ crumb: string; cookie: string } | null> {
  if (_yfCrumb && Date.now() < _yfCrumbExp) return { crumb: _yfCrumb, cookie: _yfCookie }
  try {
    const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
    // Step 1: visit Yahoo Finance to get a session cookie
    const pageRes = await fetch('https://finance.yahoo.com/', {
      headers: { 'User-Agent': UA, 'Accept': 'text/html' }, redirect: 'follow',
    })
    const setCookies = pageRes.headers.getSetCookie?.() ?? pageRes.headers.get('set-cookie')?.split(',') ?? []
    const cookie = (Array.isArray(setCookies) ? setCookies : [setCookies])
      .map((c: string) => c.split(';')[0].trim()).filter(Boolean).join('; ')
    // Step 2: exchange cookie for a crumb
    const crumbRes = await fetch('https://query2.finance.yahoo.com/v1/test/getcrumb', {
      headers: { 'User-Agent': UA, 'Cookie': cookie },
    })
    const crumb = (await crumbRes.text()).trim()
    if (!crumb || crumb.length < 2 || crumb.startsWith('<')) return null
    _yfCrumb = crumb; _yfCookie = cookie; _yfCrumbExp = Date.now() + 20 * 3600_000
    return { crumb, cookie }
  } catch { return null }
}

async function yfFetch(sym: string, modules: string): Promise<Record<string, unknown> | null> {
  const key = `${sym}|${modules}`
  const hit = YF_CACHE.get(key)
  if (hit && Date.now() < hit.exp) return hit.data
  try {
    const auth = await getYfAuth()
    const crumbQ = auth?.crumb ? `&crumb=${encodeURIComponent(auth.crumb)}` : ''
    const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${sym}?modules=${modules}${crumbQ}`
    const headers: Record<string,string> = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept': 'application/json',
      'Referer': 'https://finance.yahoo.com/',
    }
    if (auth?.cookie) headers['Cookie'] = auth.cookie
    const res = await fetch(url, { headers, cache: 'no-store' })
    if (!res.ok) return null
    const json = await res.json()
    const result = json?.quoteSummary?.result?.[0]
    if (!result || typeof result !== 'object') return null
    YF_CACHE.set(key, { data: result as Record<string,unknown>, exp: Date.now() + 3600_000 })
    return result as Record<string, unknown>
  } catch { return null }
}

async function fetchYahoo(
  endpoint: string, sym: string, period: string
): Promise<Record<string,unknown>[] | null> {
  try {
    const mods = YF_MODULES[endpoint]
    if (!mods) return null
    const module = period === 'quarter' ? mods.quarterly : mods.annual

    // Main fetch — income statement / balance sheet / cash flow
    const result = await yfFetch(sym, module)
    if (!result) return null

    const keys    = YF_KEY[endpoint]
    const dataKey = period === 'quarter' ? keys.quarterly : keys.annual
    const moduleData = result[module] as Record<string, unknown> | undefined
    const rows: YFRow[] = (moduleData?.[dataKey] as YFRow[]) ?? []
    if (!rows.length) return null

    // Supplemental EPS fetch (separate request so a failure never blocks main data)
    let sharesOut: number | null = null
    const epsActualByDate: Record<string, number | null> = {}
    if (endpoint === 'income-statement') {
      const extraMod = period === 'quarter' ? 'earningsHistory,defaultKeyStatistics' : 'defaultKeyStatistics'
      const extra = await yfFetch(sym, extraMod)
      if (extra) {
        sharesOut = yfn((extra.defaultKeyStatistics as Record<string,unknown>)?.sharesOutstanding as YFValue)
        if (period === 'quarter') {
          const hist = ((extra.earningsHistory as Record<string,unknown>)?.history as Record<string,unknown>[]) ?? []
          for (const h of hist) {
            const d = yfDate(h.quarter as { raw?: number; fmt?: string })
            if (d) epsActualByDate[d] = yfn(h.epsActual as YFValue)
          }
        }
      }
    }

    const mapFn = YF_MAP[endpoint]
    return rows
      .map(r => {
        const mapped = mapFn(r)
        if (endpoint === 'income-statement') {
          const date     = String(mapped.date ?? '')
          const epsActual = epsActualByDate[date] ?? null
          const ni        = mapped.netIncome as number | null
          const epsCalc   = ni != null && sharesOut ? ni / sharesOut : null
          const eps       = epsActual ?? epsCalc
          mapped.eps      = eps
          mapped.epsDiluted = eps
          mapped.weightedAverageShsOutDil = sharesOut
        }
        return mapped
      })
      .filter(r => r.date)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
  } catch { return null }
}

// ── TTM computation ───────────────────────────────────────────────────────────
const INCOME_SUM_KEYS = [
  'revenue','costOfRevenue','grossProfit','researchAndDevelopmentExpenses',
  'sellingGeneralAndAdministrativeExpenses','operatingExpenses','operatingIncome',
  'ebitda','interestExpense','incomeBeforeTax','incomeTaxExpense','netIncome',
]
const CF_SUM_KEYS = [
  'operatingCashFlow','capitalExpenditure','freeCashFlow','netIncome',
  'depreciationAndAmortization','deferredIncomeTax','stockBasedCompensation',
  'changeInWorkingCapital','accountsReceivables','inventory','accountsPayables',
  'otherWorkingCapital','otherNonCashItems',
  'acquisitionsNet','purchasesOfInvestments','salesMaturitiesOfInvestments',
  'otherInvestingActivites','netCashUsedForInvestingActivites',
  'commonStockIssued','commonStockRepurchased','dividendsPaid','debtRepayment',
  'otherFinancingActivites','netCashUsedProvidedByFinancingActivities',
  'effectOfForexChangesOnCash','netChangeInCash',
  'cashAtEndOfPeriod','cashAtBeginningOfPeriod',
]

function computeTTM(rows: Record<string,unknown>[], type: string): Record<string,unknown> | null {
  if (!rows.length) return null
  const recent = rows.slice(0, 4)
  if (type === 'balance-sheet-statement') return { ...rows[0], date: 'TTM', calendarYear: 'TTM' }
  const sumKeys = type === 'income-statement' ? INCOME_SUM_KEYS : CF_SUM_KEYS
  const result: Record<string,unknown> = { date: 'TTM', calendarYear: 'TTM' }
  for (const key of sumKeys) {
    const vals = recent.map(q => q[key] as number | null).filter((v): v is number => v != null)
    result[key] = vals.length ? vals.reduce((a, b) => a + b, 0) : null
  }
  if (type === 'income-statement') {
    const rev = result['revenue'] as number | null
    const ratio = (n: unknown) => rev && typeof n === 'number' ? n / rev : null
    result['grossProfitRatio']     = ratio(result['grossProfit'])
    result['operatingIncomeRatio'] = ratio(result['operatingIncome'])
    result['netIncomeRatio']       = ratio(result['netIncome'])
    result['ebitdaratio']          = ratio(result['ebitda'])
    // TTM EPS = TTM net income / shares (more accurate than summing quarterly EPS)
    const ttmNi   = result['netIncome'] as number | null
    const shares  = rows[0]?.weightedAverageShsOutDil as number | null
    result['eps']       = ttmNi != null && shares ? ttmNi / shares : null
    result['epsDiluted'] = result['eps']
    result['weightedAverageShsOutDil'] = shares
  }
  return result
}

// ── Yahoo Finance fallback for ratios (current snapshot only) ─────────────────
async function fetchYahooRatios(sym: string): Promise<Record<string,unknown>[] | null> {
  try {
    const result = await yfFetch(sym, 'defaultKeyStatistics,financialData,summaryDetail')
    if (!result) return null
    const s = (result.defaultKeyStatistics ?? {}) as Record<string, YFValue>
    const f = (result.financialData       ?? {}) as Record<string, YFValue>
    const d = (result.summaryDetail       ?? {}) as Record<string, YFValue>
    const today = new Date().toISOString().slice(0, 10)
    const row: Record<string,unknown> = {
      date: today, calendarYear: today.slice(0, 4),
      grossProfitMargin:           yfn(f.grossMargins     as YFValue),
      operatingProfitMargin:       yfn(f.operatingMargins as YFValue),
      netProfitMargin:             yfn(f.profitMargins    as YFValue),
      returnOnEquity:              yfn(f.returnOnEquity   as YFValue),
      returnOnAssets:              yfn(f.returnOnAssets   as YFValue),
      priceEarningsRatio:          yfn(s.trailingPE       as YFValue),
      forwardPE:                   yfn(s.forwardPE        as YFValue),
      priceEarningsToGrowthRatio:  yfn(s.pegRatio         as YFValue),
      priceToBookRatio:            yfn(s.priceToBook      as YFValue),
      enterpriseValueMultiple:     yfn(s.enterpriseToEbitda as YFValue),
      priceToSalesRatio:           yfn(s.priceToSalesTrailing12Months as YFValue),
      dividendYield:               yfn(d.dividendYield    as YFValue),
      currentRatio:                yfn(f.currentRatio     as YFValue),
      quickRatio:                  yfn(f.quickRatio       as YFValue),
    }
    // Only return if we got at least some data
    const hasData = Object.values(row).some((v, i) => i > 1 && v != null)
    return hasData ? [row] : null
  } catch { return null }
}

// ── Historical prices — FMP EOD primary, Yahoo supplement for older history ───
async function fetchHistoricalPrices(sym: string): Promise<{ ts: number[]; cl: (number|null)[]; currentPrice: number | null }> {
  async function tryYahoo(range: string): Promise<{ ts: number[]; cl: (number|null)[] } | null> {
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${sym}?interval=1d&range=${range}`
      const res  = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store' })
      if (!res.ok) return null
      const data = await res.json()
      const r    = data?.chart?.result?.[0]
      const ts: number[]         = r?.timestamp ?? []
      const cl: (number|null)[]  = r?.indicators?.quote?.[0]?.close ?? []
      return ts.length ? { ts, cl } : null
    } catch { return null }
  }

  let fmpTs: number[] = [], fmpCl: (number|null)[] = []
  let fmpOldest = Date.now()

  if (FMP_KEY) {
    try {
      const url = `${FMP_BASE}/historical-price-eod/full?symbol=${sym}&from=1970-01-01&apikey=${FMP_KEY}`
      const res = await fetch(url, { next: { revalidate: 900 } })
      if (res.ok) {
        const data = await res.json()
        const rows: Record<string, unknown>[] = Array.isArray(data) ? data : (data?.historical ?? [])
        if (rows.length > 0) {
          const sorted = rows
            .filter(r => r.date && r.close != null)
            .sort((a, b) => String(a.date).localeCompare(String(b.date)))
          fmpTs = sorted.map(r => Math.floor(new Date(String(r.date)).getTime() / 1000))
          fmpCl = sorted.map(r => Number(r.adjClose ?? r.close)) as (number|null)[]
          fmpOldest = fmpTs.length > 0 ? fmpTs[0] * 1000 : Date.now()

        }
      }
    } catch { /* fall through */ }
  }

  // If FMP price history doesn't reach back at least 25 years, supplement with Yahoo
  const cutoff25yr = Date.now() - 25 * 365.25 * 86_400_000
  let mergedTs = fmpTs, mergedCl = fmpCl

  if (fmpOldest > cutoff25yr) {
    const yahoo = (await tryYahoo('max')) ?? (await tryYahoo('10y')) ?? null
    if (yahoo && yahoo.ts.length > 0) {
      // Yahoo provides older history; FMP is more accurate for recent data.
      // Build a merged set: Yahoo entries older than FMP's oldest date + all FMP entries.
      const fmpOldestSec = fmpTs.length > 0 ? fmpTs[0] : Infinity
      const olderTs: number[] = [], olderCl: (number|null)[] = []
      for (let i = 0; i < yahoo.ts.length; i++) {
        if (yahoo.ts[i] < fmpOldestSec) { olderTs.push(yahoo.ts[i]); olderCl.push(yahoo.cl[i]) }
      }
      if (olderTs.length > 0) {
        mergedTs = [...olderTs, ...fmpTs]
        mergedCl = [...olderCl, ...fmpCl]
      }
    }
  }

  // If FMP returned nothing at all, fall back entirely to Yahoo
  if (mergedTs.length === 0) {
    const yahoo = (await tryYahoo('max')) ?? (await tryYahoo('10y')) ?? (await tryYahoo('5y')) ?? (await tryYahoo('2y')) ?? (await tryYahoo('1y')) ?? { ts: [], cl: [] }
    mergedTs = yahoo.ts; mergedCl = yahoo.cl
  }

  let currentPrice: number | null = null
  for (let i = mergedCl.length - 1; i >= 0; i--) { if (mergedCl[i] != null) { currentPrice = mergedCl[i]; break } }
  return { ts: mergedTs, cl: mergedCl, currentPrice }
}

const MAX_PRICE_DIFF_MS = 90 * 86_400_000 // 90 days — no match beyond this returns null

function priceAt(dateStr: string, ts: number[], cl: (number|null)[]): number | null {
  if (!ts.length) return null
  const target = new Date(dateStr).getTime()
  if (isNaN(target)) return null
  let best = -1, bestDiff = Infinity
  ts.forEach((t, i) => {
    if (cl[i] == null) return
    const d = Math.abs(t * 1000 - target)
    if (d < bestDiff) { bestDiff = d; best = i }
  })
  return best >= 0 && bestDiff <= MAX_PRICE_DIFF_MS ? cl[best] : null
}

// ── Quarterly + annual extension ─────────────────────────────────────────────
// FMP plans often cap quarterly history at ~20 years. For quarterly mode we also
// fetch the annual series and append annual rows that predate the oldest quarterly
// row, giving full IPO-to-present coverage (annual granularity for the old data).
async function fetchExtended(
  endpoint: string, sym: string, period: string, limit: string
): Promise<Record<string,unknown>[]> {
  if (period !== 'quarter') {
    const r = await fetchFmp(endpoint, sym, period, limit)
    return r ?? (await fetchYahoo(endpoint, sym, period)) ?? []
  }
  const [qData, aData] = await Promise.all([
    fetchFmp(endpoint, sym, 'quarter', limit),
    fetchFmp(endpoint, sym, 'annual',  limit),
  ])
  const quarterly = qData ?? (await fetchYahoo(endpoint, sym, 'quarter')) ?? []
  const annual    = aData ?? []
  if (!quarterly.length) {
    return annual.length ? annual : (await fetchYahoo(endpoint, sym, 'annual')) ?? []
  }
  const oldestQ = quarterly.reduce((min, r) => {
    const d = String(r.date ?? ''); return (d && d < min) ? d : min
  }, '9999-99-99')
  const older = annual.filter(r => { const d = String(r.date ?? ''); return !!(d && d < oldestQ) })
  return older.length ? [...quarterly, ...older] : quarterly
}

// ── Main handler ──────────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const sym    = req.nextUrl.searchParams.get('symbol') || ''
  const type   = req.nextUrl.searchParams.get('type')   || 'income-statement'
  const period = req.nextUrl.searchParams.get('period') || 'annual'
  const limit  = req.nextUrl.searchParams.get('limit')  || '100'
  if (!sym) return NextResponse.json([])

  const endpoint = TYPE_MAP[type] || 'income-statement'

  // ── Historical price: full daily EOD since IPO ───────────────────────────
  if (endpoint === 'historical-price') {
    const priceData = await fetchHistoricalPrices(sym)
    if (!priceData.ts.length) return NextResponse.json([])

    const rows = priceData.ts
      .map((t, i) => ({ t, price: priceData.cl[i] }))
      .filter(r => r.price != null && r.price > 0)
      .map(r => ({ date: new Date(r.t * 1000).toISOString().slice(0, 10), price: r.price }))
      .sort((a, b) => a.date.localeCompare(b.date))

    return NextResponse.json(rows)
  }

  // ── Ratios: compute from income + balance + historical prices ────────────
  if (endpoint === 'ratios') {
    const maxLimit = '200'

    // PHASE 1 — income + balance; each call also fetches annual to extend quarterly history
    const [incRows, balRows] = await Promise.all([
      fetchExtended('income-statement',        sym, period, maxLimit),
      fetchExtended('balance-sheet-statement', sym, period, maxLimit),
    ])
    if (!incRows?.length || !balRows?.length) return NextResponse.json([])

    // PHASE 2 — price history + cash flow
    const [prices, cfRows] = await Promise.all([
      fetchHistoricalPrices(sym),
      fetchExtended('cash-flow-statement', sym, period, maxLimit),
    ])

    // Index CF by date for dividend yield lookup
    const cfByDate = new Map<string, Record<string,unknown>>()
    for (const r of cfRows ?? []) { if (r.date) cfByDate.set(String(r.date), r) }

    // PHASE 3 — FMP metrics/ratios TTM snapshot + analyst estimates for Forward P/E
    let snap: Record<string, unknown> = {}
    let kmByDate = new Map<string, Record<string, unknown>>()
    if (FMP_KEY) {
      try {
        const [mRes, rRes, estRes, kmRes] = await Promise.all([
          fetch(`${FMP_BASE}/key-metrics-ttm?symbol=${sym}&apikey=${FMP_KEY}`, { next: { revalidate: 3600 } }),
          fetch(`${FMP_BASE}/ratios-ttm?symbol=${sym}&apikey=${FMP_KEY}`, { next: { revalidate: 3600 } }),
          fetch(`${FMP_BASE}/analyst-estimates?symbol=${sym}&period=annual&limit=10&apikey=${FMP_KEY}`, { next: { revalidate: 3600 } }),
          fetch(`${FMP_BASE}/key-metrics?symbol=${sym}&period=${period}&limit=200&apikey=${FMP_KEY}`, { next: { revalidate: 3600 } }),
        ])
        const mData   = mRes.ok   ? await mRes.json()   : null
        const rData   = rRes.ok   ? await rRes.json()   : null
        const estData = estRes.ok ? await estRes.json() : null
        const kmData  = kmRes.ok  ? await kmRes.json()  : null
        const m = Array.isArray(mData) ? mData[0] : mData
        const r = Array.isArray(rData) ? rData[0] : rData

        // Index key-metrics by date for per-period dividend yield
        if (Array.isArray(kmData)) {
          for (const row of kmData) {
            if (row?.date) kmByDate.set(String(row.date), row as Record<string, unknown>)
          }
        }

        // Forward P/E: find the next future annual EPS estimate and divide into current price
        let forwardPE: number | null = null
        if (Array.isArray(estData) && estData.length > 0) {
          const today = new Date().toISOString().slice(0, 10)
          const future = estData
            .filter((e: { date: string }) => e.date > today)
            .sort((a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date))
          const nextEpsAvg = future.length > 0 ? (future[0].epsAvg ?? null) : null
          const curPrice   = prices.currentPrice
          if (curPrice != null && nextEpsAvg != null && nextEpsAvg > 0) {
            forwardPE = parseFloat((curPrice / nextEpsAvg).toFixed(2))
          }
        }

        if (m || r) {
          snap = {
            forwardPE,
            dividendYield:           m?.dividendYieldPercentageTTM != null ? m.dividendYieldPercentageTTM / 100 : (r?.dividendYieldTTM ?? null),
            priceEarningsRatio:      r?.priceToEarningsRatioTTM ?? null,
            priceToBookRatio:        r?.priceToBookRatioTTM ?? null,
            priceToSalesRatio:       r?.priceToSalesRatioTTM ?? null,
            enterpriseValueMultiple: m?.evToEBITDATTM ?? null,
          }
        } else if (forwardPE != null) {
          snap = { forwardPE }
        }
      } catch { /* fall through */ }
    }
    if (!snap.forwardPE && !snap.priceEarningsRatio) {
      // Yahoo fallback only if FMP gave us nothing useful
      const yahooSnap = (await fetchYahooRatios(sym))?.[0] ?? {}
      if (Object.keys(snap).length === 0) snap = yahooSnap
      else {
        // Merge — fill missing fields from Yahoo
        for (const [k, v] of Object.entries(yahooSnap)) {
          if (snap[k] == null) snap[k] = v
        }
      }
    }

    // Index balance by date with fuzzy quarter fallback
    const balByDate = new Map<string, Record<string,unknown>>()
    for (const r of balRows) {
      if (!r.date) continue
      const d = String(r.date)
      balByDate.set(d, r)
      const dt = new Date(d)
      if (!isNaN(dt.getTime())) {
        const qKey = `${dt.getFullYear()}-Q${Math.ceil((dt.getMonth() + 1) / 3)}`
        if (!balByDate.has(qKey)) balByDate.set(qKey, r)
      }
    }
    function getBal(dateStr: string): Record<string,unknown> {
      if (balByDate.has(dateStr)) return balByDate.get(dateStr)!
      const dt = new Date(dateStr)
      if (!isNaN(dt.getTime())) {
        const qKey = `${dt.getFullYear()}-Q${Math.ceil((dt.getMonth() + 1) / 3)}`
        if (balByDate.has(qKey)) return balByDate.get(qKey)!
      }
      return {}
    }

    const n = (v: unknown): number | null => {
      if (v == null) return null
      const x = typeof v === 'number' ? v : parseFloat(String(v))
      return isFinite(x) ? x : null
    }
    const safe = (a: number|null, b: number|null): number | null =>
      a != null && b != null && b !== 0 ? a / b : null

    const sortedInc = [...incRows]
      .sort((a,b) => String(b.date??'').localeCompare(String(a.date??'')))

    const computed = sortedInc.map((inc, idx) => {
      const dateKey = String(inc.date ?? '')
      const bal = getBal(dateKey)

      // Income values
      const rev    = n(inc.revenue)
      const gp     = n(inc.grossProfit)
      const op     = n(inc.operatingIncome)
      const ni     = n(inc.netIncome)
      const cogs   = n(inc.costOfRevenue)
      const ebitda = n(inc.ebitda)
      const intX   = (() => { const v = n(inc.interestExpense); return v != null ? Math.abs(v) : null })()
      const ebt    = n(inc.incomeBeforeTax)
      const tax    = n(inc.incomeTaxExpense)
      const eps    = n(inc.epsDiluted) ?? n(inc.epsdiluted) ?? n(inc.eps)
      const shares = n(inc.weightedAverageShsOutDil)

      // Annual rows that were appended to extend quarterly history must NOT be re-annualized
      const rowIsAnnual = String(inc.period ?? '') === 'FY'
      // Annualize income-statement flows for quarterly mode (TTM = rolling 4-quarter sum)
      // Exclude any annual rows that were mixed in for historical depth
      const annW = (period === 'quarter' && !rowIsAnnual)
        ? sortedInc.slice(idx, idx + 4).filter(r => String(r.period ?? '') !== 'FY')
        : null
      const sum4 = (vals: (number | null)[]): number | null => {
        const g = vals.filter((v): v is number => v != null)
        if (!g.length) return null
        const s = g.reduce((a, b) => a + b, 0)
        return g.length < 4 ? s * (4 / g.length) : s
      }
      const epsA  = annW ? (sum4(annW.map(r => n(r.epsDiluted) ?? n(r.epsdiluted) ?? n(r.eps))) ?? eps) : eps
      const revA  = annW ? (sum4(annW.map(r => n(r.revenue)))           ?? rev)    : rev
      const niA   = annW ? (sum4(annW.map(r => n(r.netIncome)))         ?? ni)     : ni
      const opA   = annW ? (sum4(annW.map(r => n(r.operatingIncome)))   ?? op)     : op
      const ebitA = annW ? (sum4(annW.map(r => n(r.ebitda)))            ?? ebitda) : ebitda

      // Balance values
      const ca   = n(bal.totalCurrentAssets)
      const cl   = n(bal.totalCurrentLiabilities)
      const inv  = n(bal.inventory)
      const rec  = n(bal.netReceivables)
      const ta   = n(bal.totalAssets)
      const td   = n(bal.totalDebt)
      const eq   = n(bal.totalStockholdersEquity)
      const cash = n(bal.cashAndCashEquivalents)

      // Stock price: most recent period uses current market price; historical uses price at report date
      const price = idx === 0
        ? (prices.currentPrice ?? priceAt(dateKey, prices.ts, prices.cl))
        : priceAt(dateKey, prices.ts, prices.cl)

      // Valuation ratios computed from price (use annualized flows so quarterly isn't ~4x inflated)
      const mktCap   = price != null && shares != null ? price * shares : null
      const ev        = mktCap != null && td != null && cash != null ? mktCap + td - cash : null
      const pe        = idx === 0
        ? (n(snap.priceEarningsRatio) ?? safe(price, epsA))
        : safe(price, epsA)
      const pb        = eq != null && shares != null && shares !== 0 ? safe(price, eq / shares) : null
      const ps        = revA != null && shares != null && shares !== 0 ? safe(price, revA / shares) : null
      const evEbitda  = safe(ev, ebitA)

      // PEG from YoY EPS growth.
      // Quarterly: compare TTM EPS to the same quarter a year ago (idx+4) — avoids
      // seasonal noise that makes QoQ (idx+1) nearly meaningless.
      // Annual rows and annual mode: compare to prior year (idx+1).
      let peg: number | null = null
      const pegLookback = (!rowIsAnnual && period === 'quarter') ? 4 : 1
      if (pe != null && idx + pegLookback < sortedInc.length) {
        const prevRow = sortedInc[idx + pegLookback]
        // Annualize prior-period EPS the same way we annualize the current period
        const prevEpsA = (() => {
          if (period !== 'quarter' || String(prevRow.period ?? '') === 'FY') {
            return n(prevRow.epsDiluted) ?? n(prevRow.epsdiluted) ?? n(prevRow.eps)
          }
          const w = sortedInc.slice(idx + pegLookback, idx + pegLookback + 4)
            .filter(r => String(r.period ?? '') !== 'FY')
          const vals = w.map(r => n(r.epsDiluted) ?? n(r.epsdiluted) ?? n(r.eps))
            .filter((v): v is number => v != null)
          if (!vals.length) return n(prevRow.epsDiluted) ?? n(prevRow.epsdiluted) ?? n(prevRow.eps)
          const s = vals.reduce((a, b) => a + b, 0)
          return vals.length < 4 ? s * (4 / vals.length) : s
        })()
        if (epsA != null && prevEpsA != null && prevEpsA > 0 && epsA > 0) {
          const g = ((epsA - prevEpsA) / Math.abs(prevEpsA)) * 100
          if (g > 0) peg = pe / g
        }
      }

      // Forward P/E: idx=0 uses analyst estimate; historical uses next period's realized NTM EPS.
      // Annual rows mixed into quarterly view skip forward P/E — the quarterly/annual boundary
      // makes NTM EPS unreliable there.
      let forwardPE: number | null = null
      if (idx === 0) {
        forwardPE = n(snap.forwardPE)
      } else if (rowIsAnnual && period === 'quarter') {
        forwardPE = null
      } else if (period === 'quarter') {
        // sortedInc is newest-first: indices 0..idx-1 are the 4 future quarters relative to idx
        const fwdW = sortedInc.slice(Math.max(0, idx - 4), idx)
        const fwdVals = fwdW
          .map(r => n(r.epsDiluted) ?? n(r.epsdiluted) ?? n(r.eps))
          .filter((v): v is number => v != null)
        if (fwdVals.length >= 1) {
          const fwdEps = fwdVals.reduce((a, b) => a + b, 0) * (4 / fwdVals.length)
          forwardPE = safe(price, fwdEps)
        }
      } else {
        const nextPeriod = sortedInc[idx - 1]
        const forwardEps = n(nextPeriod?.epsDiluted) ?? n(nextPeriod?.epsdiluted) ?? n(nextPeriod?.eps)
        forwardPE = safe(price, forwardEps)
      }

      // Dividend yield — FMP key-metrics per period is most reliable; fall back to CF computation
      const km      = kmByDate.get(dateKey) ?? {}
      const divYieldKm = n(km.dividendYield)
      const cf = cfByDate.get(dateKey) ?? {}
      const divPaid   = n(cf.dividendsPaid)   // negative number (cash outflow)
      const divYieldCf = (divPaid != null && shares != null && shares > 0 && price != null && price > 0)
        ? Math.abs(divPaid) / shares / price
        : null
      const divYield = divYieldKm ?? divYieldCf ?? (idx === 0 ? n(snap.dividendYield) : null)

      // Yahoo snapshot fallbacks for when price history is unavailable (most recent period)
      const peSnap = idx === 0 ? n(snap.priceEarningsRatio)     : null
      const pbSnap = idx === 0 ? n(snap.priceToBookRatio)       : null
      const psSnap = idx === 0 ? n(snap.priceToSalesRatio)      : null
      const evSnap = idx === 0 ? n(snap.enterpriseValueMultiple) : null
      // ROIC (use annualized op/ni so quarterly mode gives sensible annual returns)
      const taxRate = ebt && ebt !== 0 && tax != null ? tax / ebt : null
      const nopat   = opA != null ? opA * (1 - (taxRate ?? 0.21)) : null
      const ic      = td != null && eq != null ? td + eq : null

      return {
        date: inc.date, calendarYear: inc.calendarYear,
        price,
        grossProfitMargin:           safe(gp, rev)  ?? n(inc.grossProfitRatio),
        operatingProfitMargin:       safe(op, rev)  ?? n(inc.operatingIncomeRatio),
        netProfitMargin:             safe(ni, rev)  ?? n(inc.netIncomeRatio),
        returnOnEquity:              safe(niA, eq),
        returnOnInvestedCapital:     ic && ic !== 0 && nopat != null ? nopat / ic : null,
        priceEarningsRatio:          pe       ?? peSnap,
        forwardPE,
        priceEarningsToGrowthRatio:  peg,
        enterpriseValueMultiple:     evEbitda ?? evSnap,
        priceToBookRatio:            pb       ?? pbSnap,
        priceToSalesRatio:           ps       ?? psSnap,
        dividendYield:               divYield,
        // Liquidity
        currentRatio:                safe(ca, cl),
        quickRatio:                  ca != null && inv != null && cl != null && cl !== 0 ? (ca - inv) / cl : safe(ca, cl),
        debtEquityRatio:             safe(td, eq),
        interestCoverage:            intX && intX !== 0 ? safe(op, intX) : null,
        // Efficiency
        assetTurnover:               safe(rev, ta),
        inventoryTurnover:           safe(cogs, inv),
        receivablesTurnover:         safe(rev, rec),
        daysSalesOutstanding:        rec != null && rev != null && rev !== 0 ? (rec / rev) * 365 : null,
      }
    }).filter(r => r.date)

    return NextResponse.json(computed)
  }

  // ── Tier 1: FMP (primary) ──────────────────────────────────────────────────
  const fmpRows = await fetchFmp(endpoint, sym, period, limit)
  if (fmpRows) {
    const sorted = [...fmpRows].sort((a,b) => String(b.date??'').localeCompare(String(a.date??'')))
    if (period === 'ttm' && sorted.length > 0) sorted[0] = { ...sorted[0], calendarYear:'TTM', date:'TTM' }
    return NextResponse.json(sorted)
  }

  // ── Tier 2: Yahoo Finance ────────────────────────────────────────────────
  if (period === 'ttm') {
    const yfQ = await fetchYahoo(endpoint, sym, 'quarter')
    if (yfQ?.length) {
      const ttm = computeTTM(yfQ, endpoint)
      return NextResponse.json(ttm ? [ttm] : [])
    }
  } else {
    const yfRows = await fetchYahoo(endpoint, sym, period)
    if (yfRows?.length) return NextResponse.json(yfRows)
  }

  return NextResponse.json([])
}
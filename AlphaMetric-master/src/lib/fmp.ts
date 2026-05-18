/**
 * Financial Modeling Prep API client — updated for new v4 endpoints
 */

const BASE = 'https://financialmodelingprep.com/stable'
const KEY  = process.env.FMP_API_KEY || process.env.NEXT_PUBLIC_FMP_API_KEY || ''

async function fmpFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${BASE}${path}`)
  url.searchParams.set('apikey', KEY)
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v))

  const res = await fetch(url.toString(), { next: { revalidate: 300 } })
  if (!res.ok) throw new Error(`FMP ${path} → ${res.status}`)
  return res.json() as Promise<T>
}

export interface StockQuote {
  symbol: string; name: string; price: number; changePercentage: number
  change: number; dayLow: number; dayHigh: number; yearHigh: number; yearLow: number
  marketCap: number; priceAvg50: number; priceAvg200: number; volume: number
  open: number; previousClose: number; exchange: string; timestamp: number
}

export interface CompanyProfile {
  symbol: string; price: number; beta: number; mktCap: number
  companyName: string; currency: string; exchange: string; exchangeShortName: string
  industry: string; website: string; description: string; ceo: string
  sector: string; country: string; fullTimeEmployees: string; image: string
  ipoDate: string; isActivelyTrading: boolean
  city?: string; state?: string; address?: string; phone?: string
  // fields always returned by /stable/profile
  marketCap: number; change: number; changePercentage: number
  range: string; volume: number; averageVolume: number
}

export interface IncomeStatement {
  date: string; symbol: string; period: string; calendarYear: string
  revenue: number; costOfRevenue: number; grossProfit: number; grossProfitRatio: number
  researchAndDevelopmentExpenses: number; operatingExpenses: number
  operatingIncome: number; operatingIncomeRatio: number
  netIncome: number; netIncomeRatio: number; eps: number; epsdiluted: number
  ebitda: number; ebitdaratio: number; depreciationAndAmortization: number
  interestExpense: number; weightedAverageShsOutDil: number
}

export interface BalanceSheet {
  date: string; symbol: string; period: string; calendarYear: string
  cashAndCashEquivalents: number; shortTermInvestments: number
  cashAndShortTermInvestments: number; totalCurrentAssets: number
  totalAssets: number; totalCurrentLiabilities: number; longTermDebt: number
  totalDebt: number; netDebt: number; totalLiabilities: number
  totalStockholdersEquity: number; retainedEarnings: number
  commonStockSharesOutstanding: number
}

export interface CashFlowStatement {
  date: string; symbol: string; period: string; calendarYear: string
  netIncome: number; depreciationAndAmortization: number
  operatingCashFlow: number; capitalExpenditure: number; freeCashFlow: number
  dividendsPaid: number; commonStockRepurchased: number
}

export interface KeyMetrics {
  symbol: string; date: string; period: string; calendarYear: string
  marketCap: number; enterpriseValue: number; peRatio: number
  priceToSalesRatio: number; pbRatio: number; evToSales: number
  enterpriseValueOverEBITDA: number; evToFreeCashFlow: number
  freeCashFlowYield: number; debtToEquity: number; currentRatio: number
  interestCoverage: number; returnOnEquity: number; returnOnAssets: number
  grossProfitMargin: number; operatingProfitMargin: number; netProfitMargin: number
}

export interface PriceTarget {
  symbol: string; publishedDate: string; analystName: string
  priceTarget: number; priceWhenPosted: number; analystCompany: string
}

export interface InsiderTrade {
  symbol: string; filingDate: string; transactionDate: string
  reportingName: string; transactionType: string; securitiesTransacted: number
  price: number; formType: string; link: string
}

// ─── API Functions ────────────────────────────────────────────────────────────

export const getQuote = (symbol: string) =>
  fmpFetch<StockQuote[]>(`/quote`, { symbol }).then(r => r[0])

export const getProfile = (symbol: string) =>
  fmpFetch<CompanyProfile[]>(`/profile`, { symbol }).then(r => r[0])

export const getIncomeStatements = (symbol: string, period = 'annual', limit = 5) =>
  fmpFetch<IncomeStatement[]>(`/income-statement`, { symbol, period, limit: String(limit) })

export const getBalanceSheets = (symbol: string, period = 'annual', limit = 5) =>
  fmpFetch<BalanceSheet[]>(`/balance-sheet-statement`, { symbol, period, limit: String(limit) })

export const getCashFlowStatements = (symbol: string, period = 'annual', limit = 5) =>
  fmpFetch<CashFlowStatement[]>(`/cash-flow-statement`, { symbol, period, limit: String(limit) })

export const getKeyMetrics = (symbol: string, period = 'annual', limit = 5) =>
  fmpFetch<KeyMetrics[]>(`/key-metrics`, { symbol, period, limit: String(limit) })

export const getHistoricalPrices = (symbol: string, from?: string, to?: string) =>
  fmpFetch<{ symbol: string; historical: Array<{ date: string; close: number; volume: number }> }>(
    `/historical-price-eod/full`, { symbol, ...(from && { from }), ...(to && { to }) }
  ).then(r => r.historical)

export const getPriceTargets = (symbol: string) =>
  fmpFetch<PriceTarget[]>(`/price-target`, { symbol })

export const getInsiderTrades = (symbol: string, limit = 50) =>
  fmpFetch<InsiderTrade[]>(`/insider-trading`, { symbol, limit: String(limit) })

export const searchStocks = (query: string, limit = 10) =>
  fmpFetch<Array<{ symbol: string; name: string; exchangeShortName: string }>>(
    `/search`, { query, limit: String(limit) }
  )

export const getBulkQuotes = (symbols: string[]) =>
  fmpFetch<StockQuote[]>(`/quote`, { symbol: symbols.join(',') })

export interface AnalystEstimate {
  symbol: string; date: string
  epsAvg: number; epsHigh: number; epsLow: number
  revenueAvg: number; netIncomeAvg: number
  numAnalystsEps: number; numAnalystsRevenue: number
}

export interface RatiosTTM {
  symbol: string
  priceToEarningsRatioTTM: number
  priceToEarningsGrowthRatioTTM: number
  forwardPriceToEarningsGrowthRatioTTM: number
  netIncomePerShareTTM: number
  freeCashFlowYieldTTM: number
  dividendYieldTTM: number
  priceToBookRatioTTM: number
  priceToSalesRatioTTM: number
  debtToEquityRatioTTM: number
  returnOnEquityTTM?: number
}

export interface DCFValuation {
  symbol: string; date: string
  dcf: number
  'Stock Price': number
}

export interface StockNews {
  symbol: string; publishedDate: string; title: string; site: string; url: string
}

export const getAnalystEstimates = (symbol: string, period = 'annual', limit = 6) =>
  fmpFetch<AnalystEstimate[]>(`/analyst-estimates`, { symbol, period, limit: String(limit) })

export const getRatiosTTM = (symbol: string) =>
  fmpFetch<RatiosTTM[]>(`/ratios-ttm`, { symbol }).then(r => r[0] ?? null)

export const getDCFValuation = (symbol: string) =>
  fmpFetch<DCFValuation[]>(`/discounted-cash-flow`, { symbol }).then(r => r[0] ?? null)

export const getStockNews = (symbol: string, limit = 6) =>
  fmpFetch<StockNews[]>(`/stock-news`, { symbol, limit: String(limit) })

export async function getFullStockData(symbol: string) {
  const [quote, profile, income, balance, cashflow, metrics] = await Promise.all([
    getQuote(symbol),
    getProfile(symbol),
    getIncomeStatements(symbol, 'annual', 5),
    getBalanceSheets(symbol, 'annual', 5),
    getCashFlowStatements(symbol, 'annual', 5),
    getKeyMetrics(symbol, 'annual', 5),
  ])
  return { quote, profile, income, balance, cashflow, metrics }
}
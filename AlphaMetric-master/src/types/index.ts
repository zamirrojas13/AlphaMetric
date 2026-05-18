// ─── App-level types ──────────────────────────────────────────────────────────

export type ReportType = 'full' | 'bull' | 'bear' | 'quick' | 'compare'
export type ReportVerdict = 'STRONG BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG SELL'
export type PeriodType = 'annual' | 'quarter'
export type TimeRange = '1D' | '1W' | '1M' | '3M' | '6M' | '1Y' | '3Y' | '5Y'

export interface StockSearchResult {
  symbol: string
  name: string
  exchange: string
}

export interface PortfolioPosition {
  id: string
  symbol: string
  shares: number
  avgCost: number
  currentPrice?: number
  name?: string
}

export type PortfolioHolding = PortfolioPosition

export interface DCFInputs {
  fcf: number            // TTM FCF in billions
  cash: number           // Cash & equivalents in billions
  debt: number           // Total debt in billions
  shares: number         // Diluted shares outstanding in billions
  growth1: number        // Phase 1 growth rate (%)
  growth2: number        // Phase 2 growth rate (%)
  termGrowth: number     // Terminal growth rate (%)
  wacc: number           // WACC (%)
  mos: number            // Margin of safety (%)
  years: number          // Projection period
}

export interface DCFResult {
  cashFlows: number[]
  pvs: number[]
  sumPV: number
  tvNominal: number
  tvPV: number
  netCash: number
  equityVal: number
  perShare: number
  mosAdj: number
  upside: number
}

export interface ValuationScore {
  overall: number
  value: number
  growth: number
  health: number
  sentiment: number
  momentum: number
  verdict: string
}

export interface AIChatMessage {
  role: 'user' | 'assistant'
  content: string
  timestamp?: string
}

export interface SavedReport {
  id: string
  symbol: string
  reportType: ReportType
  content: string
  verdict: ReportVerdict
  createdAt: string
  wordCount?: number
}
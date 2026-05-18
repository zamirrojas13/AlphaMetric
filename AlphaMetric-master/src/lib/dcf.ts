import type { DCFInputs, DCFResult } from '@/types'

/**
 * Core DCF engine — used by both the calculator page and AI report generation.
 * All dollar amounts in billions for inputs; returns per-share value in dollars.
 */
export function computeDCF(inp: DCFInputs): DCFResult {
  const g1   = inp.growth1 / 100
  const g2   = inp.growth2 / 100
  const wacc = inp.wacc / 100
  const tg   = inp.termGrowth / 100
  const years = inp.years || 10

  const fcfBase = inp.fcf * 1e9
  const cashFlows: number[] = []
  const pvs: number[] = []
  let sumPV = 0
  let prevFCF = fcfBase

  for (let i = 1; i <= years; i++) {
    const g   = i <= 5 ? g1 : g2
    const fcf = prevFCF * (1 + g)
    const pv  = fcf / Math.pow(1 + wacc, i)
    cashFlows.push(fcf)
    pvs.push(pv)
    sumPV += pv
    prevFCF = fcf
  }

  const lastFCF   = cashFlows[years - 1]
  const tvNominal = (lastFCF * (1 + tg)) / (wacc - tg)
  const tvPV      = tvNominal / Math.pow(1 + wacc, years)
  const netCash   = (inp.cash - inp.debt) * 1e9
  const equityVal = sumPV + tvPV + netCash
  const perShare  = equityVal / (inp.shares * 1e9)
  const mosAdj    = perShare * (1 - inp.mos / 100)
  const upside    = (perShare / /* currentPrice placeholder */ perShare - 1) * 100 // caller computes upside

  return { cashFlows, pvs, sumPV, tvNominal, tvPV, netCash, equityVal, perShare, mosAdj, upside }
}

/** Default assumptions per ticker — pulled from FMP in production */
export const DEFAULT_DCF_INPUTS: Record<string, Partial<DCFInputs>> = {
  AAPL: { fcf: 94.1, cash: 162.5, debt: 101.3, shares: 15.43, growth1: 9.2, growth2: 5.5, termGrowth: 3.5, wacc: 8.5, mos: 15, years: 10 },
  MSFT: { fcf: 75.2, cash: 80.0,  debt: 58.0,  shares: 7.43,  growth1: 14.0,growth2: 9.0, termGrowth: 4.0, wacc: 8.0, mos: 15, years: 10 },
  GOOGL:{ fcf: 68.0, cash: 110.0, debt: 28.0,  shares: 12.5,  growth1: 12.0,growth2: 7.0, termGrowth: 3.5, wacc: 8.0, mos: 15, years: 10 },
  NVDA: { fcf: 26.1, cash: 26.0,  debt: 8.5,   shares: 24.6,  growth1: 35.0,growth2: 18.0,termGrowth: 4.0, wacc: 9.0, mos: 20, years: 10 },
  AMZN: { fcf: 38.2, cash: 86.0,  debt: 140.0, shares: 10.4,  growth1: 18.0,growth2: 10.0,termGrowth: 3.5, wacc: 9.0, mos: 15, years: 10 },
  META: { fcf: 53.1, cash: 72.0,  debt: 18.5,  shares: 2.56,  growth1: 20.0,growth2: 11.0,termGrowth: 3.5, wacc: 8.5, mos: 15, years: 10 },
}

export const FALLBACK_DCF: DCFInputs = {
  fcf: 10, cash: 20, debt: 10, shares: 1, growth1: 10,
  growth2: 6, termGrowth: 3, wacc: 9, mos: 15, years: 10,
}
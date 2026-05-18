'use client'
import { useState, useEffect, useMemo, useRef, useLayoutEffect } from 'react'
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid,
  Tooltip as ReTooltip, ResponsiveContainer, LabelList,
} from 'recharts'
import AppShell from '@/components/layout/AppShell'

// ─── Types ────────────────────────────────────────────────────────────────────
type Tab       = 'income' | 'balance' | 'cashflow' | 'metrics' | 'kpis'
type Period    = 'annual' | 'quarter' | 'ttm'
type ChgMode   = 'yoy' | 'qoq'
type ChartType = 'bar' | 'stacked' | 'line'
type DataRow   = Record<string, number | string | null | undefined>

interface RowDef {
  label:   string
  key:     string
  fmt:     'dollar' | 'pct' | 'ratio' | 'shares' | 'eps' | 'multiple'
  indent?: number
  dim?:    boolean
  noChg?:  boolean
}
interface Section { heading?: string; rows: RowDef[]; collapsible?: boolean }

// ─── Chart colors ─────────────────────────────────────────────────────────────
const CHART_COLORS = [
  '#4ade80','#60a5fa','#fbbf24','#f472b6',
  '#a78bfa','#34d399','#fb923c','#38bdf8','#e879f9','#f87171',
]

// ─── Row definitions ──────────────────────────────────────────────────────────
const INCOME: Section[] = [
  { rows: [
    { label: 'Total Revenue',                        key: 'revenue',                                    fmt: 'dollar' },
    { label: 'Cost of Revenue',                      key: 'costOfRevenue',                              fmt: 'dollar', indent: 1 },
    { label: 'Gross Profit',                         key: 'grossProfit',                                fmt: 'dollar' },
  ]},
  { heading: 'Operating Expenses', rows: [
    { label: 'Research & Development',               key: 'researchAndDevelopmentExpenses',             fmt: 'dollar', indent: 1 },
    { label: 'General & Administrative',             key: 'generalAndAdministrativeExpenses',           fmt: 'dollar', indent: 1 },
    { label: 'Selling & Marketing',                  key: 'sellingAndMarketingExpenses',                fmt: 'dollar', indent: 1 },
    { label: 'SG&A (Combined)',                      key: 'sellingGeneralAndAdministrativeExpenses',    fmt: 'dollar', indent: 1 },
    { label: 'Other Expenses',                       key: 'otherExpenses',                              fmt: 'dollar', indent: 1 },
    { label: 'Total Operating Expenses',             key: 'operatingExpenses',                          fmt: 'dollar', indent: 1 },
    { label: 'Total Cost & Expenses',                key: 'costAndExpenses',                            fmt: 'dollar', indent: 1 },
    { label: 'Operating Income',                     key: 'operatingIncome',                            fmt: 'dollar' },
  ]},
  { heading: 'EBITDA', rows: [
    { label: 'EBITDA',                               key: 'ebitda',                                     fmt: 'dollar' },
    { label: 'EBIT',                                 key: 'ebit',                                       fmt: 'dollar', indent: 1 },
    { label: 'Depreciation & Amortization',          key: 'depreciationAndAmortization',                fmt: 'dollar', indent: 1 },
  ]},
  { heading: 'Non-Operating', rows: [
    { label: 'Interest Income',                      key: 'interestIncome',                             fmt: 'dollar', indent: 1 },
    { label: 'Interest Expense',                     key: 'interestExpense',                            fmt: 'dollar', indent: 1 },
    { label: 'Net Interest Income',                  key: 'netInterestIncome',                          fmt: 'dollar', indent: 1 },
    { label: 'Non-Op. Income (excl. Interest)',      key: 'nonOperatingIncomeExcludingInterest',        fmt: 'dollar', indent: 1 },
    { label: 'Total Other Income / Expense',         key: 'totalOtherIncomeExpensesNet',                fmt: 'dollar', indent: 1 },
  ]},
  { heading: 'Bottom Line', rows: [
    { label: 'Income Before Tax',                    key: 'incomeBeforeTax',                            fmt: 'dollar' },
    { label: 'Income Tax Expense',                   key: 'incomeTaxExpense',                           fmt: 'dollar', indent: 1 },
    { label: 'Net Income (Continuing Ops)',          key: 'netIncomeFromContinuingOperations',          fmt: 'dollar', indent: 1 },
    { label: 'Net Income (Discontinued Ops)',        key: 'netIncomeFromDiscontinuedOperations',        fmt: 'dollar', indent: 1 },
    { label: 'Other Adjustments',                    key: 'otherAdjustmentsToNetIncome',                fmt: 'dollar', indent: 1 },
    { label: 'Net Income Deductions',                key: 'netIncomeDeductions',                        fmt: 'dollar', indent: 1 },
    { label: 'Net Income',                           key: 'netIncome',                                  fmt: 'dollar' },
    { label: 'Bottom Line Net Income',               key: 'bottomLineNetIncome',                        fmt: 'dollar', indent: 1 },
  ]},
  { heading: 'Per Share', rows: [
    { label: 'EPS (Basic)',                          key: 'eps',                                        fmt: 'eps' },
    { label: 'EPS (Diluted)',                        key: 'epsDiluted',                                 fmt: 'eps' },
    { label: 'Shares Outstanding (Basic)',           key: 'weightedAverageShsOut',                      fmt: 'shares', noChg: true },
    { label: 'Shares Outstanding (Diluted)',         key: 'weightedAverageShsOutDil',                   fmt: 'shares', noChg: true },
  ]},
]

const BALANCE: Section[] = [
  { heading: 'Current Assets', rows: [
    { label: 'Cash & Cash Equivalents',              key: 'cashAndCashEquivalents',                     fmt: 'dollar' },
    { label: 'Short-term Investments',               key: 'shortTermInvestments',                       fmt: 'dollar', indent: 1 },
    { label: 'Cash & Short-term Investments',        key: 'cashAndShortTermInvestments',                fmt: 'dollar', indent: 1 },
    { label: 'Accounts Receivables',                 key: 'accountsReceivables',                        fmt: 'dollar', indent: 1 },
    { label: 'Other Receivables',                    key: 'otherReceivables',                           fmt: 'dollar', indent: 1 },
    { label: 'Net Receivables',                      key: 'netReceivables',                             fmt: 'dollar', indent: 1 },
    { label: 'Inventory',                            key: 'inventory',                                  fmt: 'dollar', indent: 1 },
    { label: 'Prepaids',                             key: 'prepaids',                                   fmt: 'dollar', indent: 1 },
    { label: 'Other Current Assets',                 key: 'otherCurrentAssets',                         fmt: 'dollar', indent: 1 },
    { label: 'Total Current Assets',                 key: 'totalCurrentAssets',                         fmt: 'dollar' },
  ]},
  { heading: 'Non-Current Assets', rows: [
    { label: 'PP&E (Net)',                           key: 'propertyPlantEquipmentNet',                  fmt: 'dollar' },
    { label: 'Goodwill',                             key: 'goodwill',                                   fmt: 'dollar', indent: 1 },
    { label: 'Intangible Assets',                    key: 'intangibleAssets',                           fmt: 'dollar', indent: 1 },
    { label: 'Goodwill & Intangibles',               key: 'goodwillAndIntangibleAssets',                fmt: 'dollar', indent: 1 },
    { label: 'Long-term Investments',                key: 'longTermInvestments',                        fmt: 'dollar', indent: 1 },
    { label: 'Tax Assets',                           key: 'taxAssets',                                  fmt: 'dollar', indent: 1 },
    { label: 'Other Non-Current Assets',             key: 'otherNonCurrentAssets',                      fmt: 'dollar', indent: 1 },
    { label: 'Total Non-Current Assets',             key: 'totalNonCurrentAssets',                      fmt: 'dollar' },
    { label: 'Other Assets',                         key: 'otherAssets',                                fmt: 'dollar', indent: 1 },
    { label: 'Total Investments',                    key: 'totalInvestments',                           fmt: 'dollar', indent: 1 },
    { label: 'Total Assets',                         key: 'totalAssets',                                fmt: 'dollar' },
  ]},
  { heading: 'Current Liabilities', rows: [
    { label: 'Accounts Payable',                     key: 'accountPayables',                            fmt: 'dollar' },
    { label: 'Other Payables',                       key: 'otherPayables',                              fmt: 'dollar', indent: 1 },
    { label: 'Total Payables',                       key: 'totalPayables',                              fmt: 'dollar', indent: 1 },
    { label: 'Accrued Expenses',                     key: 'accruedExpenses',                            fmt: 'dollar', indent: 1 },
    { label: 'Short-term Debt',                      key: 'shortTermDebt',                              fmt: 'dollar', indent: 1 },
    { label: 'Capital Lease Obligations (Current)',  key: 'capitalLeaseObligationsCurrent',             fmt: 'dollar', indent: 1 },
    { label: 'Tax Payables',                         key: 'taxPayables',                                fmt: 'dollar', indent: 1 },
    { label: 'Deferred Revenue',                     key: 'deferredRevenue',                            fmt: 'dollar', indent: 1 },
    { label: 'Other Current Liabilities',            key: 'otherCurrentLiabilities',                    fmt: 'dollar', indent: 1 },
    { label: 'Total Current Liabilities',            key: 'totalCurrentLiabilities',                    fmt: 'dollar' },
  ]},
  { heading: 'Non-Current Liabilities', rows: [
    { label: 'Long-term Debt',                       key: 'longTermDebt',                               fmt: 'dollar' },
    { label: 'Capital Lease Obligations (LT)',       key: 'capitalLeaseObligationsNonCurrent',          fmt: 'dollar', indent: 1 },
    { label: 'Capital Lease Obligations (Total)',    key: 'capitalLeaseObligations',                    fmt: 'dollar', indent: 1 },
    { label: 'Deferred Revenue (Non-Current)',       key: 'deferredRevenueNonCurrent',                  fmt: 'dollar', indent: 1 },
    { label: 'Deferred Tax Liabilities (LT)',        key: 'deferredTaxLiabilitiesNonCurrent',           fmt: 'dollar', indent: 1 },
    { label: 'Other Non-Current Liabilities',        key: 'otherNonCurrentLiabilities',                 fmt: 'dollar', indent: 1 },
    { label: 'Total Non-Current Liabilities',        key: 'totalNonCurrentLiabilities',                 fmt: 'dollar' },
    { label: 'Other Liabilities',                    key: 'otherLiabilities',                           fmt: 'dollar', indent: 1 },
    { label: 'Total Liabilities',                    key: 'totalLiabilities',                           fmt: 'dollar' },
  ]},
  { heading: 'Equity', rows: [
    { label: 'Common Stock',                         key: 'commonStock',                                fmt: 'dollar' },
    { label: 'Preferred Stock',                      key: 'preferredStock',                             fmt: 'dollar', indent: 1 },
    { label: 'Additional Paid-In Capital',           key: 'additionalPaidInCapital',                    fmt: 'dollar', indent: 1 },
    { label: 'Retained Earnings',                    key: 'retainedEarnings',                           fmt: 'dollar', indent: 1 },
    { label: 'Treasury Stock',                       key: 'treasuryStock',                              fmt: 'dollar', indent: 1 },
    { label: 'AOCI',                                 key: 'accumulatedOtherComprehensiveIncomeLoss',    fmt: 'dollar', indent: 1 },
    { label: 'Other Stockholders Equity',            key: 'otherTotalStockholdersEquity',               fmt: 'dollar', indent: 1 },
    { label: 'Total Stockholders Equity',            key: 'totalStockholdersEquity',                    fmt: 'dollar' },
    { label: 'Minority Interest',                    key: 'minorityInterest',                           fmt: 'dollar', indent: 1 },
    { label: 'Total Equity',                         key: 'totalEquity',                                fmt: 'dollar' },
    { label: 'Total Debt',                           key: 'totalDebt',                                  fmt: 'dollar' },
    { label: 'Net Debt',                             key: 'netDebt',                                    fmt: 'dollar', indent: 1 },
    { label: 'Total Liabilities & Equity',           key: 'totalLiabilitiesAndTotalEquity',             fmt: 'dollar' },
  ]},
]

const CASHFLOW: Section[] = [
  { heading: 'Operating Activities', rows: [
    { label: 'Net Income',                           key: 'netIncome',                                  fmt: 'dollar' },
    { label: 'Depreciation & Amortization',          key: 'depreciationAndAmortization',                fmt: 'dollar', indent: 1 },
    { label: 'Deferred Income Tax',                  key: 'deferredIncomeTax',                          fmt: 'dollar', indent: 1 },
    { label: 'Stock-Based Compensation',             key: 'stockBasedCompensation',                     fmt: 'dollar', indent: 1 },
    { label: 'Change in Working Capital',            key: 'changeInWorkingCapital',                     fmt: 'dollar', indent: 1 },
    { label: '  Accounts Receivables',               key: 'accountsReceivables',                        fmt: 'dollar', indent: 2 },
    { label: '  Inventory',                          key: 'inventory',                                  fmt: 'dollar', indent: 2 },
    { label: '  Accounts Payables',                  key: 'accountsPayables',                           fmt: 'dollar', indent: 2 },
    { label: '  Other Working Capital',              key: 'otherWorkingCapital',                        fmt: 'dollar', indent: 2 },
    { label: 'Other Non-Cash Items',                 key: 'otherNonCashItems',                          fmt: 'dollar', indent: 1 },
    { label: 'Operating Cash Flow',                  key: 'operatingCashFlow',                          fmt: 'dollar' },
  ]},
  { heading: 'Investing Activities', rows: [
    { label: 'Capital Expenditure',                  key: 'capitalExpenditure',                         fmt: 'dollar' },
    { label: 'Free Cash Flow',                       key: 'freeCashFlow',                               fmt: 'dollar' },
    { label: 'Acquisitions (Net)',                   key: 'acquisitionsNet',                            fmt: 'dollar', indent: 1 },
    { label: 'Purchases of Investments',             key: 'purchasesOfInvestments',                     fmt: 'dollar', indent: 1 },
    { label: 'Sales / Maturities of Investments',   key: 'salesMaturitiesOfInvestments',               fmt: 'dollar', indent: 1 },
    { label: 'Other Investing Activities',           key: 'otherInvestingActivities',                   fmt: 'dollar', indent: 1 },
    { label: 'Net Cash from Investing',              key: 'netCashProvidedByInvestingActivities',       fmt: 'dollar' },
  ]},
  { heading: 'Financing Activities', rows: [
    { label: 'Net Debt Issuance',                    key: 'netDebtIssuance',                            fmt: 'dollar' },
    { label: '  Long-term Debt Issuance (Net)',      key: 'longTermNetDebtIssuance',                    fmt: 'dollar', indent: 2 },
    { label: '  Short-term Debt Issuance (Net)',     key: 'shortTermNetDebtIssuance',                   fmt: 'dollar', indent: 2 },
    { label: 'Net Stock Issuance',                   key: 'netStockIssuance',                           fmt: 'dollar' },
    { label: '  Common Stock Issuance',              key: 'commonStockIssuance',                        fmt: 'dollar', indent: 2 },
    { label: '  Common Stock Repurchased',           key: 'commonStockRepurchased',                     fmt: 'dollar', indent: 2 },
    { label: '  Net Common Stock Issuance',          key: 'netCommonStockIssuance',                     fmt: 'dollar', indent: 2 },
    { label: 'Net Preferred Stock Issuance',         key: 'netPreferredStockIssuance',                  fmt: 'dollar', indent: 1 },
    { label: 'Net Dividends Paid',                   key: 'netDividendsPaid',                           fmt: 'dollar' },
    { label: '  Common Dividends Paid',              key: 'commonDividendsPaid',                        fmt: 'dollar', indent: 2 },
    { label: '  Preferred Dividends Paid',           key: 'preferredDividendsPaid',                     fmt: 'dollar', indent: 2 },
    { label: 'Other Financing Activities',           key: 'otherFinancingActivities',                   fmt: 'dollar', indent: 1 },
    { label: 'Net Cash from Financing',              key: 'netCashProvidedByFinancingActivities',       fmt: 'dollar' },
  ]},
  { heading: 'Summary', rows: [
    { label: 'Effect of Forex on Cash',              key: 'effectOfForexChangesOnCash',                 fmt: 'dollar' },
    { label: 'Net Change in Cash',                   key: 'netChangeInCash',                            fmt: 'dollar' },
    { label: 'Cash at Beginning of Period',          key: 'cashAtBeginningOfPeriod',                    fmt: 'dollar', noChg: true },
    { label: 'Cash at End of Period',                key: 'cashAtEndOfPeriod',                          fmt: 'dollar', noChg: true },
    { label: 'Income Taxes Paid',                    key: 'incomeTaxesPaid',                            fmt: 'dollar', noChg: true },
    { label: 'Interest Paid',                        key: 'interestPaid',                               fmt: 'dollar', noChg: true },
  ]},
]

const METRICS: Section[] = [
  { heading: 'Valuation', rows: [
    { label: 'P/E Ratio',                   key: 'priceToEarningsRatio',             fmt: 'multiple', noChg: true },
    { label: 'PEG Ratio',                   key: 'priceToEarningsGrowthRatio',       fmt: 'multiple', noChg: true },
    { label: 'P/FCF',                       key: 'priceToFreeCashFlowRatio',         fmt: 'multiple', noChg: true },
    { label: 'Price / Book',                key: 'priceToBookRatio',                 fmt: 'multiple', noChg: true },
    { label: 'Price / Sales',               key: 'priceToSalesRatio',                fmt: 'multiple', noChg: true },
    { label: 'EV / EBITDA',                 key: 'enterpriseValueMultiple',          fmt: 'multiple', noChg: true },
    { label: 'EV / FCF',                    key: 'evToFreeCashFlow',                 fmt: 'multiple', noChg: true },
    { label: 'EV / Sales',                  key: 'evToSales',                        fmt: 'multiple', noChg: true },
    { label: 'Earnings Yield',              key: 'earningsYield',                    fmt: 'pct',      noChg: true },
    { label: 'FCF Yield',                   key: 'freeCashFlowYield',                fmt: 'pct',      noChg: true },
    { label: 'Dividend Yield',              key: 'dividendYield',                    fmt: 'pct',      noChg: true },
    { label: 'Payout Ratio',               key: 'dividendPayoutRatio',              fmt: 'pct',      noChg: true },
  ]},
  { heading: 'Profitability & Returns', rows: [
    { label: 'Gross Margin',                key: 'grossProfitMargin',                fmt: 'pct' },
    { label: 'Operating Margin',            key: 'operatingProfitMargin',            fmt: 'pct' },
    { label: 'Net Margin',                  key: 'netProfitMargin',                  fmt: 'pct' },
    { label: 'ROE',                         key: 'returnOnEquity',                   fmt: 'pct' },
    { label: 'ROIC',                        key: 'returnOnInvestedCapital',          fmt: 'pct' },
    { label: 'Return on Tangible Assets',   key: 'returnOnTangibleAssets',           fmt: 'pct' },
    { label: 'Income Quality',              key: 'incomeQuality',                    fmt: 'ratio', noChg: true },
  ]},
  { heading: 'Liquidity & Leverage', rows: [
    { label: 'Current Ratio',               key: 'currentRatio',                     fmt: 'ratio' },
    { label: 'Quick Ratio',                 key: 'quickRatio',                       fmt: 'ratio' },
    { label: 'Debt / Equity',               key: 'debtToEquityRatio',                fmt: 'ratio' },
    { label: 'Interest Coverage',           key: 'interestCoverageRatio',            fmt: 'ratio' },
    { label: 'Net Debt / EBITDA',           key: 'netDebtToEBITDA',                  fmt: 'ratio', noChg: true },
    { label: 'Debt / Assets',               key: 'debtToAssetsRatio',                fmt: 'ratio' },
    { label: 'Invested Capital',            key: 'investedCapital',                  fmt: 'dollar' },
    { label: 'Working Capital',             key: 'workingCapital',                   fmt: 'dollar' },
  ]},
  { heading: 'Efficiency', rows: [
    { label: 'Asset Turnover',              key: 'assetTurnover',                    fmt: 'ratio' },
    { label: 'Inventory Turnover',          key: 'inventoryTurnover',                fmt: 'ratio' },
    { label: 'Receivables Turnover',        key: 'receivablesTurnover',              fmt: 'ratio' },
    { label: 'Payables Turnover',           key: 'payablesTurnover',                 fmt: 'ratio' },
    { label: 'Days Sales Outstanding',      key: 'daysOfSalesOutstanding',           fmt: 'ratio', noChg: true },
    { label: 'Days Payables Outstanding',   key: 'daysOfPayablesOutstanding',        fmt: 'ratio', noChg: true },
    { label: 'Days Inventory Outstanding',  key: 'daysOfInventoryOutstanding',       fmt: 'ratio', noChg: true },
  ]},
  { heading: 'Capital Allocation', rows: [
    { label: 'CapEx / Revenue',             key: 'capexToRevenue',                   fmt: 'pct' },
    { label: 'SBC / Revenue',               key: 'stockBasedCompensationToRevenue',  fmt: 'pct' },
  ]},
  { heading: 'Per Share', rows: [
    { label: 'Revenue per Share',           key: 'revenuePerShare',                  fmt: 'eps' },
    { label: 'FCF per Share',               key: 'freeCashFlowPerShare',             fmt: 'eps' },
    { label: 'Op. Cash Flow per Share',     key: 'operatingCashFlowPerShare',        fmt: 'eps' },
    { label: 'Book Value per Share',        key: 'bookValuePerShare',                fmt: 'eps' },
    { label: 'Cash per Share',              key: 'cashPerShare',                     fmt: 'eps' },
    { label: 'CapEx per Share',             key: 'capexPerShare',                    fmt: 'eps' },
  ]},
  { heading: 'Growth Rates', rows: [
    { label: 'Revenue Growth',              key: 'revenueGrowth',                    fmt: 'pct' },
    { label: 'Gross Profit Growth',         key: 'grossProfitGrowth',               fmt: 'pct' },
    { label: 'Operating Income Growth',     key: 'operatingIncomeGrowth',           fmt: 'pct' },
    { label: 'Net Income Growth',           key: 'netIncomeGrowth',                 fmt: 'pct' },
    { label: 'EPS Growth',                  key: 'epsgrowth',                       fmt: 'pct' },
    { label: 'FCF Growth',                  key: 'freeCashFlowGrowth',              fmt: 'pct' },
    { label: 'Op. Cash Flow Growth',        key: 'operatingCashFlowGrowth',         fmt: 'pct' },
  ]},
]

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Strip common FMP suffix noise from segment key names before display
function cleanSegLabel(raw: string): string {
  const cleaned = raw
    .replace(/\s+Revenue$/i, '')
    .replace(/\s+Segment$/i, '')
    .replace(/\s+Products?$/i, '')
    .replace(/\s+Business$/i, '')
    .trim()
  return cleaned || raw
}

function num(v: unknown): number | null {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''))
  return isFinite(n) ? n : null
}

function fmtDollar(n: number): string {
  const a = Math.abs(n), s = n < 0 ? '-' : ''
  if (a >= 1e12) return `${s}$${(a / 1e12).toFixed(2)}T`
  if (a >= 1e9)  return `${s}$${(a / 1e9).toFixed(2)}B`
  if (a >= 1e6)  return `${s}$${(a / 1e6).toFixed(0)}M`
  if (a >= 1e3)  return `${s}$${(a / 1e3).toFixed(0)}K`
  return `${s}$${a.toFixed(0)}`
}

function fmtVal(v: unknown, fmt: RowDef['fmt']): string {
  const n = num(v)
  if (n == null) return '—'
  if (n === 0 && (fmt === 'dollar' || fmt === 'eps' || fmt === 'shares')) return '—'
  switch (fmt) {
    case 'dollar':   return fmtDollar(n)
    case 'pct':      return `${(Math.abs(n) <= 1.5 ? n * 100 : n).toFixed(1)}%`
    case 'eps':      return `$${n.toFixed(2)}`
    case 'shares':   return n >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : `${(n / 1e6).toFixed(0)}M`
    case 'ratio':    return n.toFixed(2)
    case 'multiple': return `${n.toFixed(1)}x`
  }
}

function fmtAxis(n: number, fmt: RowDef['fmt']): string {
  switch (fmt) {
    case 'dollar':   return fmtDollar(n)
    case 'pct':      return `${(Math.abs(n) <= 1.5 ? n * 100 : n).toFixed(0)}%`
    case 'eps':      return `$${n.toFixed(2)}`
    case 'shares':   return n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : `${(n / 1e6).toFixed(0)}M`
    case 'ratio':    return n.toFixed(1)
    case 'multiple': return `${n.toFixed(1)}x`
  }
}

function pctChange(curr: unknown, prev: unknown): number | null {
  const c = num(curr), p = num(prev)
  if (c == null || p == null || p === 0) return null
  return ((c - p) / Math.abs(p)) * 100
}

function periodLabel(row: DataRow, period: Period): string {
  if (period === 'ttm') {
    const d = String(row.date ?? '')
    if (!d) return 'TTM'
    const dt = new Date(d + 'T00:00:00')
    if (isNaN(dt.getTime())) return 'TTM'
    const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
    return `${M[dt.getMonth()]} '${String(dt.getFullYear()).slice(2)}`
  }
  const fy  = String(row.fiscalYear ?? row.calendarYear ?? String(row.date ?? '').slice(0, 4) ?? '—')
  const qtr = String(row.period ?? '')
  if (period === 'annual') return fy
  if (qtr === 'FY') return fy  // annual row mixed into quarterly view for historical depth
  if (qtr.startsWith('Q')) return `${qtr} '${fy.slice(2)}`
  const d = String(row.date ?? '')
  if (!d) return '—'
  const dt = new Date(d + 'T00:00:00')
  const q  = Math.ceil((dt.getMonth() + 1) / 3)
  return `Q${q} '${String(dt.getFullYear()).slice(2)}`
}

// ─── Stats ────────────────────────────────────────────────────────────────────
interface MetricStats {
  cagr: number | null; totalChg: number | null
  avg: number; median: number; low: number; high: number; latest: number
}

function computeStats(vals: (number | null)[], period: Period): MetricStats | null {
  const valid = vals.filter((v): v is number => v != null && isFinite(v))
  if (!valid.length) return null
  const sorted = [...valid].sort((a, b) => a - b)
  const avg    = valid.reduce((a, b) => a + b, 0) / valid.length
  const mid    = Math.floor(sorted.length / 2)
  const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
  const latest = valid[0]             // cols newest-first → valid[0] = most recent
  const oldest = valid[valid.length - 1]
  const n      = valid.length - 1
  const ypp    = (period === 'quarter' || period === 'ttm') ? 0.25 : 1
  const cagr   = oldest > 0 && latest > 0 && n > 0
    ? Math.pow(latest / oldest, 1 / (n * ypp)) - 1 : null
  const totalChg = oldest !== 0 ? (latest - oldest) / Math.abs(oldest) : null
  return { cagr, totalChg, avg, median, low: sorted[0], high: sorted[sorted.length - 1], latest }
}

// ─── Sparkline ────────────────────────────────────────────────────────────────
function Sparkline({ values }: { values: (number | null)[] }) {
  const ordered = [...values].reverse()
  const valid   = ordered.filter((v): v is number => v != null && isFinite(v))
  if (valid.length < 2) return <div style={{ width: 52, height: 18 }} />
  const min = Math.min(...valid), max = Math.max(...valid)
  const range = max - min || 1
  const W = 52, H = 18
  const pts: string[] = []
  let xi = 0
  ordered.forEach(v => {
    if (v == null || !isFinite(v)) return
    const x = (xi / (ordered.length - 1)) * W
    const y = H - 2 - ((v - min) / range) * (H - 4)
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`)
    xi++
  })
  const rising = (valid[valid.length - 1] ?? 0) >= (valid[0] ?? 0)
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', flexShrink: 0 }}>
      <polyline points={pts.join(' ')} fill="none"
        stroke={rising ? 'var(--green)' : 'var(--red)'}
        strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" opacity={0.7} />
    </svg>
  )
}

// ─── Chart type icons ─────────────────────────────────────────────────────────
function BarIcon()     { return <svg width={14} height={12} viewBox="0 0 14 12"><rect x={0.5} y={5} width={3.5} height={7} rx={0.5} fill="currentColor"/><rect x={5} y={1.5} width={3.5} height={10.5} rx={0.5} fill="currentColor"/><rect x={9.5} y={7} width={3.5} height={5} rx={0.5} fill="currentColor"/></svg> }
function StackedIcon() { return <svg width={14} height={12} viewBox="0 0 14 12"><rect x={1} y={8} width={12} height={4} rx={0.5} fill="currentColor"/><rect x={1} y={4} width={12} height={4} rx={0.5} fill="currentColor" opacity={0.6}/><rect x={1} y={0} width={12} height={4} rx={0.5} fill="currentColor" opacity={0.3}/></svg> }
function LineIcon()    { return <svg width={14} height={12} viewBox="0 0 14 12"><polyline points="0,10 3.5,5 7,8 10.5,2 14,4" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round"/></svg> }

// ─── Chart (Recharts) ─────────────────────────────────────────────────────────
const GOLD = '#C9A84C'
const MULTI_COLORS = [
  '#C9A84C','#60a5fa','#4ade80','#f472b6',
  '#a78bfa','#fb923c','#38bdf8','#34d399','#e879f9','#f87171',
]

function yTickFmt(v: number, fmt: RowDef['fmt']): string {
  if (fmt === 'pct')      return `${(Math.abs(v) <= 1.5 ? v * 100 : v).toFixed(0)}%`
  if (fmt === 'multiple') return `${v.toFixed(1)}x`
  if (fmt === 'ratio')    return v.toFixed(1)
  if (fmt === 'eps')      { const a = Math.abs(v); return `$${a >= 10 ? a.toFixed(0) : a.toFixed(1)}` }
  if (fmt === 'shares')   return v >= 1e9 ? `${(v / 1e9).toFixed(0)}B` : `${(v / 1e6).toFixed(0)}M`
  // dollar — compact
  const a = Math.abs(v), s = v < 0 ? '-' : ''
  if (a >= 1e12) return `${s}$${(a / 1e12).toFixed(1)}T`
  if (a >= 1e9)  return `${s}$${(a / 1e9).toFixed(0)}B`
  if (a >= 1e6)  return `${s}$${(a / 1e6).toFixed(0)}M`
  if (a >= 1e3)  return `${s}$${(a / 1e3).toFixed(0)}K`
  return `${s}$${a.toFixed(0)}`
}

interface ChartTooltipProps {
  active?:  boolean
  payload?: { dataKey: string; value: number; color: string }[]
  label?:   string
  keyFmts:  Record<string, RowDef['fmt']>
  keyLabels: Record<string, string>
}
function ChartTooltip({ active, payload, label, keyFmts, keyLabels }: ChartTooltipProps) {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: '#080A0E', border: '1px solid rgba(201,168,76,0.35)',
      borderRadius: 8, padding: '8px 12px', minWidth: 160,
      boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
    }}>
      <p style={{ color: GOLD, fontSize: 11, fontWeight: 600, marginBottom: 6, marginTop: 0 }}>{label}</p>
      {payload.map((p, i) => {
        const fmt = keyFmts[p.dataKey] ?? 'dollar'
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
            <span style={{ color: '#8A9BAD', fontSize: 10, flex: 1 }}>{keyLabels[p.dataKey] ?? p.dataKey}</span>
            <span style={{ color: '#fff', fontSize: 10, fontFamily: 'monospace', marginLeft: 8 }}>
              {fmtAxis(p.value, fmt)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function FinancialsChart({ chartData, selectedKeys, keyFmts, keyLabels, chartTypes, chartRef }: {
  chartData:    Record<string, unknown>[]
  selectedKeys: string[]
  keyFmts:      Record<string, RowDef['fmt']>
  keyLabels:    Record<string, string>
  chartTypes:   Record<string, ChartType>
  chartRef:     React.RefObject<HTMLDivElement | null>
}) {
  if (!chartData.length || !selectedKeys.length) return null

  const N      = chartData.length
  const colors = selectedKeys.length === 1 ? [GOLD] : MULTI_COLORS

  // Dual Y-axis: dollar/eps/shares → left axis; pct/multiple/ratio → right axis
  const LEFT_FMTS = new Set<string>(['dollar', 'eps', 'shares'])
  const leftKeys  = selectedKeys.filter(k =>  LEFT_FMTS.has(keyFmts[k] ?? 'dollar'))
  const rightKeys = selectedKeys.filter(k => !LEFT_FMTS.has(keyFmts[k] ?? 'dollar'))
  const hasDual   = leftKeys.length > 0 && rightKeys.length > 0
  const leftFmt   = leftKeys.length  > 0 ? (keyFmts[leftKeys[0]]  ?? 'dollar')   : (keyFmts[selectedKeys[0]] ?? 'dollar')
  const rightFmt  = rightKeys.length > 0 ? (keyFmts[rightKeys[0]] ?? 'multiple') : 'multiple'
  const axId      = (k: string) => hasDual && !LEFT_FMTS.has(keyFmts[k] ?? 'dollar') ? 'right' : 'left'

  const getCT     = (k: string): ChartType => chartTypes[k] ?? 'bar'
  const barKeys   = selectedKeys.filter(k => getCT(k) === 'bar')
  const stackKeys = selectedKeys.filter(k => getCT(k) === 'stacked')
  const lineKeys  = selectedKeys.filter(k => getCT(k) === 'line')

  const showLabels = N <= 24
  const showDots   = N <= 60
  const yWidth     = leftFmt === 'dollar' ? 68 : (leftFmt === 'multiple' || leftFmt === 'ratio') ? 44 : 52
  const rWidth     = hasDual ? (rightFmt === 'multiple' || rightFmt === 'ratio' ? 44 : 52) : 0

  return (
    <div ref={chartRef} style={{ background: '#080A0E', padding: '12px 4px 0' }}>
      <ResponsiveContainer width="100%" height={360}>
        <ComposedChart data={chartData}
          margin={{ top: 24, right: hasDual ? rWidth + 8 : 24, bottom: 4, left: 4 }}
          barCategoryGap="18%" barGap={3}>

          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />

          <XAxis dataKey="_lbl"
            tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.35)', fontFamily: 'sans-serif' }}
            tickLine={false} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
            interval="preserveStartEnd" height={28} />

          {/* Left Y-axis — always present */}
          <YAxis yAxisId="left"
            tickFormatter={v => yTickFmt(v, leftFmt)}
            tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.35)', fontFamily: 'monospace' }}
            tickLine={false} axisLine={false} width={yWidth} />

          {/* Right Y-axis — only when axes differ */}
          {hasDual && (
            <YAxis yAxisId="right" orientation="right"
              tickFormatter={v => yTickFmt(v, rightFmt)}
              tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.28)', fontFamily: 'monospace' }}
              tickLine={false} axisLine={false} width={rWidth} />
          )}

          <ReTooltip
            content={<ChartTooltip keyFmts={keyFmts} keyLabels={keyLabels} />}
            cursor={{ fill: 'rgba(255,255,255,0.03)', radius: 4 } as object} />

          {barKeys.map(key => {
            const ci = selectedKeys.indexOf(key) % colors.length
            return (
              <Bar key={key} dataKey={key} yAxisId={axId(key)} fill={colors[ci]} opacity={0.9}
                radius={[2, 2, 0, 0]} maxBarSize={52} isAnimationActive={false}>
                {showLabels && (
                  <LabelList dataKey={key} position="top"
                    formatter={(v: number) => v == null ? '' : yTickFmt(v, keyFmts[key] ?? leftFmt)}
                    style={{ fontSize: 8, fill: 'rgba(255,255,255,0.55)', fontFamily: 'monospace' }} />
                )}
              </Bar>
            )
          })}

          {stackKeys.map((key, si) => {
            const ci = selectedKeys.indexOf(key) % colors.length
            return (
              <Bar key={key} dataKey={key} yAxisId={axId(key)} stackId="s" fill={colors[ci]} opacity={0.9}
                radius={si === stackKeys.length - 1 ? [2, 2, 0, 0] : [0, 0, 0, 0]}
                maxBarSize={52} isAnimationActive={false} />
            )
          })}

          {lineKeys.map(key => {
            const ci = selectedKeys.indexOf(key) % colors.length
            return (
              <Line key={key} dataKey={key} yAxisId={axId(key)} stroke={colors[ci]} strokeWidth={2}
                dot={showDots ? { r: 2.5, fill: colors[ci], strokeWidth: 0 } : false}
                activeDot={{ r: 4, fill: colors[ci] }}
                type="monotone" connectNulls isAnimationActive={false} />
            )
          })}

        </ComposedChart>
      </ResponsiveContainer>

      <div style={{ textAlign: 'right', padding: '2px 28px 6px', fontSize: 9,
        color: 'rgba(201,168,76,0.3)', fontStyle: 'italic', letterSpacing: '0.02em' }}>
        Powered by ◆ AlphaMetric
      </div>
    </div>
  )
}

// ─── Custom dual-handle range slider ─────────────────────────────────────────
function RangeSlider({ total, start, end, onChange, miniData, primaryKey }: {
  total:      number
  start:      number
  end:        number
  onChange:   (s: number, e: number) => void
  miniData:   Record<string, unknown>[]
  primaryKey: string | null
}) {
  const trackRef  = useRef<HTMLDivElement>(null)
  const dragRef   = useRef<{ type: 'start' | 'end' | 'range'; x0: number; s0: number; e0: number } | null>(null)

  const pct   = (i: number) => total <= 1 ? 0 : (i / (total - 1)) * 100
  const toIdx = (f: number) => Math.round(Math.max(0, Math.min(1, f)) * (total - 1))

  const onDown = (e: React.PointerEvent, type: 'start' | 'end' | 'range') => {
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    dragRef.current = { type, x0: e.clientX, s0: start, e0: end }
  }

  const onMove = (e: React.PointerEvent) => {
    const d = dragRef.current
    if (!d) return
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect) return
    const di = Math.round(((e.clientX - d.x0) / rect.width) * (total - 1))
    if (d.type === 'start') {
      onChange(Math.max(0, Math.min(d.s0 + di, d.e0 - 1)), d.e0)
    } else if (d.type === 'end') {
      onChange(d.s0, Math.max(d.s0 + 1, Math.min(d.e0 + di, total - 1)))
    } else {
      const size = d.e0 - d.s0
      let ns = d.s0 + di, ne = d.e0 + di
      if (ns < 0) { ns = 0; ne = size }
      if (ne >= total) { ne = total - 1; ns = ne - size }
      onChange(ns, ne)
    }
  }

  const onUp = () => { dragRef.current = null }

  const vals  = primaryKey ? miniData.map(d => num(d[primaryKey])) : []
  const valid = vals.filter((v): v is number => v != null)
  const minV  = valid.length ? Math.min(...valid) : 0
  const rng   = valid.length ? (Math.max(...valid) - minV) || 1 : 1

  const startLbl = (miniData[start]?._lbl as string) ?? ''
  const endLbl   = (miniData[end]?._lbl   as string) ?? ''

  return (
    <div style={{ padding: '0 20px 14px', userSelect: 'none', touchAction: 'none', background: '#080A0E' }}>
      <div ref={trackRef} style={{ position: 'relative', height: 44 }}
        onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp}>

        {/* Mini bars */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 14,
          display: 'flex', alignItems: 'flex-end', gap: 1 }}>
          {miniData.map((d, i) => {
            const v = primaryKey ? num(d[primaryKey]) : null
            const h = v != null ? Math.max(3, ((v - minV) / rng) * 100) : 3
            return (
              <div key={i} style={{
                flex: 1, height: `${h}%`, borderRadius: '1px 1px 0 0',
                background: (i >= start && i <= end) ? 'rgba(201,168,76,0.4)' : 'rgba(255,255,255,0.07)',
              }} />
            )
          })}
        </div>

        {/* Dim overlay outside selection */}
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 14,
          width: `${pct(start)}%`, background: 'rgba(8,10,14,0.6)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', right: 0, top: 0, bottom: 14,
          width: `${100 - pct(end)}%`, background: 'rgba(8,10,14,0.6)', pointerEvents: 'none' }} />

        {/* Drag-to-scroll on active range */}
        <div style={{
          position: 'absolute', top: 0, bottom: 14,
          left: `${pct(start)}%`, width: `${pct(end) - pct(start)}%`,
          cursor: 'grab',
        }} onPointerDown={e => onDown(e, 'range')} />

        {/* Track line */}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 6,
          height: 2, background: 'rgba(255,255,255,0.1)', borderRadius: 1 }}>
          <div style={{
            position: 'absolute',
            left: `${pct(start)}%`,
            width: `${pct(end) - pct(start)}%`,
            top: 0, bottom: 0,
            background: GOLD, borderRadius: 1,
          }} />
        </div>

        {/* Left handle */}
        <div style={{
          position: 'absolute', bottom: 1, zIndex: 4,
          left: `${pct(start)}%`, transform: 'translateX(-50%)',
          width: 13, height: 13,
          background: '#0C0F15', border: `2px solid ${GOLD}`, borderRadius: '50%',
          cursor: 'ew-resize',
          boxShadow: `0 0 0 1.5px #080A0E, 0 0 8px rgba(201,168,76,0.5)`,
        }} onPointerDown={e => onDown(e, 'start')} />

        {/* Right handle */}
        <div style={{
          position: 'absolute', bottom: 1, zIndex: 4,
          left: `${pct(end)}%`, transform: 'translateX(-50%)',
          width: 13, height: 13,
          background: '#0C0F15', border: `2px solid ${GOLD}`, borderRadius: '50%',
          cursor: 'ew-resize',
          boxShadow: `0 0 0 1.5px #080A0E, 0 0 8px rgba(201,168,76,0.5)`,
        }} onPointerDown={e => onDown(e, 'end')} />
      </div>

      {/* Date labels */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
        <span style={{ fontSize: 9, color: 'rgba(201,168,76,0.6)', fontFamily: 'monospace' }}>{startLbl}</span>
        <span style={{ fontSize: 9, color: 'rgba(201,168,76,0.6)', fontFamily: 'monospace' }}>{endLbl}</span>
      </div>
    </div>
  )
}

// ─── Chart Panel (chart + range slider + legend/stats) ───────────────────────
function ChartPanel({ cols, selectedKeys, keyLabels, keyFmts, chartTypes, setMetricChartType, onDeselect, onClearAll, period }: {
  cols:               DataRow[]
  selectedKeys:       string[]
  keyLabels:          Record<string, string>
  keyFmts:            Record<string, RowDef['fmt']>
  chartTypes:         Record<string, ChartType>
  setMetricChartType: (key: string, type: ChartType) => void
  onDeselect:         (key: string) => void
  onClearAll:         () => void
  period:             Period
}) {
  // ── ALL hooks before any early return ────────────────────────────────────
  const chartRef   = useRef<HTMLDivElement>(null)
  const STAT_COLS  = ['CAGR','Total Chg','Average','Median','Low','High','Latest'] as const

  const ordered = useMemo(() => {
    const all = [...cols].reverse()
    if (!selectedKeys.length) return all
    let s = 0
    while (s < all.length && selectedKeys.every(k => num(all[s][k]) == null)) s++
    return s > 0 ? all.slice(s) : all
  }, [cols, selectedKeys])

  const N = ordered.length

  const defaultBrushStart = useMemo(
    () => (period === 'annual' ? 0 : Math.max(0, N - 40)),
    [N, period]
  )

  const [brushRange, setBrushRange] = useState<{ start: number; end: number } | null>(null)
  useEffect(() => { setBrushRange(null) }, [cols, selectedKeys, period])

  const effStart = brushRange?.start ?? defaultBrushStart
  const effEnd   = brushRange?.end   ?? (N - 1)

  // Pre-sliced chart data passed directly to the chart (zoomed view)
  const chartData = useMemo(() => {
    return ordered.slice(effStart, effEnd + 1).map(row => {
      const entry: Record<string, unknown> = { _lbl: periodLabel(row, period) }
      for (const k of selectedKeys) entry[k] = num(row[k])
      return entry
    })
  }, [ordered, effStart, effEnd, selectedKeys, period])

  // Full data for slider mini-bar background
  const miniData = useMemo(() => {
    const pk = selectedKeys[0] ?? null
    return ordered.map(row => {
      const entry: Record<string, unknown> = { _lbl: periodLabel(row, period) }
      if (pk) entry[pk] = num(row[pk])
      return entry
    })
  }, [ordered, selectedKeys, period])

  // Visible slice (newest-first) for reactive stats
  const filteredCols = useMemo(
    () => ordered.slice(effStart, effEnd + 1).reverse(),
    [ordered, effStart, effEnd]
  )

  // ── Early return AFTER all hooks ──────────────────────────────────────────
  if (!selectedKeys.length) return null

  const gold     = 'var(--gold)'
  const gridCols = `minmax(240px,1fr) repeat(${STAT_COLS.length}, 80px)`

  function handleDownload() {
    const div = chartRef.current
    if (!div) return
    const svg = div.querySelector('svg')
    if (!svg) return
    const serializer = new XMLSerializer()
    const svgStr = serializer.serializeToString(svg)
    const blob = new Blob([svgStr], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'alphametric-chart.svg'
    a.click()
    URL.revokeObjectURL(url)
  }

  function statVal(stats: MetricStats | null, col: typeof STAT_COLS[number], fmt: RowDef['fmt']): string {
    if (!stats) return '—'
    switch (col) {
      case 'CAGR':      return stats.cagr     != null ? `${(stats.cagr * 100).toFixed(1)}%`     : '—'
      case 'Total Chg': return stats.totalChg != null ? `${(stats.totalChg * 100).toFixed(1)}%` : '—'
      case 'Average':   return fmtAxis(stats.avg,    fmt)
      case 'Median':    return fmtAxis(stats.median, fmt)
      case 'Low':       return fmtAxis(stats.low,    fmt)
      case 'High':      return fmtAxis(stats.high,   fmt)
      case 'Latest':    return fmtAxis(stats.latest, fmt)
    }
  }

  function statColor(stats: MetricStats | null, col: typeof STAT_COLS[number]): string {
    if (!stats) return 'var(--text-faint)'
    if (col === 'CAGR' || col === 'Total Chg') {
      const v = col === 'CAGR' ? stats.cagr : stats.totalChg
      if (v == null) return 'var(--text-faint)'
      return v >= 0 ? 'var(--green)' : 'var(--red)'
    }
    return 'var(--text-dim)'
  }

  return (
    <div className="card mb-4 overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 pt-3 pb-2" style={{ borderBottom: '1px solid var(--border-dim)' }}>
        <span className="text-[11px] font-semibold" style={{ color: 'var(--text-dim)' }}>
          {selectedKeys.length} metric{selectedKeys.length !== 1 ? 's' : ''} selected
        </span>
        <div className="flex-1" />
        <button onClick={handleDownload}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[10px] font-medium transition-all"
          style={{ background: 'var(--surface2)', color: 'var(--text-dim)', border: '1px solid var(--border-dim)' }}>
          <svg width={11} height={11} viewBox="0 0 11 11" fill="none">
            <path d="M5.5 1v6M2.5 5l3 3 3-3M1 9h9" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Download
        </button>
        <button onClick={onClearAll}
          className="px-2 py-1 rounded text-[10px] transition-colors"
          style={{ color: 'var(--text-faint)', background: 'var(--surface2)' }}>
          Clear all
        </button>
      </div>

      {/* Chart — receives pre-sliced data only */}
      <FinancialsChart
        chartData={chartData}
        selectedKeys={selectedKeys}
        keyFmts={keyFmts}
        keyLabels={keyLabels}
        chartTypes={chartTypes}
        chartRef={chartRef}
      />

      {/* Custom range slider */}
      {N > 1 && (
        <RangeSlider
          total={N}
          start={effStart}
          end={effEnd}
          onChange={(s, e) => setBrushRange({ start: s, end: e })}
          miniData={miniData}
          primaryKey={selectedKeys[0] ?? null}
        />
      )}

      {/* Legend + stats (reactive to slider window via filteredCols) */}
      <div style={{ borderTop: '1px solid var(--border-dim)', padding: '10px 16px 12px' }}>
        <div className="grid mb-1" style={{ gridTemplateColumns: gridCols }}>
          <span className="text-[9px] uppercase tracking-[2px]" style={{ color: gold }}>Legend</span>
          {STAT_COLS.map(c => (
            <span key={c} className="text-right text-[9px] uppercase tracking-wide" style={{ color: 'var(--text-faint)' }}>{c}</span>
          ))}
        </div>
        {selectedKeys.map((key, ki) => {
          const fmt   = keyFmts[key] ?? 'dollar'
          const vals  = filteredCols.map(r => num(r[key]))
          const stats = computeStats(vals, period)
          const color = selectedKeys.length === 1 ? GOLD : MULTI_COLORS[ki % MULTI_COLORS.length]
          const ct    = chartTypes[key] ?? 'bar'
          return (
            <div key={key} className="grid items-center py-1.5"
              style={{ gridTemplateColumns: gridCols, borderTop: ki > 0 ? '1px solid rgba(255,255,255,0.04)' : undefined }}>
              <div className="flex items-center gap-2 min-w-0">
                <span style={{ width: 10, height: 10, borderRadius: 2, background: color, flexShrink: 0, display: 'inline-block' }} />
                <span className="text-[11px] truncate" style={{ color: 'var(--text-dim)', maxWidth: 110 }}>{keyLabels[key] ?? key}</span>
                <div className="flex gap-px shrink-0 ml-1" style={{ padding: 2, borderRadius: 5, background: 'var(--surface2)' }}>
                  {([['bar', <BarIcon key="b" />], ['stacked', <StackedIcon key="s" />], ['line', <LineIcon key="l" />]] as [ChartType, React.ReactNode][]).map(([type, icon]) => (
                    <button key={type} onClick={() => setMetricChartType(key, type)}
                      title={type === 'stacked' ? 'Stacked' : type === 'bar' ? 'Bar' : 'Line'}
                      className="rounded flex items-center justify-center transition-all"
                      style={{
                        width: 22, height: 18, padding: 0,
                        background: ct === type ? 'rgba(217,178,106,0.22)' : 'transparent',
                        color:      ct === type ? gold : 'rgba(255,255,255,0.3)',
                      }}>
                      {icon}
                    </button>
                  ))}
                </div>
                <button onClick={() => onDeselect(key)}
                  className="ml-auto text-[10px] px-1 rounded hover:opacity-100 opacity-40 transition-opacity shrink-0"
                  style={{ color: 'var(--text-faint)' }}>✕</button>
              </div>
              {STAT_COLS.map(c => (
                <span key={c} className="text-right font-mono text-[11px]" style={{ color: statColor(stats, c) }}>
                  {statVal(stats, c, fmt)}
                </span>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────
const TABS: { id: Tab; label: string }[] = [
  { id: 'income',   label: 'Income Statement' },
  { id: 'balance',  label: 'Balance Sheet' },
  { id: 'cashflow', label: 'Cash Flow' },
  { id: 'metrics',  label: 'Metrics & Ratios' },
  { id: 'kpis',     label: 'KPIs & Segments' },
]

const TAB_TYPE: Record<Tab, string> = {
  income:   'income-statement',
  balance:  'balance-sheet-statement',
  cashflow: 'cash-flow-statement',
  metrics:  'ratios',
  kpis:     'kpis',
}

// Static sections per tab; KPI tab is fully dynamic (segments only)
const TAB_SECTIONS: Record<Tab, Section[]> = {
  income:   INCOME,
  balance:  BALANCE,
  cashflow: CASHFLOW,
  metrics:  METRICS,
  kpis:     [],
}

const LIMITS: Record<Period, string> = { annual: '60', quarter: '160', ttm: '168' }

// ─── Rolling TTM computation ───────────────────────────────────────────────────
const TTM_SUM_INCOME = [
  'revenue','costOfRevenue','grossProfit',
  'researchAndDevelopmentExpenses','generalAndAdministrativeExpenses',
  'sellingAndMarketingExpenses','sellingGeneralAndAdministrativeExpenses',
  'otherExpenses','operatingExpenses','costAndExpenses','operatingIncome',
  'ebitda','ebit','depreciationAndAmortization',
  'interestIncome','interestExpense','netInterestIncome',
  'nonOperatingIncomeExcludingInterest','totalOtherIncomeExpensesNet',
  'incomeBeforeTax','incomeTaxExpense',
  'netIncomeFromContinuingOperations','netIncomeFromDiscontinuedOperations',
  'otherAdjustmentsToNetIncome','netIncomeDeductions','netIncome','bottomLineNetIncome',
  'eps','epsDiluted',
]
const TTM_SNAP_INCOME = ['weightedAverageShsOut','weightedAverageShsOutDil']

const TTM_SUM_CF = [
  'netIncome','depreciationAndAmortization','deferredIncomeTax','stockBasedCompensation',
  'changeInWorkingCapital','accountsReceivables','inventory','accountsPayables',
  'otherWorkingCapital','otherNonCashItems','operatingCashFlow',
  'capitalExpenditure','freeCashFlow','acquisitionsNet','purchasesOfInvestments',
  'salesMaturitiesOfInvestments','otherInvestingActivities','netCashProvidedByInvestingActivities',
  'netDebtIssuance','longTermNetDebtIssuance','shortTermNetDebtIssuance',
  'netStockIssuance','commonStockIssuance','commonStockRepurchased','netCommonStockIssuance',
  'netPreferredStockIssuance','netDividendsPaid','commonDividendsPaid','preferredDividendsPaid',
  'otherFinancingActivities','netCashProvidedByFinancingActivities',
  'effectOfForexChangesOnCash','netChangeInCash','incomeTaxesPaid','interestPaid',
]
const TTM_SNAP_CF = ['cashAtBeginningOfPeriod','cashAtEndOfPeriod']

function computeRollingTTM(rows: DataRow[], tab: Tab): DataRow[] {
  if (!rows.length) return []
  // Balance sheet: snapshot per quarter, no summing
  if (tab === 'balance' || tab === 'metrics' || tab === 'kpis') return rows
  const sumKeys  = tab === 'cashflow' ? TTM_SUM_CF      : TTM_SUM_INCOME
  const snapKeys = tab === 'cashflow' ? TTM_SNAP_CF     : TTM_SNAP_INCOME
  const result: DataRow[] = []
  for (let i = 0; i <= rows.length - 4; i++) {
    const w = [rows[i], rows[i+1], rows[i+2], rows[i+3]]
    const ttmRow: DataRow = { ...rows[i] }
    for (const key of sumKeys) {
      const vals = w.map(r => num(r[key])).filter((v): v is number => v != null)
      ttmRow[key] = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) : null
    }
    for (const key of snapKeys) ttmRow[key] = num(rows[i][key])
    result.push(ttmRow)
  }
  return result
}

export default function FinancialsClient({ symbol }: { symbol: string }) {
  const [tab,          setTab]          = useState<Tab>('income')
  const [period,       setPeriod]       = useState<Period>('annual')
  const [chgMode,      setChgMode]      = useState<ChgMode>('yoy')
  const [showChg,      setShowChg]      = useState(true)
  const [data,         setData]         = useState<DataRow[]>([])
  const [loading,      setLoading]      = useState(true)
  const [loadingMore,  setLoadingMore]  = useState(false)
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [chartTypes,   setChartTypes]   = useState<Record<string, ChartType>>({})
  // Cache processed cols per `${tab}-${period}` so cross-tab metrics share the chart
  const [tabColsCache, setTabColsCache] = useState<Record<string, DataRow[]>>({})
  // Dynamic segment keys from /api/kpis (product: iPhone/Mac…, geo: Americas/Europe…)
  const [kpiSegmentKeys, setKpiSegmentKeys] = useState<{ product: string[]; geo: string[] }>({ product: [], geo: [] })
  // Tracks which collapsible section headings are collapsed (KPI segment groups)
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set())

  const leftBodyRef  = useRef<HTMLTableSectionElement>(null)
  const rightBodyRef = useRef<HTMLTableSectionElement>(null)

  // Clear cache + segment keys + collapsed state when the symbol changes (new stock)
  useEffect(() => {
    setTabColsCache({})
    setKpiSegmentKeys({ product: [], geo: [] })
    setCollapsedSections(new Set())
  }, [symbol])

  useEffect(() => {
    setLoading(true)
    setLoadingMore(false)
    setData([])
    const apiPeriod  = period === 'ttm' ? 'quarter' : period
    const fullLimit  = LIMITS[period]
    const quickLimit = '20'
    let cancelled    = false

    // Metrics & KPI tabs both use the combined kpis endpoint (key-metrics + ratios + growth + segments)
    const isKpi = tab === 'kpis' || tab === 'metrics'
    const base  = isKpi
      ? `/api/kpis?symbol=${symbol}&period=${apiPeriod}`
      : `/api/financials?symbol=${symbol}&type=${TAB_TYPE[tab]}&period=${apiPeriod}`

    // Extract rows + optional segment keys from either response format
    function parseResponse(d: unknown): DataRow[] {
      if (Array.isArray(d)) return d as DataRow[]
      if (d && typeof d === 'object' && 'rows' in d) {
        const o = d as { rows: DataRow[]; productSegKeys?: string[]; geoSegKeys?: string[] }
        if (!cancelled && (o.productSegKeys?.length || o.geoSegKeys?.length)) {
          setKpiSegmentKeys({
            product: o.productSegKeys ?? [],
            geo:     o.geoSegKeys     ?? [],
          })
        }
        return o.rows ?? []
      }
      return []
    }

    // Phase 1 — fast paint with most recent 20 periods
    fetch(`${base}&limit=${quickLimit}`)
      .then(r => r.json())
      .then(quick => {
        if (cancelled) return
        setData(parseResponse(quick))
        setLoading(false)
        if (parseInt(fullLimit) <= parseInt(quickLimit)) return
        setLoadingMore(true)
        fetch(`${base}&limit=${fullLimit}`)
          .then(r => r.json())
          .then(full => { if (!cancelled) setData(parseResponse(full)) })
          .catch(() => {})
          .finally(() => { if (!cancelled) setLoadingMore(false) })
      })
      .catch(() => { if (!cancelled) { setData([]); setLoading(false) } })

    return () => { cancelled = true }
  }, [symbol, tab, period])

  const cols = useMemo(
    () => period === 'ttm' ? computeRollingTTM(data, tab) : data,
    [data, period, tab]
  )

  // Populate cache whenever the current tab's cols are freshly computed
  useEffect(() => {
    if (!loading && cols.length > 0) {
      setTabColsCache(prev => {
        const k = `${tab}-${period}`
        if (prev[k]?.length === cols.length) return prev
        return { ...prev, [k]: cols }
      })
    }
  }, [cols, loading, tab, period])

  // Dynamic KPI sections: only segment groups (collapsible), filtered to companies that report them
  const kpiSections = useMemo((): Section[] => {
    const result: Section[] = []
    if (kpiSegmentKeys.product.length > 0) {
      result.push({
        heading: 'Product Segments',
        collapsible: true,
        rows: kpiSegmentKeys.product.map(k => ({ label: cleanSegLabel(k), key: k, fmt: 'dollar' as const })),
      })
    }
    if (kpiSegmentKeys.geo.length > 0) {
      result.push({
        heading: 'Geographic Segments',
        collapsible: true,
        rows: kpiSegmentKeys.geo.map(k => ({ label: cleanSegLabel(k), key: k, fmt: 'dollar' as const })),
      })
    }
    return result
  }, [kpiSegmentKeys])

  const sections = tab === 'kpis' ? kpiSections : TAB_SECTIONS[tab]

  // Sync row heights between the two panels after each render so rows align across both panels
  useLayoutEffect(() => {
    const l = leftBodyRef.current
    const r = rightBodyRef.current
    if (!l || !r) return
    Array.from(l.rows).forEach(tr => (tr.style.height = ''))
    Array.from(r.rows).forEach(tr => (tr.style.height = ''))
    const len = Math.min(l.rows.length, r.rows.length)
    for (let i = 0; i < len; i++) {
      const h = Math.max(l.rows[i].getBoundingClientRect().height, r.rows[i].getBoundingClientRect().height)
      l.rows[i].style.height = `${h}px`
      r.rows[i].style.height = `${h}px`
    }
  }, [cols, loading, selectedKeys, period, collapsedSections])

  // Label + fmt maps covering ALL tabs including dynamic KPI segment keys
  const allKeyLabels = useMemo(() => {
    const m: Record<string, string> = {}
    for (const sects of Object.values(TAB_SECTIONS))
      for (const s of sects) for (const r of s.rows) m[r.key] = r.label
    // Dynamic segment keys — label is the key itself (e.g., "iPhone", "Americas")
    for (const k of [...kpiSegmentKeys.product, ...kpiSegmentKeys.geo]) m[k] = k
    return m
  }, [kpiSegmentKeys])

  const allKeyFmts = useMemo(() => {
    const m: Record<string, RowDef['fmt']> = {}
    for (const sects of Object.values(TAB_SECTIONS))
      for (const s of sects) for (const r of s.rows) m[r.key] = r.fmt
    // Segment revenue keys are always dollar-formatted
    for (const k of [...kpiSegmentKeys.product, ...kpiSegmentKeys.geo]) m[k] = 'dollar'
    return m
  }, [kpiSegmentKeys])

  const selectedArr = useMemo(() => Array.from(selectedKeys), [selectedKeys])

  const setMetricChartType = (key: string, type: ChartType) =>
    setChartTypes(prev => ({ ...prev, [key]: type }))

  const toggleSection = (heading: string) => {
    setCollapsedSections(prev => {
      const next = new Set(prev)
      if (next.has(heading)) next.delete(heading)
      else next.add(heading)
      return next
    })
  }

  const toggleKey = (key: string) => {
    setSelectedKeys(prev => {
      const next = new Set(prev)
      if (next.has(key)) {
        next.delete(key)
        setChartTypes(ct => { const c = { ...ct }; delete c[key]; return c })
      } else {
        next.add(key)
        // Auto-set non-dollar metrics to line so they render cleanly over bar charts
        const fmt = allKeyFmts[key] ?? 'dollar'
        if (fmt !== 'dollar' && fmt !== 'eps' && fmt !== 'shares') {
          setChartTypes(ct => ({ ...ct, [key]: 'line' }))
        }
      }
      return next
    })
  }

  // Cross-tab chart data: merge all cached tab cols by date so every selected
  // metric (regardless of which tab it came from) lands on the same chart row
  const chartCols = useMemo(() => {
    const allCached = Object.entries(tabColsCache)
      .filter(([k]) => k.endsWith(`-${period}`))
      .map(([, rows]) => rows)
    if (!allCached.length) return cols

    const merged = new Map<string, DataRow>()
    for (const rows of allCached) {
      for (const row of rows) {
        const k = String(row.date ?? '')
        if (!k) continue
        merged.set(k, { ...(merged.get(k) ?? {}), ...row })
      }
    }
    return merged.size > 0
      ? Array.from(merged.values()).sort((a, b) =>
          String(b.date ?? '').localeCompare(String(a.date ?? '')))
      : cols
  }, [tabColsCache, period, cols])

  const getChg = (key: string, i: number): number | null => {
    if (!showChg) return null
    if (num(cols[i]?.[key]) == null) return null
    // TTM periods are 1 quarter apart; YoY = 4 cols, QoQ = 1 col
    if (period === 'annual') return pctChange(cols[i]?.[key], cols[i + 1]?.[key])
    if (chgMode === 'qoq')   return pctChange(cols[i]?.[key], cols[i + 1]?.[key])
    return pctChange(cols[i]?.[key], cols[i + 4]?.[key])
  }

  const sparkValues = (key: string) => data.map(d => num(d[key]))

  return (
    <AppShell symbol={symbol}>
      <div className="max-w-full">
        {/* Page header */}
        <div className="mb-6">
          <div className="text-[9px] uppercase tracking-[2px] mb-1" style={{ color: 'var(--gold)' }}>{symbol}</div>
          <h1 className="font-serif text-3xl">Financial Statements</h1>
        </div>

        {/* Controls bar */}
        <div className="flex flex-wrap items-center gap-3 mb-5">
          {/* Statement tabs */}
          <div className="flex gap-1 p-1 rounded-lg" style={{ background: 'var(--surface2)' }}>
            {TABS.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className="px-3 py-1.5 rounded-md text-[12px] font-medium transition-all"
                style={{
                  background: tab === t.id ? 'var(--gold)' : 'transparent',
                  color:      tab === t.id ? '#000' : 'var(--text-faint)',
                }}>
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1" />

          {/* Period toggle */}
          <div className="flex gap-1 p-1 rounded-lg" style={{ background: 'var(--surface2)' }}>
            {(['annual', 'quarter', 'ttm'] as Period[]).map(p => (
              <button key={p} onClick={() => setPeriod(p)}
                className="px-3 py-1.5 rounded-md text-[11px] font-medium uppercase tracking-wide transition-all"
                style={{
                  background: period === p ? 'rgba(217,178,106,0.15)' : 'transparent',
                  color:      period === p ? 'var(--gold)' : 'var(--text-faint)',
                  border:     period === p ? '1px solid rgba(217,178,106,0.3)' : '1px solid transparent',
                }}>
                {p === 'quarter' ? 'QoQ' : p === 'annual' ? 'Annual' : 'TTM'}
              </button>
            ))}
          </div>

          {/* % Change toggle */}
          <button onClick={() => setShowChg(v => !v)}
            className="px-3 py-1.5 rounded-md text-[11px] font-medium transition-all"
            style={{
              background: showChg ? 'rgba(217,178,106,0.1)' : 'var(--surface2)',
              color:      showChg ? 'var(--gold)' : 'var(--text-faint)',
              border:     showChg ? '1px solid rgba(217,178,106,0.25)' : '1px solid var(--border-dim)',
            }}>
            % Change
          </button>

          {/* QoQ / YoY */}
          {(period === 'quarter' || period === 'ttm') && showChg && (
            <div className="flex gap-0.5 p-0.5 rounded-md" style={{ background: 'var(--surface2)' }}>
              {(['qoq', 'yoy'] as ChgMode[]).map(m => (
                <button key={m} onClick={() => setChgMode(m)}
                  className="px-2.5 py-1 rounded text-[10px] font-semibold uppercase tracking-wider transition-all"
                  style={{
                    background: chgMode === m ? 'rgba(217,178,106,0.2)' : 'transparent',
                    color:      chgMode === m ? 'var(--gold)' : 'var(--text-faint)',
                  }}>
                  {m}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Background history-load indicator */}
        {loadingMore && tab !== 'kpis' && (
          <div className="flex items-center gap-2 mb-3 px-1" style={{ color: 'var(--text-faint)', fontSize: 11 }}>
            <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%',
              border: '1.5px solid var(--gold)', borderTopColor: 'transparent',
              animation: 'spin 0.8s linear infinite' }} />
            Loading full history…
          </div>
        )}

        {/* Chart panel — cross-tab: uses merged chartCols + all-tab label/fmt maps */}
        {!loading && (
          <ChartPanel
            cols={chartCols}
            selectedKeys={selectedArr}
            keyLabels={allKeyLabels}
            keyFmts={allKeyFmts}
            chartTypes={chartTypes}
            setMetricChartType={setMetricChartType}
            onDeselect={toggleKey}
            onClearAll={() => { setSelectedKeys(new Set()); setChartTypes({}) }}
            period={period}
          />
        )}

        {/* KPI tab: show loading skeleton or empty state instead of orphan table */}
        {tab === 'kpis' && loading && (
          <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '40px 24px', color: 'var(--text-faint)' }}>
            <span style={{ display: 'inline-block', width: 14, height: 14, borderRadius: '50%',
              border: '2px solid var(--gold)', borderTopColor: 'transparent',
              animation: 'spin 0.8s linear infinite', flexShrink: 0 }} />
            <span style={{ fontSize: 13 }}>Loading segment data…</span>
          </div>
        )}

        {/* Table — two-panel layout: frozen left panel (labels) + scrollable right panel (data).
             Hidden for KPI tab while loading or when no segments are reported for this ticker.
             The left panel uses overflow:hidden to physically prevent scrolled year-column values
             from bleeding into the label area. */}
        {!(tab === 'kpis' && (loading || kpiSections.length === 0)) && (
        <div className="card" style={{ display: 'flex', overflow: 'clip' }}>

          {/* ── Left panel: frozen checkbox + label columns ── */}
          <div style={{ flexShrink: 0, overflow: 'hidden', borderRight: '1px solid var(--border-dim)' }}>
            <table className="border-separate" style={{ width: 224, borderSpacing: 0 }}>
              <thead>
                <tr style={{ background: 'var(--surface2)' }}>
                  <th style={{ width: 36, paddingLeft: 12, background: 'var(--surface2)', borderBottom: '1px solid var(--border-dim)' }} />
                  <th className="text-left py-2.5 text-[10px] uppercase tracking-wide font-semibold"
                    style={{ color: 'var(--text-faint)', width: 188, paddingLeft: 8, paddingRight: 12, borderBottom: '1px solid var(--border-dim)' }}>
                    Metric
                  </th>
                </tr>
              </thead>
              <tbody ref={leftBodyRef}>
                {sections.flatMap((section, si) => {
                  const headingBorder = si > 0 ? '1px solid var(--border-dim)' : undefined
                  const isCollapsed   = section.collapsible && collapsedSections.has(section.heading ?? '')

                  const headingRow = section.heading ? (
                    <tr key={`lh-${si}`}
                      style={{ background: 'rgba(217,178,106,0.03)', cursor: section.collapsible ? 'pointer' : undefined }}
                      onClick={section.collapsible ? () => toggleSection(section.heading!) : undefined}>
                      <td style={{ width: 36, borderTop: headingBorder, paddingLeft: 12, verticalAlign: 'middle' }}>
                        {section.collapsible && (
                          <svg width={8} height={8} viewBox="0 0 8 8" style={{
                            display: 'block', transition: 'transform 0.15s',
                            transform: isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)',
                            color: 'var(--gold)',
                          }}>
                            <path d="M1 2.5L4 5.5L7 2.5" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                          </svg>
                        )}
                      </td>
                      <td className="py-1.5 text-[9px] uppercase tracking-[2px] font-semibold"
                        style={{ color: 'var(--gold)', paddingLeft: 8, borderTop: headingBorder }}>
                        {section.heading}
                        {section.collapsible && (
                          <span style={{ color: 'var(--text-faint)', marginLeft: 6, fontWeight: 400, textTransform: 'none', letterSpacing: 0, fontSize: 9 }}>
                            {section.rows.length} metrics
                          </span>
                        )}
                      </td>
                    </tr>
                  ) : null

                  if (isCollapsed) return headingRow ? [headingRow] : []

                  const dataRows = section.rows.map((row, ri) => {
                    const isLast   = si === sections.length - 1 && ri === section.rows.length - 1
                    const checked  = selectedKeys.has(row.key)
                    const colorIdx = selectedArr.indexOf(row.key)
                    const dotColor = checked ? CHART_COLORS[colorIdx % CHART_COLORS.length] : undefined
                    const rowBorder = isLast ? undefined : '1px solid rgba(255,255,255,0.04)'

                    return (
                      <tr key={row.key}>
                        <td className="py-2.5 pl-3"
                          style={{ width: 36, background: 'var(--surface)', borderBottom: rowBorder }}>
                          <div className="relative flex items-center justify-center w-4 h-4">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleKey(row.key)}
                              className="w-3.5 h-3.5 rounded cursor-pointer appearance-none transition-all"
                              style={{
                                border:     `1.5px solid ${checked && dotColor ? dotColor : 'rgba(255,255,255,0.22)'}`,
                                background: checked && dotColor ? dotColor : 'transparent',
                                outline:    'none',
                              }}
                            />
                            {checked && dotColor && (
                              <svg className="absolute pointer-events-none" width={9} height={7} viewBox="0 0 9 7">
                                <polyline points="1,3.5 3.5,6 8,1" fill="none" stroke="#000" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5"
                          style={{ paddingLeft: 8 + (row.indent ?? 0) * 16, paddingRight: 12, background: 'var(--surface)', borderBottom: rowBorder }}>
                          <span className="text-[12px]" style={{ color: 'var(--text)' }}>
                            {row.label}
                          </span>
                        </td>
                      </tr>
                    )
                  })

                  return headingRow ? [headingRow, ...dataRows] : dataRows
                })}
              </tbody>
            </table>
          </div>

          {/* ── Right panel: scrollable trend + year columns ── */}
          <div style={{ flex: 1, overflowX: 'auto' }}>
            <table className="border-separate" style={{ width: '100%', minWidth: period === 'annual' ? 480 : 680, borderSpacing: 0 }}>
              <thead>
                <tr style={{ background: 'var(--surface2)' }}>
                  <th className="py-2.5 text-[10px] uppercase tracking-wide font-semibold"
                    style={{ color: 'var(--text-faint)', width: 68, paddingLeft: 8, borderBottom: '1px solid var(--border-dim)' }}>
                    Trend
                  </th>
                  {loading
                    ? Array.from({ length: period === 'annual' ? 5 : 8 }).map((_, i) => (
                        <th key={i} className="text-right py-2.5 px-4 text-[10px]" style={{ borderBottom: '1px solid var(--border-dim)' }}>
                          <div className="h-3 rounded animate-pulse ml-auto" style={{ background: 'var(--bg2)', width: 48 }} />
                        </th>
                      ))
                    : cols.map((row, i) => (
                        <th key={i} className="text-right py-2.5 px-4 text-[10px] uppercase tracking-wide font-semibold"
                          style={{ color: i === 0 ? 'var(--gold)' : 'var(--text-faint)', minWidth: 88, borderBottom: '1px solid var(--border-dim)' }}>
                          {periodLabel(row, period)}
                        </th>
                      ))
                  }
                </tr>
              </thead>
              <tbody ref={rightBodyRef}>
                {sections.flatMap((section, si) => {
                  const headingBorder = si > 0 ? '1px solid var(--border-dim)' : undefined
                  const isCollapsed   = section.collapsible && collapsedSections.has(section.heading ?? '')

                  const headingRow = section.heading ? (
                    <tr key={`rh-${si}`}
                      style={{ background: 'rgba(217,178,106,0.03)', cursor: section.collapsible ? 'pointer' : undefined }}
                      onClick={section.collapsible ? () => toggleSection(section.heading!) : undefined}>
                      <td colSpan={1 + (cols.length || 5)} style={{ borderTop: headingBorder }} />
                    </tr>
                  ) : null

                  if (isCollapsed) return headingRow ? [headingRow] : []

                  const dataRows = section.rows.map((row, ri) => {
                    const allVals = sparkValues(row.key)
                    const isLast  = si === sections.length - 1 && ri === section.rows.length - 1
                    const rowBorder = isLast ? undefined : '1px solid rgba(255,255,255,0.04)'

                    return (
                      <tr key={row.key} className="group">
                        <td className="py-2 pl-2 pr-2 group-hover:bg-white/[0.02] transition-colors"
                          style={{ verticalAlign: 'middle', borderBottom: rowBorder }}>
                          {!loading && <Sparkline values={allVals} />}
                        </td>
                        {loading
                          ? Array.from({ length: period === 'annual' ? 5 : 8 }).map((_, i) => (
                              <td key={i} className="text-right px-4 py-2.5 group-hover:bg-white/[0.02] transition-colors"
                                style={{ borderBottom: rowBorder, minWidth: 88 }}>
                                <div className="h-3 rounded animate-pulse ml-auto" style={{ background: 'var(--bg2)', width: 60 }} />
                              </td>
                            ))
                          : cols.map((colData, ci) => {
                              const raw = colData[row.key]
                              const v   = fmtVal(raw, row.fmt)
                              const chg = row.noChg ? null : getChg(row.key, ci)
                              return (
                                <td key={ci} className="text-right px-4 py-2 group-hover:bg-white/[0.02] transition-colors"
                                  style={{ verticalAlign: 'top', borderBottom: rowBorder }}>
                                  <div className="font-mono text-[12px] leading-tight"
                                    style={{ color: 'var(--text)', letterSpacing: 0, fontVariantNumeric: 'tabular-nums' }}>
                                    {v}
                                  </div>
                                  {chg != null && (
                                    <div className="text-[10px] font-mono leading-tight mt-0.5"
                                      style={{ color: chg >= 0 ? 'var(--green)' : 'var(--red)', letterSpacing: 0, fontVariantNumeric: 'tabular-nums' }}>
                                      {chg >= 0 ? '+' : ''}{chg.toFixed(1)}%
                                    </div>
                                  )}
                                </td>
                              )
                            })
                        }
                      </tr>
                    )
                  })

                  return headingRow ? [headingRow, ...dataRows] : dataRows
                })}
              </tbody>
            </table>
          </div>

        </div>
        )}

        {/* KPI tab: no segment data available */}
        {!loading && tab === 'kpis' && kpiSections.length === 0 && (
          <div className="card p-10 text-center" style={{ color: 'var(--text-faint)' }}>
            <div className="mb-3" style={{ fontSize: 28 }}>⬡</div>
            <p className="text-[13px] font-semibold mb-1" style={{ color: 'var(--text-dim)' }}>
              Institutional segment data unavailable for {symbol}
            </p>
            <p className="text-[11px]">
              FMP does not publish product or geographic revenue breakdowns for this ticker.
            </p>
            <p className="text-[11px] mt-1">
              Try AAPL, MSFT, MELI, GOOGL, or AMZN for full segment coverage.
            </p>
          </div>
        )}

        {/* Empty state for other tabs */}
        {!loading && tab !== 'kpis' && cols.length === 0 && (
          <div className="card p-10 text-center text-[13px]" style={{ color: 'var(--text-faint)' }}>
            No financial data available for {symbol}.
          </div>
        )}

        {/* Source note */}
        {!loading && (tab === 'kpis' ? kpiSections.length > 0 : cols.length > 0) && (
          <p className="mt-3 text-[10px]" style={{ color: 'var(--text-faint)' }}>
            Source: Financial Modeling Prep · Fiscal periods · All figures in USD
          </p>
        )}
      </div>
    </AppShell>
  )
}

import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Merge Tailwind classes safely */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Format large numbers: 1234567 → "$1.23M" */
export function fmtMoney(n: number, decimals = 2): string {
  if (!n && n !== 0) return '—'
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(decimals)}T`
  if (abs >= 1e9)  return `${sign}$${(abs / 1e9).toFixed(decimals)}B`
  if (abs >= 1e6)  return `${sign}$${(abs / 1e6).toFixed(decimals)}M`
  if (abs >= 1e3)  return `${sign}$${(abs / 1e3).toFixed(1)}K`
  return `${sign}$${abs.toFixed(2)}`
}

/** Format percent with sign: 0.1234 → "+12.34%" */
export function fmtPct(n: number, decimals = 2): string {
  if (!n && n !== 0) return '—'
  return `${n >= 0 ? '+' : ''}${(n * 100).toFixed(decimals)}%`
}

/** Format percent from raw value: 12.34 → "+12.34%" */
export function fmtPctRaw(n: number, decimals = 1): string {
  if (!n && n !== 0) return '—'
  return `${n >= 0 ? '+' : ''}${n.toFixed(decimals)}%`
}

/** Format multiple: 29.4 → "29.4x" */
export function fmtMultiple(n: number, decimals = 1): string {
  if (!n && n !== 0) return '—'
  return `${n.toFixed(decimals)}x`
}

/** Color class based on positive/negative */
export function colorClass(n: number, invert = false): string {
  const pos = invert ? n < 0 : n > 0
  if (pos) return 'text-green-400'
  if (n < 0) return invert ? 'text-green-400' : 'text-red-400'
  return 'text-gray-400'
}

/** Clamp a number between min and max */
export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n))

/** Linear interpolation */
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Debounce */
export function debounce<T extends (...args: unknown[]) => void>(fn: T, ms: number): T {
  let timer: ReturnType<typeof setTimeout>
  return ((...args: unknown[]) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), ms)
  }) as T
}

/** Relative time: "2 hours ago" */
export function relativeTime(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date
  const diff = (Date.now() - d.getTime()) / 1000
  if (diff < 60)    return 'just now'
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  if (diff < 604800)return `${Math.floor(diff / 86400)}d ago`
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** Build the FMP prompt context string from financial data */
export function buildStockContext(data: {
  symbol: string
  quote?: { price: number; changePercentage: number; marketCap: number; pe?: number; eps?: number }
  income?: Array<{ revenue: number; netIncome: number; ebitda: number; grossProfit: number }>
  cashflow?: Array<{ freeCashFlow: number; operatingCashFlow: number; capitalExpenditure: number }>
  balance?: Array<{ cashAndShortTermInvestments: number; totalDebt: number; totalEquity: number }>
  metrics?: Array<{ peRatio: number; evToFreeCashFlow: number; returnOnEquity: number; netProfitMargin: number; freeCashFlowYield: number }>
}): string {
  const { symbol, quote, income, cashflow, balance, metrics } = data
  const q = quote
  const i0 = income?.[0]
  const i1 = income?.[1]
  const cf = cashflow?.[0]
  const b  = balance?.[0]
  const m  = metrics?.[0]

  const revenueGrowth = i0 && i1 ? ((i0.revenue - i1.revenue) / Math.abs(i1.revenue) * 100).toFixed(1) : 'N/A'

  return [
    `Symbol: ${symbol}`,
    q  && `Current price: $${q.price.toFixed(2)} (${q.changePercentage >= 0 ? '+' : ''}${q.changePercentage.toFixed(2)}% today)`,
    q  && `Market cap: ${fmtMoney(q.marketCap)}${q.pe != null ? ` | P/E: ${q.pe.toFixed(1)}x` : ''}${q.eps != null ? ` | EPS: $${q.eps.toFixed(2)}` : ''}`,
    i0 && `Revenue (TTM): ${fmtMoney(i0.revenue)} | YoY growth: ${revenueGrowth}%`,
    i0 && `Gross profit: ${fmtMoney(i0.grossProfit)} | EBITDA: ${fmtMoney(i0.ebitda)} | Net income: ${fmtMoney(i0.netIncome)}`,
    cf && `Operating cash flow: ${fmtMoney(cf.operatingCashFlow)} | CapEx: ${fmtMoney(cf.capitalExpenditure)} | FCF: ${fmtMoney(cf.freeCashFlow)}`,
    b  && `Cash: ${fmtMoney(b.cashAndShortTermInvestments)} | Total debt: ${fmtMoney(b.totalDebt)} | Net cash: ${fmtMoney(b.cashAndShortTermInvestments - b.totalDebt)}`,
    m  && `EV/FCF: ${m.evToFreeCashFlow?.toFixed(1)}x | ROE: ${(m.returnOnEquity * 100).toFixed(1)}% | Net margin: ${(m.netProfitMargin * 100).toFixed(1)}% | FCF yield: ${(m.freeCashFlowYield * 100).toFixed(2)}%`,
  ].filter(Boolean).join('\n')
}
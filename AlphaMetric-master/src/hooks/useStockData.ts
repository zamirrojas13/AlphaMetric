import useSWR from 'swr'
import type { CompanyProfile, StockQuote, IncomeStatement, CashFlowStatement, BalanceSheet, KeyMetrics } from '@/lib/fmp'

const fetcher = (url: string) => fetch(url).then(r => r.json())

export interface FullStockData {
  quote:    StockQuote
  profile:  CompanyProfile
  income:   IncomeStatement[]
  balance:  BalanceSheet[]
  cashflow: CashFlowStatement[]
  metrics:  KeyMetrics[]
  targets:  Array<{ priceTarget: number; analystCompany: string; publishedDate: string }>
}

export function useStockData(symbol: string) {
  const { data, error, isLoading } = useSWR<FullStockData>(
    symbol ? `/api/stock/${symbol}` : null,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 60_000 }
  )
  return { data, error, isLoading }
}

export function useQuote(symbol: string) {
  const { data, error, isLoading } = useSWR<FullStockData>(
    symbol ? `/api/stock/${symbol}` : null,
    fetcher,
    { refreshInterval: 30_000 } // refresh every 30s during market hours
  )
  return { quote: data?.quote, error, isLoading }
}
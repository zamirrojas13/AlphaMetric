import { Metadata } from 'next'
import FinancialsClient from './FinancialsClient'

interface Props { params: Promise<{ symbol: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { symbol } = await params
  return { title: `${symbol.toUpperCase()} — Financials | AlphaMetric` }
}

export default async function FinancialsPage({ params }: Props) {
  const { symbol } = await params
  return <FinancialsClient symbol={symbol.toUpperCase()} />
}

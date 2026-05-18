import { NextRequest, NextResponse } from 'next/server'
import { getFullStockData } from '@/lib/fmp'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ symbol: string }> }
) {
  const { symbol } = await params
  try {
    const data = await getFullStockData(symbol.toUpperCase())
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to fetch stock data'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
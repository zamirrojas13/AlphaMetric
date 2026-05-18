import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const sym    = req.nextUrl.searchParams.get('symbol')
  const type   = req.nextUrl.searchParams.get('type') || 'income-statement'
  const period = req.nextUrl.searchParams.get('period') || 'annual'
  const limit  = req.nextUrl.searchParams.get('limit') || '30'

  if (!sym) return NextResponse.json([])

  try {
    const key = process.env.FMP_API_KEY
    const res = await fetch(
      `https://financialmodelingprep.com/stable/${type}?symbol=${sym}&period=${period}&limit=${limit}&apikey=${key}`
    )
    const data = await res.json()
    return NextResponse.json(Array.isArray(data) ? data : [])
  } catch {
    return NextResponse.json([])
  }
}
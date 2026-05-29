/**
 * GET /api/radar-history?symbols=NVDA,META&quarter=Q2_2024
 *
 * Returns real historical prices for each symbol:
 *  - priceThen: split-adjusted close on the quarter-end date (nearest trading day)
 *  - priceNow:  most recent adjusted close
 *  - returnPct: (priceNow - priceThen) / priceThen * 100
 *
 * Uses Yahoo Finance chart API — no API key required.
 */

import { NextRequest, NextResponse } from 'next/server'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

/** Quarter key → calendar end date (last day of that quarter). */
function quarterEndDate(key: string): Date | null {
  const m = key.match(/^Q(\d)_(\d{4})$/)
  if (!m) return null
  const q = parseInt(m[1]), year = parseInt(m[2])
  const monthEnd = q === 1 ? 2 : q === 2 ? 5 : q === 3 ? 8 : 11  // 0-indexed month of last month
  // Last day of that month
  const d = new Date(year, monthEnd + 1, 0)  // day 0 of next month = last day of this month
  return d
}

interface PriceRow {
  symbol: string
  priceThen: number | null
  priceNow: number | null
  returnPct: number | null
  quarterEnd: string   // ISO date string of the actual quarter-end
  dataSource: 'yahoo' | 'error'
  error?: string
}

async function fetchPricesForSymbol(sym: string, quarterKey: string): Promise<PriceRow> {
  const qDate = quarterEndDate(quarterKey)
  if (!qDate) return { symbol: sym, priceThen: null, priceNow: null, returnPct: null, quarterEnd: '', dataSource: 'error', error: 'Invalid quarter key' }

  const quarterEnd = qDate.toISOString().slice(0, 10)

  try {
    // Use 2-year range — covers Q2 2024 to present
    // For quarters older than 2 years, extend range to max
    const monthsAgo = (Date.now() - qDate.getTime()) / (30 * 24 * 3600 * 1000)
    const range = monthsAgo > 22 ? 'max' : '2y'

    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=${range}`
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, 'Accept': 'application/json' },
      next: { revalidate: 3600 },
    })
    if (!res.ok) throw new Error(`Yahoo chart ${res.status}`)

    const data = await res.json()
    const result = data?.chart?.result?.[0]
    if (!result) throw new Error('No chart data')

    const timestamps: number[] = result.timestamp ?? []
    // Prefer split-adjusted closes; fall back to unadjusted
    const closes: (number | null)[] =
      result.indicators?.adjclose?.[0]?.adjclose ??
      result.indicators?.quote?.[0]?.close ??
      []

    if (!timestamps.length) throw new Error('Empty price series')

    // Find price closest to the quarter-end date (look backwards — never forward)
    const targetMs = qDate.getTime()
    let thenIdx = -1, bestDiff = Infinity
    for (let i = 0; i < timestamps.length; i++) {
      if (closes[i] == null) continue
      const tMs = timestamps[i] * 1000
      if (tMs > targetMs + 5 * 86_400_000) continue  // skip dates >5 days after quarter end
      const diff = Math.abs(tMs - targetMs)
      if (diff < bestDiff) { bestDiff = diff; thenIdx = i }
    }
    if (thenIdx === -1) throw new Error('No price near quarter-end date')

    // Most recent valid close
    let nowIdx = -1
    for (let i = closes.length - 1; i >= 0; i--) {
      if (closes[i] != null) { nowIdx = i; break }
    }
    if (nowIdx === -1) throw new Error('No current price')

    const priceThen = closes[thenIdx] as number
    const priceNow  = closes[nowIdx]  as number
    const returnPct = ((priceNow - priceThen) / priceThen) * 100

    return { symbol: sym, priceThen, priceNow, returnPct, quarterEnd, dataSource: 'yahoo' }
  } catch (err) {
    return { symbol: sym, priceThen: null, priceNow: null, returnPct: null, quarterEnd, dataSource: 'error', error: String(err) }
  }
}

export async function GET(req: NextRequest) {
  const rawSymbols = req.nextUrl.searchParams.get('symbols') ?? ''
  const quarterKey = req.nextUrl.searchParams.get('quarter') ?? ''

  const symbols = rawSymbols.split(',').map(s => s.trim().toUpperCase()).filter(Boolean).slice(0, 15)
  if (!symbols.length || !quarterKey) {
    return NextResponse.json({ error: 'symbols and quarter are required' }, { status: 400 })
  }

  const results = await Promise.all(symbols.map(sym => fetchPricesForSymbol(sym, quarterKey)))
  return NextResponse.json({ results, fetchedAt: new Date().toISOString() })
}

import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const CACHE_FILE = path.join(process.cwd(), '.market-metrics-cache.json')
const CACHE_TTL  = 6 * 60 * 60 * 1000

export interface MarketMetrics {
  pe:           number | null
  forwardPE:    number | null
  epsGrowthYoY: number | null
  shillerPE:    number | null
  sp500:        number | null
}

function n(v: unknown): number | null {
  const x = parseFloat(String(v))
  return isFinite(x) && x > 0 ? x : null
}

// Scrape current value from a multpl.com page
// Structure: <div id="current"><b>...html...</b>VALUE<span...
async function scrapeMultpl(slug: string): Promise<number | null> {
  try {
    const r = await fetch(`https://www.multpl.com/${slug}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) return null
    const html = await r.text()
    const divMatch = html.match(/id="current"[^>]*>([\s\S]{0,600})/)
    if (!divMatch) return null
    // Strip HTML tags, then find first decimal number
    const text = divMatch[1].replace(/<[^>]+>/g, ' ')
    const numMatch = text.match(/\b(\d+\.\d+)\b/)
    if (numMatch) return parseFloat(numMatch[1])
  } catch {}
  return null
}

async function getSP500Price(): Promise<number | null> {
  try {
    const r = await fetch(
      'https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?interval=1d&range=1d',
      { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(6000) }
    )
    const d = await r.json()
    return n(d?.chart?.result?.[0]?.meta?.regularMarketPrice)
  } catch {}
  return null
}

async function fetchMetrics(): Promise<MarketMetrics> {
  try {
    const cached = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'))
    if (Date.now() - cached.timestamp < CACHE_TTL) return cached.data
  } catch {}

  // Fetch all in parallel — confirmed working slugs + Forward PE attempts
  const [pe, shillerPE, epsGrowthYoY, sp500] = await Promise.all([
    scrapeMultpl('s-p-500-pe-ratio'),
    scrapeMultpl('shiller-pe'),
    scrapeMultpl('s-p-500-earnings-growth'), // confirmed: returns 16.87
    getSP500Price(),
  ])

  // Forward P/E is paywalled (FactSet). Derive it from trailing P/E ÷ (1 + EPS growth).
  // e.g. 27.89 ÷ 1.1687 ≈ 23.9 — consistent with Wall St consensus estimates.
  let forwardPE: number | null = null
  if (pe != null && epsGrowthYoY != null && epsGrowthYoY > 0) {
    forwardPE = parseFloat((pe / (1 + epsGrowthYoY / 100)).toFixed(2))
  }

  const data: MarketMetrics = { pe, forwardPE, epsGrowthYoY, shillerPE, sp500 }

  try { fs.writeFileSync(CACHE_FILE, JSON.stringify({ timestamp: Date.now(), data })) } catch {}
  return data
}

export async function GET() {
  return NextResponse.json(await fetchMetrics())
}
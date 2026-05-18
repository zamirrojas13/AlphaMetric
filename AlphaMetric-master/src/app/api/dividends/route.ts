import { NextRequest, NextResponse } from 'next/server'

const FMP_KEY = process.env.FMP_API_KEY || ''

export interface DividendPayment {
  date:            string
  amount:          number
  payDate:         string
  recordDate:      string
  declarationDate: string
}

export interface PricePoint {
  date:     string
  price:    number
  adjPrice: number
}

export interface DividendsResponse {
  history:      DividendPayment[]
  currentYield: number | null
  annualDps:    number | null
  frequency:    string
  nextExDate:   string | null
  nextPayDate:  string | null
  fiveYearCAGR: number | null
  priceHistory: PricePoint[]
}

// ── Yahoo chart events — amounts only, fallback ───────────────────────────────
async function fetchYahooDivEvents(sym: string): Promise<DividendPayment[]> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=3mo&range=10y&events=div`
    const res  = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store' })
    if (!res.ok) return []
    const data = await res.json()
    const divs = data?.chart?.result?.[0]?.events?.dividends
    if (!divs || typeof divs !== 'object') return []
    return Object.entries(divs as Record<string, { amount: number }>)
      .map(([ts, d]) => ({
        date:            new Date(Number(ts) * 1000).toISOString().slice(0, 10),
        amount:          d.amount,
        payDate:         '',
        recordDate:      '',
        declarationDate: '',
      }))
      .filter(d => d.amount > 0)
      .sort((a, b) => b.date.localeCompare(a.date))
  } catch { return [] }
}

// ── FMP stable dividends — try as third option ───────────────────────────────
async function fetchFMPDividends(sym: string): Promise<DividendPayment[]> {
  if (!FMP_KEY) return []
  try {
    const url = `https://financialmodelingprep.com/stable/dividends?symbol=${sym}&limit=60&apikey=${FMP_KEY}`
    const res  = await fetch(url, { cache: 'no-store' })
    if (!res.ok) return []
    const json = await res.json()
    const rows: Record<string, unknown>[] = Array.isArray(json) ? json : []
    if (!rows.length || JSON.stringify(rows[0]).toLowerCase().includes('limit')) return []
    return rows
      .map(d => ({
        date:            String(d.date            ?? ''),
        amount:          Number(d.adjDividend      ?? d.dividend ?? 0),
        payDate:         String(d.paymentDate      ?? ''),
        recordDate:      String(d.recordDate       ?? ''),
        declarationDate: String(d.declarationDate  ?? ''),
      }))
      .filter(d => d.date && d.amount > 0)
      .sort((a, b) => b.date.localeCompare(a.date))
  } catch { return [] }
}

// ── Price history — FMP EOD primary, Yahoo fallback ──────────────────────────
async function fetchPriceHistory(sym: string): Promise<{ points: PricePoint[]; currentPrice: number | null }> {
  // FMP primary
  if (FMP_KEY) {
    try {
      const from = new Date(Date.now() - 10 * 365.25 * 86400000).toISOString().slice(0, 10)
      const url  = `https://financialmodelingprep.com/stable/historical-price-eod/full?symbol=${sym}&from=${from}&apikey=${FMP_KEY}`
      const res  = await fetch(url, { next: { revalidate: 3600 } })
      if (res.ok) {
        const data = await res.json()
        const rows: Record<string, unknown>[] = Array.isArray(data) ? data : (data?.historical ?? [])
        if (rows.length > 0) {
          const pts: PricePoint[] = rows
            .filter(r => r.date && r.close != null)
            .map(r => ({
              date:     String(r.date),
              price:    Number(r.close),
              adjPrice: Number(r.adjClose ?? r.close),
            }))
            .sort((a, b) => a.date.localeCompare(b.date))
          const currentPrice = pts.length ? pts[pts.length - 1].price : null
          return { points: pts, currentPrice }
        }
      }
    } catch { /* fall through to Yahoo */ }
  }
  // Yahoo fallback
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1mo&range=10y`
    const res  = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store' })
    if (!res.ok) return { points: [], currentPrice: null }
    const data   = await res.json()
    const result = data?.chart?.result?.[0]
    const meta   = result?.meta
    const ts:  number[]        = result?.timestamp ?? []
    const cl:  (number|null)[] = result?.indicators?.quote?.[0]?.close    ?? []
    const adj: (number|null)[] = result?.indicators?.adjclose?.[0]?.adjclose ?? []
    const pts: PricePoint[] = []
    ts.forEach((t, i) => {
      if (cl[i] == null || adj[i] == null) return
      pts.push({ date: new Date(t * 1000).toISOString().slice(0, 10), price: cl[i]!, adjPrice: adj[i]! })
    })
    const currentPrice = meta?.regularMarketPrice ?? (pts.length ? pts[pts.length - 1].price : null)
    return { points: pts, currentPrice }
  } catch { return { points: [], currentPrice: null } }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function detectFrequency(h: DividendPayment[]): string {
  if (h.length < 2) return 'irregular'
  const sorted = [...h].filter(d => d.date <= new Date().toISOString().slice(0,10))
    .sort((a, b) => a.date.localeCompare(b.date))
  const gaps: number[] = []
  for (let i = 1; i < Math.min(sorted.length, 8); i++) {
    gaps.push((new Date(sorted[i].date).getTime() - new Date(sorted[i-1].date).getTime()) / 86400000)
  }
  if (!gaps.length) return 'irregular'
  const avg = gaps.reduce((s, g) => s + g, 0) / gaps.length
  if (avg < 45)  return 'monthly'
  if (avg < 105) return 'quarterly'
  if (avg < 210) return 'semi-annual'
  if (avg < 420) return 'annual'
  return 'irregular'
}

function computeCAGR(h: DividendPayment[]): number | null {
  // Compare individual payment amounts 5 years apart — avoids partial-year bugs
  const past = h.filter(d => d.date <= new Date().toISOString().slice(0, 10))
  if (past.length < 2) return null
  const sorted   = [...past].sort((a, b) => a.date.localeCompare(b.date))
  const latest   = sorted[sorted.length - 1]
  const latestMs = new Date(latest.date).getTime()
  const targetMs = latestMs - 5 * 365.25 * 86400000
  let best = sorted[0], bestDiff = Infinity
  for (const p of sorted) {
    const diff = Math.abs(new Date(p.date).getTime() - targetMs)
    if (diff < bestDiff) { bestDiff = diff; best = p }
  }
  if (best.amount <= 0 || latest.amount <= 0 || best.date === latest.date) return null
  const yrs = (latestMs - new Date(best.date).getTime()) / (365.25 * 86400000)
  if (yrs < 0.5) return null
  return (Math.pow(latest.amount / best.amount, 1 / yrs) - 1) * 100
}

function trailingDps(h: DividendPayment[]): number {
  const cutoff = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10)
  return h.filter(d => d.date >= cutoff && d.date <= new Date().toISOString().slice(0,10))
    .reduce((s, d) => s + d.amount, 0)
}

// ── Handler ───────────────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const sym = req.nextUrl.searchParams.get('symbol')?.toUpperCase()
  if (!sym) return NextResponse.json({ error: 'symbol required' }, { status: 400 })

  const today = new Date().toISOString().slice(0, 10)

  const [fmpRows, priceData] = await Promise.all([
    fetchFMPDividends(sym),
    fetchPriceHistory(sym),
  ])

  // Try FMP first, then Yahoo events
  let history: DividendPayment[]
  if (fmpRows.length > 0) {
    history = fmpRows
  } else {
    const yahooRows = await fetchYahooDivEvents(sym)
    // Outlier filter: remove payments that are > 100x the median
    if (yahooRows.length >= 3) {
      const sorted = [...yahooRows].map(p => p.amount).sort((a, b) => a - b)
      const median = sorted[Math.floor(sorted.length / 2)]
      history = yahooRows.filter(p => p.amount <= median * 100)
    } else {
      history = yahooRows
    }
  }

  // Fill missing pay/record dates using the average gap from entries that have them
  if (history.length > 0) {
    const payGaps:    number[] = []
    const recordGaps: number[] = []
    for (const d of history) {
      const exMs = new Date(d.date).getTime()
      if (d.payDate && d.payDate !== d.date) {
        const g = new Date(d.payDate).getTime() - exMs
        if (g > 0 && g < 90 * 86400000) payGaps.push(g)
      }
      if (d.recordDate) {
        const g = new Date(d.recordDate).getTime() - exMs
        if (g >= 0 && g < 10 * 86400000) recordGaps.push(g)
      }
    }
    const avgPayGap    = payGaps.length    ? Math.round(payGaps.reduce((s,g)=>s+g,0)    / payGaps.length)    : null
    const avgRecordGap = recordGaps.length ? Math.round(recordGaps.reduce((s,g)=>s+g,0) / recordGaps.length) : null

    for (const d of history) {
      const exMs = new Date(d.date).getTime()
      if (!d.payDate    && avgPayGap    != null) d.payDate    = new Date(exMs + avgPayGap).toISOString().slice(0, 10)
      if (!d.recordDate && avgRecordGap != null) d.recordDate = new Date(exMs + avgRecordGap).toISOString().slice(0, 10)
    }
  }

  // Past payments only for calculations
  const past = history.filter(d => d.date <= today)

  // Upcoming payments (declared but not yet paid)
  const upcoming = history.filter(d => d.date > today).sort((a, b) => a.date.localeCompare(b.date))

  const annualDps    = trailingDps(past) || null
  const currentPrice = priceData.currentPrice
  const currentYield = (annualDps && currentPrice && currentPrice > 0)
    ? (annualDps / currentPrice) * 100
    : null

  // Next ex-date: use upcoming declared, or predict from pattern
  let nextExDate:  string | null = upcoming[0]?.date    ?? null
  let nextPayDate: string | null = upcoming[0]?.payDate ?? null

  if (!nextExDate && past.length >= 2) {
    const sorted = [...past].sort((a, b) => a.date.localeCompare(b.date))
    const last   = sorted[sorted.length - 1]
    const prev   = sorted[sorted.length - 2]
    const gapMs  = new Date(last.date).getTime() - new Date(prev.date).getTime()
    const predicted = new Date(new Date(last.date).getTime() + gapMs).toISOString().slice(0, 10)
    if (predicted > today) {
      nextExDate = predicted
      // Predict pay date using historical ex→pay gap if available
      if (last.payDate) {
        const payGapMs = new Date(last.payDate).getTime() - new Date(last.date).getTime()
        nextPayDate = new Date(new Date(predicted).getTime() + payGapMs).toISOString().slice(0, 10)
      }
    }
  }

  const resp: DividendsResponse = {
    history:      past.slice(0, 60),
    currentYield,
    annualDps,
    frequency:    detectFrequency(past),
    nextExDate,
    nextPayDate,
    fiveYearCAGR: computeCAGR(past),
    priceHistory: priceData.points,
  }

  return NextResponse.json(resp)
}
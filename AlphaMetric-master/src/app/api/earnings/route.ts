import { NextRequest, NextResponse } from 'next/server'

const FMP_KEY = process.env.FMP_API_KEY || ''

// ── FMP earnings calendar (bulk) ──────────────────────────────────────────────
async function fetchFmpCalendar(symSet: Set<string>): Promise<{
  symbol: string; date: string; estimate: number | null; currency: string; yoyPct: number | null
}[]> {
  if (!FMP_KEY) return []
  try {
    const from = new Date().toISOString().slice(0, 10)
    const to   = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10)
    const res  = await fetch(
      `https://financialmodelingprep.com/stable/earnings-calendar?from=${from}&to=${to}&apikey=${FMP_KEY}`,
      { next: { revalidate: 3600 } }
    )
    if (!res.ok) return []
    const data = await res.json()
    if (!Array.isArray(data)) return []
    return data
      .filter((e: Record<string, unknown>) => symSet.has(String(e.symbol ?? '').toUpperCase()))
      .map((e: Record<string, unknown>) => ({
        symbol:   String(e.symbol ?? '').toUpperCase(),
        date:     String(e.date ?? ''),
        estimate: e.epsEstimated != null ? Number(e.epsEstimated) : null,
        currency: String(e.currency ?? 'USD'),
        yoyPct:   null,
      }))
  } catch { return [] }
}

// ── FMP per-symbol next earnings date ────────────────────────────────────────
async function fetchFmpNextEarningsPerSymbol(sym: string): Promise<{
  symbol: string; date: string; estimate: number | null; currency: string; yoyPct: number | null
} | null> {
  if (!FMP_KEY) return null
  try {
    const today = new Date().toISOString().slice(0, 10)
    const res = await fetch(
      `https://financialmodelingprep.com/stable/earnings?symbol=${sym}&limit=8&apikey=${FMP_KEY}`,
      { next: { revalidate: 3600 } }
    )
    if (!res.ok) return null
    const data = await res.json()
    if (!Array.isArray(data) || !data.length) return null

    const upcoming = data
      .filter((e: Record<string, unknown>) => {
        const d = String(e.date ?? '')
        return d >= today && e.epsActual == null
      })
      .sort((a: Record<string, unknown>, b: Record<string, unknown>) =>
        String(a.date ?? '').localeCompare(String(b.date ?? ''))
      )

    if (upcoming.length > 0) {
      const e = upcoming[0]
      return {
        symbol:   sym,
        date:     String(e.date).slice(0, 10),
        estimate: e.epsEstimated != null ? Number(e.epsEstimated) : null,
        currency: 'USD',
        yoyPct:   null,
      }
    }
    return null
  } catch { return null }
}

// ── FMP earnings history (for YoY % calculation) ──────────────────────────────
async function fetchFmpHistory(sym: string): Promise<{ period: string; actual: number | null }[]> {
  if (!FMP_KEY) return []
  try {
    const res = await fetch(
      `https://financialmodelingprep.com/stable/earnings-history?symbol=${sym}&apikey=${FMP_KEY}`,
      { next: { revalidate: 86400 } }
    )
    if (!res.ok) return []
    const data = await res.json()
    if (!Array.isArray(data)) return []
    return data
      .filter((e: Record<string, unknown>) => e.eps != null)
      .map((e: Record<string, unknown>) => ({ period: String(e.fiscalDateEnding ?? e.date ?? ''), actual: Number(e.eps) }))
      .sort((a, b) => b.period.localeCompare(a.period))
  } catch { return [] }
}

// ── Handler ───────────────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const symbols = req.nextUrl.searchParams.get('symbols')
  if (!symbols) return NextResponse.json([])

  const symList = symbols.split(',').map(s => s.trim().toUpperCase()).filter(Boolean)
  const symSet  = new Set(symList)

  // Fetch calendar + history in parallel
  const [fmpCalendar, ...historyResults] = await Promise.all([
    fetchFmpCalendar(symSet),
    ...symList.map(s => fetchFmpHistory(s)),
  ])

  const historyMap: Record<string, { period: string; actual: number | null }[]> = {}
  for (let i = 0; i < symList.length; i++) {
    historyMap[symList[i]] = historyResults[i] as { period: string; actual: number | null }[]
  }

  let calendar = fmpCalendar

  // For any symbols still missing, fetch per-symbol via FMP
  const foundSyms = new Set(calendar.map(e => e.symbol))
  const missingSym = symList.filter(s => !foundSyms.has(s))
  if (missingSym.length > 0) {
    const perSymResults = await Promise.all(missingSym.map(s => fetchFmpNextEarningsPerSymbol(s)))
    for (const r of perSymResults) {
      if (r) calendar.push(r)
    }
  }

  // Compute YoY % against same quarter last year
  const results = calendar.map(e => {
    let yoyPct: number | null = null
    if (e.estimate != null) {
      const history = historyMap[e.symbol] ?? []
      const targetMs = new Date(e.date).getTime() - 365 * 86400000
      const WINDOW   = 90 * 86400000
      let best: { actual: number | null } | null = null, bestDiff = Infinity
      for (const h of history) {
        const diff = Math.abs(new Date(h.period).getTime() - targetMs)
        if (diff < WINDOW && diff < bestDiff) { best = h; bestDiff = diff }
      }
      if (best?.actual != null && best.actual !== 0) {
        yoyPct = ((e.estimate - best.actual) / Math.abs(best.actual)) * 100
      }
    }
    return { ...e, yoyPct }
  })

  results.sort((a, b) => a.date.localeCompare(b.date))
  return NextResponse.json({ upcoming: results })
}

import { NextRequest, NextResponse } from 'next/server'

const KEY  = process.env.FMP_API_KEY || ''
const BASE = 'https://financialmodelingprep.com/stable'

// ── helpers ───────────────────────────────────────────────────────────────────
async function fetchJSON<T = unknown>(url: string, revalidate = 3600): Promise<T | null> {
  try {
    const r = await fetch(url, { next: { revalidate } })
    if (!r.ok) return null
    return await r.json() as T
  } catch {
    return null
  }
}

async function batchQuote(symbols: string[]): Promise<Map<string, Record<string, unknown>>> {
  const map = new Map<string, Record<string, unknown>>()
  const BATCH = 100
  const chunks: string[][] = []
  for (let i = 0; i < symbols.length; i += BATCH) chunks.push(symbols.slice(i, i + BATCH))
  await Promise.all(chunks.map(async chunk => {
    const data = await fetchJSON<Record<string, unknown>[]>(
      `${BASE}/batch-quote?symbols=${chunk.join(',')}&apikey=${KEY}`, 60
    )
    if (Array.isArray(data)) {
      if (data.length > 0) console.log('[batch-quote sample]', JSON.stringify(data[0]))
      data.forEach(q => { if (q.symbol) map.set(q.symbol as string, q) })
    }
  }))
  return map
}

interface FundamentalsResult {
  pe:           number | null
  eps:          number | null
  netMargin:    number | null   // %
  grossMargin:  number | null   // %
  operatingMargin: number | null // %
  pb:           number | null
  ps:           number | null
  pfcf:         number | null
  debtToEquity: number | null
  currentRatio: number | null
  fcfPerShare:  number | null
  roe:          number | null   // %
  roa:          number | null   // %
  roic:         number | null   // %
  evEbitda:     number | null
}

function n(v: unknown): number | null {
  const x = Number(v)
  return v != null && !isNaN(x) ? x : null
}

// Fetch ratios-ttm in parallel chunks to avoid overwhelming FMP
async function batchRatios(symbols: string[]): Promise<Map<string, Partial<FundamentalsResult>>> {
  const map = new Map<string, Partial<FundamentalsResult>>()
  const CHUNK = 80
  const chunks: string[][] = []
  for (let i = 0; i < symbols.length; i += CHUNK) chunks.push(symbols.slice(i, i + CHUNK))

  // Process all chunks truly in parallel — Next.js fetch cache absorbs repeated calls
  await Promise.all(chunks.map(chunk =>
    Promise.all(chunk.map(async sym => {
      const data = await fetchJSON<Record<string, unknown>[]>(`${BASE}/ratios-ttm?symbol=${sym}&apikey=${KEY}`)
      const r = Array.isArray(data) ? data[0] : data ?? {}
      if (!r) return
      const d = r as Record<string, unknown>
      const netM = n(d.netProfitMarginTTM)
      const grM  = n(d.grossProfitMarginTTM)
      const opM  = n(d.ebitMarginTTM)
      map.set(sym, {
        pe:              n(d.priceToEarningsRatioTTM),
        eps:             n(d.netIncomePerShareTTM),
        netMargin:       netM != null ? netM * 100 : null,
        grossMargin:     grM  != null ? grM  * 100 : null,
        operatingMargin: opM  != null ? opM  * 100 : null,
        pb:              n(d.priceToBookRatioTTM),
        ps:              n(d.priceToSalesRatioTTM),
        pfcf:            n(d.priceToFreeCashFlowRatioTTM),
        debtToEquity:    n(d.debtToEquityRatioTTM),
        currentRatio:    n(d.currentRatioTTM),
        fcfPerShare:     n(d.freeCashFlowPerShareTTM),
      })
    }))
  ))
  return map
}

// Fetch key-metrics (ROE, ROIC, EV/EBITDA) for top stocks only
async function batchKeyMetrics(symbols: string[]): Promise<Map<string, Partial<FundamentalsResult>>> {
  const map = new Map<string, Partial<FundamentalsResult>>()
  await Promise.all(symbols.map(async sym => {
    const data = await fetchJSON<Record<string, unknown>[]>(`${BASE}/key-metrics?symbol=${sym}&limit=1&apikey=${KEY}`)
    const k = Array.isArray(data) ? data[0] : data ?? {}
    if (!k) return
    const d = k as Record<string, unknown>
    const roe  = n(d.returnOnEquity)
    const roa  = n(d.returnOnAssets)
    const roic = n(d.returnOnInvestedCapital)
    map.set(sym, {
      roe:      roe  != null ? roe  * 100 : null,
      roa:      roa  != null ? roa  * 100 : null,
      roic:     roic != null ? roic * 100 : null,
      evEbitda: n(d.evToEBITDA),
    })
  }))
  return map
}

async function batchFundamentals(symbols: string[], topSymbols: string[]): Promise<Map<string, FundamentalsResult>> {
  // ratios-ttm for ALL symbols, key-metrics only for top 300 (ROE/ROIC/EV)
  const [ratiosMap, kmMap] = await Promise.all([
    batchRatios(symbols),
    batchKeyMetrics(topSymbols.slice(0, 300)),
  ])

  const map = new Map<string, FundamentalsResult>()
  symbols.forEach(sym => {
    const r = ratiosMap.get(sym) ?? {}
    const k = kmMap.get(sym)    ?? {}
    map.set(sym, {
      pe:              r.pe              ?? null,
      eps:             r.eps             ?? null,
      netMargin:       r.netMargin       ?? null,
      grossMargin:     r.grossMargin     ?? null,
      operatingMargin: r.operatingMargin ?? null,
      pb:              r.pb              ?? null,
      ps:              r.ps              ?? null,
      pfcf:            r.pfcf            ?? null,
      debtToEquity:    r.debtToEquity    ?? null,
      currentRatio:    r.currentRatio    ?? null,
      fcfPerShare:     r.fcfPerShare     ?? null,
      roe:             k.roe             ?? null,
      roa:             k.roa             ?? null,
      roic:            k.roic            ?? null,
      evEbitda:        k.evEbitda        ?? null,
    })
  })
  return map
}

// ── GET /api/screener ─────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  if (!KEY) return NextResponse.json([])

  const p        = req.nextUrl.searchParams
  const sector   = p.get('sector')
  const exchange = p.get('exchange')
  const capMin   = p.get('marketCapMin')
  const capMax   = p.get('marketCapMax')
  const limit    = Math.min(Math.max(parseInt(p.get('limit') ?? '100', 10), 1), 500)

  function screenerURL(exch: string) {
    const q = new URLSearchParams({
      apikey:            KEY,
      limit:             '500',
      isActivelyTrading: 'true',
      isEtf:             'false',
      isFund:            'false',
      country:           'US',
      exchange:          exch,
    })
    if (sector && sector !== 'All') q.set('sector', sector)
    if (capMin) q.set('marketCapMoreThan', capMin)
    if (capMax) q.set('marketCapLowerThan', capMax)
    return `${BASE}/company-screener?${q}`
  }

  // Step 1: screener — NYSE + NASDAQ in parallel
  let screened: Record<string, unknown>[] = []
  if (exchange && exchange !== 'All') {
    const data = await fetchJSON<Record<string, unknown>[]>(screenerURL(exchange))
    if (Array.isArray(data)) screened = data
  } else {
    const [nyse, nasdaq] = await Promise.all([
      fetchJSON<Record<string, unknown>[]>(screenerURL('NYSE')),
      fetchJSON<Record<string, unknown>[]>(screenerURL('NASDAQ')),
    ])
    if (Array.isArray(nyse))   screened.push(...nyse)
    if (Array.isArray(nasdaq)) screened.push(...nasdaq)
  }

  if (!screened.length) return NextResponse.json([])

  // Clean, deduplicate, sort by market cap
  screened = screened
    .filter(s => { const sym = s.symbol as string; return sym && /^[A-Z0-9-]{1,6}$/.test(sym) && !sym.includes('.') })
    .sort((a, b) => (Number(b.marketCap) || 0) - (Number(a.marketCap) || 0))
  const seen = new Set<string>()
  screened = screened.filter(s => { const sym = s.symbol as string; if (seen.has(sym)) return false; seen.add(sym); return true })

  const symbols = screened.map(s => s.symbol as string)

  // Step 2: batch-quote for price/range data
  // Step 3: fundamentals — ratios-ttm for ALL symbols, key-metrics for top 300
  const [qMap, fundMap] = await Promise.all([
    batchQuote(symbols),
    batchFundamentals(symbols, symbols.slice(0, 300)),
  ])

  // Step 4: merge
  const results = screened.map(s => {
    const sym   = s.symbol as string
    const q     = qMap.get(sym)   ?? {}
    const f     = fundMap.get(sym) ?? {} as Partial<FundamentalsResult>

    const price    = Number(q.price    ?? s.price    ?? 0)
    const mktCap   = Number(q.marketCap ?? s.marketCap ?? 0)
    const dividend = Number(s.lastAnnualDividend ?? 0)
    const divYield = price > 0 && dividend > 0 ? (dividend / price) * 100 : 0

    return {
      symbol:          sym,
      name:            (s.companyName ?? q.name ?? '') as string,
      sector:          (s.sector   || 'Unknown') as string,
      industry:        (s.industry || '') as string,
      exchange:        (s.exchangeShortName ?? '') as string,
      price,
      priceChange:     Number(q.change ?? 0),
      change:          Number(q.changePercentage ?? 0),
      mktCap,
      // Valuation
      pe:              f.pe       ?? null,
      pb:              f.pb       ?? null,
      ps:              f.ps       ?? null,
      pfcf:            f.pfcf     ?? null,
      evEbitda:        f.evEbitda ?? null,
      // Per-share
      eps:             f.eps      ?? null,
      fcfPerShare:     f.fcfPerShare ?? null,
      // Margins
      netMargin:       f.netMargin    ?? null,
      grossMargin:     f.grossMargin  ?? null,
      operatingMargin: f.operatingMargin ?? null,
      // Returns
      roe:             f.roe  ?? null,
      roa:             f.roa  ?? null,
      roic:            f.roic ?? null,
      // Health
      debtToEquity:    f.debtToEquity ?? null,
      currentRatio:    f.currentRatio ?? null,
      // Price data
      yearHigh:        q.yearHigh  != null ? Number(q.yearHigh)  : null,
      yearLow:         q.yearLow   != null ? Number(q.yearLow)   : null,
      volume:          Number(q.volume   ?? s.volume   ?? 0),
      beta:            s.beta != null ? Number(s.beta) : null,
      dividend,
      divYield,
      priceAvg50:      q.priceAvg50  != null ? Number(q.priceAvg50)  : null,
      priceAvg200:     q.priceAvg200 != null ? Number(q.priceAvg200) : null,
    }
  }).filter(s => s.price > 0)

  return NextResponse.json(results.slice(0, limit))
}
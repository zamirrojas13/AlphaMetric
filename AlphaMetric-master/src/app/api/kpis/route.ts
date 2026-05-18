import { NextRequest, NextResponse } from 'next/server'

const FMP_KEY  = process.env.FMP_API_KEY ?? ''
const FMP_BASE = 'https://financialmodelingprep.com/stable'

const RESERVED = new Set([
  'date','symbol','period','calendarYear','reportedCurrency',
  'cik','fillingDate','acceptedDate','fiscalYear',
])

async function fmpFetch(url: string): Promise<Record<string, unknown>[]> {
  try {
    const res = await fetch(url, { next: { revalidate: 900 } })
    if (!res.ok) return []
    const d = await res.json()
    return Array.isArray(d) ? d : []
  } catch {
    return []
  }
}

// Stable endpoint returns segment rows with a nested 'data' object; flatten it up
function flattenSeg(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  return rows.map(r => {
    if (r.data && typeof r.data === 'object' && !Array.isArray(r.data)) {
      const { data, ...rest } = r
      return { ...rest, ...(data as Record<string, unknown>) }
    }
    return r
  })
}

function segKeys(rows: Record<string, unknown>[]): string[] {
  if (rows.length === 0) return []
  const first = rows[0]
  if (first.data && typeof first.data === 'object' && !Array.isArray(first.data)) {
    return Object.keys(first.data as Record<string, unknown>)
  }
  return Object.keys(first).filter(k => !RESERVED.has(k))
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const symbol = (searchParams.get('symbol') ?? '').toUpperCase()
  const period = searchParams.get('period') === 'quarter' ? 'quarter' : 'annual'
  const limit  = Math.min(parseInt(searchParams.get('limit') ?? '60', 10), 200)

  if (!symbol || !FMP_KEY) {
    return NextResponse.json({ rows: [], productSegKeys: [], geoSegKeys: [] })
  }

  const q = `apikey=${FMP_KEY}`

  const [metrics, growth, productSeg, geoSeg, ratios] = await Promise.all([
    fmpFetch(`${FMP_BASE}/key-metrics?symbol=${symbol}&period=${period}&limit=${limit}&${q}`),
    fmpFetch(`${FMP_BASE}/financial-growth?symbol=${symbol}&period=${period}&limit=${limit}&${q}`),
    fmpFetch(`${FMP_BASE}/revenue-product-segmentation?symbol=${symbol}&period=${period}&structure=flat&${q}`),
    fmpFetch(`${FMP_BASE}/revenue-geographic-segmentation?symbol=${symbol}&period=${period}&structure=flat&${q}`),
    fmpFetch(`${FMP_BASE}/ratios?symbol=${symbol}&period=${period}&limit=${limit}&${q}`),
  ])

  // Flatten segment rows (stable endpoint nests data under 'data' key)
  const flatProduct = flattenSeg(productSeg)
  const flatGeo     = flattenSeg(geoSeg)

  const productSegKeys = segKeys(productSeg)
  const geoSegKeys     = segKeys(geoSeg)

  // Date-indexed maps for fast join
  const metricsMap = new Map(metrics.map(r    => [String(r.date ?? ''), r]))
  const growthMap  = new Map(growth.map(r     => [String(r.date ?? ''), r]))
  const productMap = new Map(flatProduct.map(r => [String(r.date ?? ''), r]))
  const geoMap     = new Map(flatGeo.map(r     => [String(r.date ?? ''), r]))
  const ratiosMap  = new Map(ratios.map(r     => [String(r.date ?? ''), r]))

  // Use key-metrics + growth as the primary timeline; ratios fills in where dates align
  // (excluding ratiosMap from allDates prevents duplicate rows when FMP date strings differ by ±1 day)
  const allDates = new Set([...metricsMap.keys(), ...growthMap.keys()])

  const rows: Record<string, unknown>[] = []

  for (const date of allDates) {
    if (!date) continue
    const km = metricsMap.get(date) ?? {}
    const gr = growthMap.get(date) ?? {}
    const ps = productMap.get(date) ?? {}
    const gs = geoMap.get(date) ?? {}
    const ra = ratiosMap.get(date)  ?? {}

    rows.push({
      ...km,   // key-metrics fields  (roic, peRatio, netDebtToEBITDA…)
      ...gr,   // growth fields       (revenueGrowth, netIncomeGrowth…)
      ...ps,   // product segments    (iPhone, Mac…)
      ...gs,   // geo segments        (Americas, Europe…)
      ...ra,   // ratios fields       (grossProfitMargin, priceEarningsRatio…) — overwrites any same-key duplicates
      date,
      period:       (km as Record<string,unknown>).period
                 ?? (gr as Record<string,unknown>).period,
      calendarYear: (km as Record<string,unknown>).calendarYear
                 ?? (gr as Record<string,unknown>).calendarYear,
      fiscalYear:   (km as Record<string,unknown>).calendarYear
                 ?? (gr as Record<string,unknown>).calendarYear,
    })
  }

  rows.sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))

  return NextResponse.json({
    rows:           rows.slice(0, limit),
    productSegKeys,
    geoSegKeys,
  })
}

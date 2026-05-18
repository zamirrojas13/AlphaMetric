import { NextResponse } from 'next/server'

const FMP_KEY  = process.env.FMP_API_KEY || ''
const FMP_BASE = 'https://financialmodelingprep.com/stable'

async function fmpEconomic(name: string): Promise<{ date: string; value: string }[] | null> {
  if (!FMP_KEY) return null
  try {
    const res = await fetch(`${FMP_BASE}/economic?name=${name}&apikey=${FMP_KEY}`, { next: { revalidate: 86400 } })
    if (!res.ok) return null
    const data = await res.json()
    return Array.isArray(data) && data.length ? data : null
  } catch { return null }
}

async function fmpTreasury(): Promise<{ date: string; year10: number } | null> {
  if (!FMP_KEY) return null
  try {
    const res = await fetch(`${FMP_BASE}/treasury?apikey=${FMP_KEY}`, { next: { revalidate: 86400 } })
    if (!res.ok) return null
    const data = await res.json()
    const latest = Array.isArray(data) ? data[0] : null
    if (!latest?.year10) return null
    return { date: String(latest.date), year10: Number(latest.year10) }
  } catch { return null }
}

export async function GET() {
  try {
    const [cpiData, unempData, ffrData, gdpData, treasury] = await Promise.all([
      fmpEconomic('CPI'),
      fmpEconomic('unemploymentRate'),
      fmpEconomic('federalFunds'),
      fmpEconomic('realGDP'),
      fmpTreasury(),
    ])

    const latest = (d: { date: string; value: string }[] | null) => {
      const item = d?.[0]
      if (!item) return null
      return { date: item.date, value: item.value }
    }

    // Compute YoY inflation from CPI (current vs 12 months ago)
    let inflationIndicator: Record<string, unknown> | null = null
    if (cpiData && cpiData.length >= 13) {
      const current = parseFloat(cpiData[0].value)
      const yearAgo = parseFloat(cpiData[12].value)
      if (isFinite(current) && isFinite(yearAgo) && yearAgo > 0) {
        inflationIndicator = {
          label: 'Inflation Rate',
          date: cpiData[0].date,
          value: ((current - yearAgo) / yearAgo * 100).toFixed(2),
          unit: '%',
          description: 'Annual inflation rate (YoY CPI change)',
        }
      }
    }

    const indicators = [
      latest(cpiData)    ? { label: 'CPI',               ...latest(cpiData),  unit: 'index', description: 'Consumer Price Index (monthly)' }        : null,
      latest(unempData)  ? { label: 'Unemployment Rate',  ...latest(unempData), unit: '%',    description: 'US unemployment rate (monthly)' }         : null,
      latest(ffrData)    ? { label: 'Fed Funds Rate',     ...latest(ffrData),   unit: '%',    description: 'Effective federal funds rate' }            : null,
      treasury           ? { label: '10Y Treasury Yield', date: treasury.date, value: String(treasury.year10), unit: '%', description: '10-year Treasury yield' } : null,
      latest(gdpData)    ? { label: 'Real GDP',           ...latest(gdpData),   unit: '$B',   description: 'Real GDP, seasonally adjusted (quarterly)' } : null,
      inflationIndicator,
    ].filter(Boolean)

    return NextResponse.json(indicators)
  } catch {
    return NextResponse.json([])
  }
}

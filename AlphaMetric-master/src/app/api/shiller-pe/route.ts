import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const CACHE_FILE = path.join(process.cwd(), '.shiller-pe-cache.json')
const CACHE_TTL  = 24 * 60 * 60 * 1000

export interface ShillerPoint { date: string; value: number }
export interface ShillerData {
  history: ShillerPoint[]
  current: number | null
  mean:    number | null
  median:  number | null
  min:     { value: number; date: string } | null
  max:     { value: number; date: string } | null
}

function calcStats(data: ShillerPoint[]) {
  if (data.length === 0) return { mean: null, median: null, min: null, max: null }
  const vals = data.map(d => d.value)
  const mean = vals.reduce((s, v) => s + v, 0) / vals.length
  const sorted = [...vals].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
  const minVal = Math.min(...vals)
  const maxVal = Math.max(...vals)
  return {
    mean:   parseFloat(mean.toFixed(2)),
    median: parseFloat(median.toFixed(2)),
    min:    { value: minVal, date: data.find(d => d.value === minVal)!.date },
    max:    { value: maxVal, date: data.find(d => d.value === maxVal)!.date },
  }
}

const MONTH_MAP: Record<string, string> = {
  Jan:'01', Feb:'02', Mar:'03', Apr:'04', May:'05', Jun:'06',
  Jul:'07', Aug:'08', Sep:'09', Oct:'10', Nov:'11', Dec:'12',
}

// Parse "Mar 20, 2026" or "Mar 1, 2026" → "2026-03"
function parseMonthYear(dateStr: string): string | null {
  const m = dateStr.match(/^([A-Za-z]{3})\s+\d+,?\s+(\d{4})$/)
  if (!m) return null
  const mo = MONTH_MAP[m[1]]
  return mo ? `${m[2]}-${mo}` : null
}

// Primary: multpl.com monthly table
// Real HTML structure (no closing tr/td tags, values on their own line with &#x2002; prefix):
//   <tr class="odd">
//   <td>Mar 20, 2026</td>
//   <td>
//   &#x2002;
//   37.51
//   </td>
async function fetchFromMultplTable(): Promise<ShillerPoint[]> {
  try {
    const r = await fetch('https://www.multpl.com/shiller-pe/table/by-month', {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      signal: AbortSignal.timeout(15000),
    })
    if (!r.ok) return []
    const html = await r.text()

    // Match each data row: <tr class="odd"> or <tr class="even">
    // followed by two <td>...</td> blocks
    const rowRe = /<tr class="(?:odd|even)">\s*<td>([^<]+)<\/td>\s*<td>([\s\S]*?)<\/td>/gi
    const dedup = new Map<string, number>()
    let m: RegExpExecArray | null

    while ((m = rowRe.exec(html)) !== null) {
      const dateText = m[1].trim()
      // Value block contains &#x2002; + whitespace + number — extract first decimal number
      const valBlock = m[2].replace(/&[^;]+;/g, ' ') // decode entities to spaces
      const numMatch = valBlock.match(/(\d+\.\d+)/)
      if (!numMatch) continue
      const val = parseFloat(numMatch[1])
      if (!isFinite(val) || val <= 0) continue
      const iso = parseMonthYear(dateText)
      if (!iso) continue
      if (!dedup.has(iso)) dedup.set(iso, val) // keep first occurrence (most recent date per month)
    }

    return [...dedup.entries()]
      .map(([date, value]) => ({ date, value: parseFloat(value.toFixed(2)) }))
      .sort((a, b) => a.date.localeCompare(b.date))
  } catch { return [] }
}

async function getShillerData(): Promise<ShillerData> {
  try {
    const cached: { timestamp: number; data: ShillerData } = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'))
    if (Date.now() - cached.timestamp < CACHE_TTL) return cached.data
  } catch {}

  const history = await fetchFromMultplTable()

  const stats   = calcStats(history)
  const current = history.length > 0 ? history[history.length - 1].value : null
  const data: ShillerData = { history, current, ...stats }

  try { fs.writeFileSync(CACHE_FILE, JSON.stringify({ timestamp: Date.now(), data })) } catch {}
  return data
}

export async function GET() {
  return NextResponse.json(await getShillerData())
}
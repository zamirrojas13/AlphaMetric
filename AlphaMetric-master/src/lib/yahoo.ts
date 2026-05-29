/**
 * Shared Yahoo Finance helper — no API key required.
 * Handles crumb/cookie auth and caches results server-side.
 */

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

// Module-level auth cache (shared across all calls in the same server process)
let _crumb = ''; let _cookie = ''; let _crumbExp = 0
const _cache = new Map<string, { data: Record<string, unknown>; exp: number }>()

async function getAuth(): Promise<{ crumb: string; cookie: string } | null> {
  if (_crumb && Date.now() < _crumbExp) return { crumb: _crumb, cookie: _cookie }
  try {
    const pageRes = await fetch('https://finance.yahoo.com/', {
      headers: { 'User-Agent': UA, 'Accept': 'text/html' }, redirect: 'follow',
    })
    const setCookies = pageRes.headers.getSetCookie?.() ?? pageRes.headers.get('set-cookie')?.split(',') ?? []
    const cookie = (Array.isArray(setCookies) ? setCookies : [setCookies])
      .map((c: string) => c.split(';')[0].trim()).filter(Boolean).join('; ')
    const crumbRes = await fetch('https://query2.finance.yahoo.com/v1/test/getcrumb', {
      headers: { 'User-Agent': UA, 'Cookie': cookie },
    })
    const crumb = (await crumbRes.text()).trim()
    if (!crumb || crumb.length < 2 || crumb.startsWith('<')) return null
    _crumb = crumb; _cookie = cookie; _crumbExp = Date.now() + 20 * 3600_000
    return { crumb, cookie }
  } catch { return null }
}

/**
 * Fetch one or more Yahoo Finance quoteSummary modules for a symbol.
 * Returns the parsed result object, or null on failure.
 *
 * Available modules (commonly used):
 *   financialData, defaultKeyStatistics, summaryDetail,
 *   incomeStatementHistoryQuarterly, balanceSheetHistory,
 *   cashflowStatementHistory, earningsHistory,
 *   recommendationTrend, upgradeDowngradeHistory
 */
export async function yfFetch(sym: string, modules: string): Promise<Record<string, unknown> | null> {
  const key = `${sym}|${modules}`
  const hit = _cache.get(key)
  if (hit && Date.now() < hit.exp) return hit.data
  try {
    const auth = await getAuth()
    const crumbQ = auth?.crumb ? `&crumb=${encodeURIComponent(auth.crumb)}` : ''
    const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${sym}?modules=${modules}${crumbQ}`
    const headers: Record<string, string> = {
      'User-Agent': UA,
      'Accept': 'application/json',
      'Referer': 'https://finance.yahoo.com/',
    }
    if (auth?.cookie) headers['Cookie'] = auth.cookie
    const res = await fetch(url, { headers, cache: 'no-store' })
    if (!res.ok) return null
    const json = await res.json()
    const result = json?.quoteSummary?.result?.[0]
    if (!result || typeof result !== 'object') return null
    _cache.set(key, { data: result as Record<string, unknown>, exp: Date.now() + 3600_000 })
    return result as Record<string, unknown>
  } catch { return null }
}

/** Safely extract a raw numeric value from Yahoo Finance's { raw, fmt } objects. */
export function yfn(v: unknown): number | null {
  if (v == null) return null
  if (typeof v === 'number') return isFinite(v) ? v : null
  if (typeof v === 'object') {
    const raw = (v as Record<string, unknown>).raw
    if (typeof raw === 'number') return isFinite(raw) ? raw : null
  }
  return null
}

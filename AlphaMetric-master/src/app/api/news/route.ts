import { NextRequest, NextResponse } from 'next/server'

const FMP_KEY = process.env.FMP_API_KEY || ''

export interface NewsArticle {
  id:        string
  title:     string
  summary:   string
  url:       string
  source:    string
  publishedAt: number   // unix seconds
  image?:    string
  sentiment?: 'positive' | 'negative' | 'neutral'
}

// Very simple keyword-based relevance boost
function relevanceScore(article: { title: string; summary: string }, symbol: string, name: string): number {
  const text = (article.title + ' ' + article.summary).toLowerCase()
  const sym  = symbol.toLowerCase()
  const nm   = name.toLowerCase().split(' ')[0]  // first word of company name
  let score  = 0
  if (text.includes(sym))  score += 3
  if (text.includes(nm))   score += 2
  // Boost financial keywords
  const keywords = ['earnings', 'revenue', 'profit', 'quarter', 'guidance', 'acquire', 'merger',
    'lawsuit', 'sec', 'fda', 'upgrade', 'downgrade', 'buyback', 'dividend', 'forecast',
    'beat', 'miss', 'outlook', 'deal', 'partnership', 'ceo', 'layoff', 'hire']
  keywords.forEach(k => { if (text.includes(k)) score += 1 })
  return score
}

function inferSentiment(title: string): NewsArticle['sentiment'] {
  const t = title.toLowerCase()
  const pos = ['surge', 'soar', 'jump', 'beat', 'record', 'gain', 'rise', 'rally',
    'upgrade', 'buy', 'strong', 'growth', 'profit', 'win', 'launch', 'partnership', 'deal']
  const neg = ['fall', 'drop', 'plunge', 'miss', 'loss', 'decline', 'cut', 'warn',
    'downgrade', 'sell', 'weak', 'risk', 'lawsuit', 'fine', 'recall', 'layoff', 'crash']
  const posHits = pos.filter(w => t.includes(w)).length
  const negHits = neg.filter(w => t.includes(w)).length
  if (posHits > negHits) return 'positive'
  if (negHits > posHits) return 'negative'
  return 'neutral'
}

async function fetchFMP(symbol: string): Promise<NewsArticle[]> {
  if (!FMP_KEY) return []
  try {
    const url = `https://financialmodelingprep.com/stable/news/stock?tickers=${symbol}&limit=30&apikey=${FMP_KEY}`
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) return []
    const data = await res.json()
    if (!Array.isArray(data)) return []
    return data.map((a: Record<string, unknown>) => ({
      id:          String(a.url ?? a.title),
      title:       String(a.title ?? ''),
      summary:     String(a.text ?? ''),
      url:         String(a.url ?? ''),
      source:      String(a.site ?? ''),
      publishedAt: a.publishedDate ? Math.floor(new Date(String(a.publishedDate)).getTime() / 1000) : 0,
      image:       a.image ? String(a.image) : undefined,
      sentiment:   inferSentiment(String(a.title ?? '')),
    })).filter(a => a.title && a.url)
  } catch { return [] }
}

// Yahoo Finance news as last fallback
async function fetchYahoo(symbol: string): Promise<NewsArticle[]> {
  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${symbol}&newsCount=20&enableFuzzyQuery=false`
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store' })
    if (!res.ok) return []
    const data = await res.json()
    const items = data?.news ?? []
    return items.map((a: Record<string, unknown>) => ({
      id:          String(a.uuid ?? a.link),
      title:       String(a.title ?? ''),
      summary:     '',
      url:         String(a.link ?? ''),
      source:      String(a.publisher ?? ''),
      publishedAt: Number(a.providerPublishTime ?? 0),
      image:       (a.thumbnail as Record<string, unknown>)?.resolutions
                     ? String(((a.thumbnail as Record<string, unknown>).resolutions as Record<string, unknown>[])[0]?.url ?? '')
                     : undefined,
      sentiment:   inferSentiment(String(a.title ?? '')),
    })).filter((a: NewsArticle) => a.title && a.url)
  } catch { return [] }
}

export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get('symbol')?.toUpperCase()
  const name   = req.nextUrl.searchParams.get('name') ?? symbol ?? ''
  if (!symbol) return NextResponse.json([])

  // Fetch from all sources in parallel
  const [fmp, yahoo] = await Promise.all([
    fetchFMP(symbol),
    fetchYahoo(symbol),
  ])

  // Merge & deduplicate by URL — FMP first so its articles take dedup priority
  const seen  = new Set<string>()
  const merged: NewsArticle[] = []
  for (const article of [...fmp, ...yahoo]) {
    const key = article.url
    if (!seen.has(key)) { seen.add(key); merged.push(article) }
  }

  // Drop articles with zero relevance to the company (pure noise from Yahoo fallback)
  const sym1  = symbol.toLowerCase()
  const name1 = name.toLowerCase()
  const nameWords = name1.split(/\s+/).filter(w => w.length > 3)
  const filtered = merged.filter(a => {
    const text = (a.title + ' ' + a.summary).toLowerCase()
    // Keep if symbol or any meaningful word from the company name appears
    return text.includes(sym1) || nameWords.some(w => text.includes(w))
  })

  // Sort by freshness + relevance
  filtered.sort((a, b) => {
    const scoreDiff = relevanceScore(b, symbol, name) - relevanceScore(a, symbol, name)
    const timeDiff  = b.publishedAt - a.publishedAt
    if (Math.abs(timeDiff) < 7200) return scoreDiff || timeDiff
    return timeDiff
  })

  return NextResponse.json(filtered.slice(0, 30))
}
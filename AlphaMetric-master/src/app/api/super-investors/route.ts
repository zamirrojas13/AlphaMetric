import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const CACHE_FILE = path.join(process.cwd(), '.super-investors-cache.json')
const CACHE_TTL  = 24 * 60 * 60 * 1000  // 24h — filings are quarterly

// SEC EDGAR requires a User-Agent header
const EDGAR_HEADERS = {
  'User-Agent': 'AlphaMetric/1.0 (research@alphametric.app)',
  'Accept-Encoding': 'gzip, deflate',
}

// Famous investors with their verified SEC CIK numbers
const INVESTORS = [
  { id: 'BRK', name: 'Warren Buffett',       fund: 'Berkshire Hathaway',      cik: '1067983' },
  { id: 'PSH', name: 'Bill Ackman',           fund: 'Pershing Square',         cik: '1336528' },
  { id: 'SCN', name: 'Michael Burry',         fund: 'Scion Asset Management',  cik: '1649339' },
  { id: 'APP', name: 'David Tepper',          fund: 'Appaloosa Management',    cik: '1656472' },
  { id: 'DUQ', name: 'Stan Druckenmiller',    fund: 'Duquesne Family Office',  cik: '1536411' },
  { id: 'TGR', name: 'Chase Coleman',         fund: 'Tiger Global',            cik: '1167483' },
  { id: 'IHN', name: 'Carl Icahn',            fund: 'Icahn Capital',           cik: '813672'  },
]

// Normalize 13F name → stock ticker (covers most institutionally held stocks)
const NAME_MAP: Record<string, string> = {
  // Tech
  'APPLE':                    'AAPL', 'APPLE INC':               'AAPL',
  'MICROSOFT':                'MSFT', 'MICROSOFT CORP':          'MSFT',
  'AMAZON':                   'AMZN', 'AMAZON COM INC':          'AMZN', 'AMAZONCOM INC': 'AMZN',
  'ALPHABET INC CL A':        'GOOGL','ALPHABET INC CLASS A':    'GOOGL', 'ALPHABET INC CL C': 'GOOG',
  'ALPHABET':                 'GOOGL',
  'NVIDIA':                   'NVDA', 'NVIDIA CORP':             'NVDA',
  'META PLATFORMS':           'META', 'META PLATFORMS INC':      'META',
  'TESLA':                    'TSLA', 'TESLA INC':               'TSLA',
  'NETFLIX':                  'NFLX', 'NETFLIX INC':             'NFLX',
  'ADVANCED MICRO DEVICES':   'AMD',  'ADVANCED MICRO DEVICES INC': 'AMD',
  'INTEL':                    'INTC', 'INTEL CORP':              'INTC',
  'QUALCOMM':                 'QCOM', 'QUALCOMM INC':            'QCOM',
  'BROADCOM':                 'AVGO', 'BROADCOM INC':            'AVGO',
  'ADOBE':                    'ADBE', 'ADOBE INC':               'ADBE',
  'SALESFORCE':               'CRM',  'SALESFORCE INC':          'CRM',
  'SERVICENOW':               'NOW',  'SERVICENOW INC':          'NOW',
  'ORACLE':                   'ORCL', 'ORACLE CORP':             'ORCL',
  'IBM':                      'IBM',  'INTERNATIONAL BUSINESS MACHINES': 'IBM',
  'CISCO':                    'CSCO', 'CISCO SYSTEMS':           'CSCO',
  'INTUIT':                   'INTU', 'INTUIT INC':              'INTU',
  'PALO ALTO NETWORKS':       'PANW',
  'CROWDSTRIKE':              'CRWD', 'CROWDSTRIKE HOLDINGS':    'CRWD',
  'SNOWFLAKE':                'SNOW', 'SNOWFLAKE INC':           'SNOW',
  'UBER':                     'UBER', 'UBER TECHNOLOGIES':       'UBER',
  'AIRBNB':                   'ABNB', 'AIRBNB INC':              'ABNB',
  'SHOPIFY':                  'SHOP', 'SHOPIFY INC':             'SHOP',
  'PALANTIR':                 'PLTR', 'PALANTIR TECHNOLOGIES':   'PLTR',
  'APPLIED MATERIALS':        'AMAT', 'APPLIED MATERIALS INC':  'AMAT',
  'MICRON TECHNOLOGY':        'MU',
  'LAM RESEARCH':             'LRCX',
  'KLA':                      'KLAC', 'KLA CORP':               'KLAC',
  'TAIWAN SEMICONDUCTOR':     'TSM',
  'ASML':                     'ASML', 'ASML HOLDING':            'ASML',
  // Finance
  'JPMORGAN CHASE':           'JPM',  'JP MORGAN CHASE':         'JPM', 'JPMORGAN CHASE CO': 'JPM',
  'BANK OF AMERICA':          'BAC',  'BANK OF AMERICA CORP':    'BAC',
  'WELLS FARGO':              'WFC',  'WELLS FARGO CO':          'WFC',
  'CITIGROUP':                'C',    'CITIGROUP INC':           'C',
  'GOLDMAN SACHS':            'GS',   'GOLDMAN SACHS GROUP':     'GS',
  'MORGAN STANLEY':           'MS',
  'AMERICAN EXPRESS':         'AXP',  'AMERICAN EXPRESS CO':     'AXP',
  'VISA':                     'V',    'VISA INC':                'V',
  'MASTERCARD':               'MA',   'MASTERCARD INC':          'MA',
  'BLACKROCK':                'BLK',  'BLACKROCK INC':           'BLK',
  'CHARLES SCHWAB':           'SCHW', 'CHARLES SCHWAB CORP':     'SCHW',
  'CAPITAL ONE':              'COF',  'CAPITAL ONE FINANCIAL':   'COF',
  'US BANCORP':               'USB',
  'PNC FINANCIAL':            'PNC',  'PNC FINANCIAL SERVICES':  'PNC',
  'TRUIST FINANCIAL':         'TFC',
  'BLACKSTONE':               'BX',   'BLACKSTONE INC':          'BX',
  'KKR':                      'KKR',  'KKR CO':                  'KKR',
  'SP GLOBAL':                'SPGI', 'S&P GLOBAL':              'SPGI',
  'MOODYS':                   'MCO',  "MOODY'S CORP":            'MCO',
  'BERKSHIRE HATHAWAY':       'BRK.B','BERKSHIRE HATHAWAY INC':  'BRK.B',
  // Healthcare
  'JOHNSON JOHNSON':          'JNJ',  'JOHNSON & JOHNSON':       'JNJ',
  'UNITEDHEALTH':             'UNH',  'UNITEDHEALTH GROUP':      'UNH',
  'PFIZER':                   'PFE',  'PFIZER INC':              'PFE',
  'ABBVIE':                   'ABBV', 'ABBVIE INC':              'ABBV',
  'MERCK':                    'MRK',  'MERCK CO':                'MRK', 'MERCK & CO': 'MRK',
  'ELI LILLY':                'LLY',  'ELI LILLY CO':            'LLY', 'LILLY ELI CO': 'LLY',
  'THERMO FISHER':            'TMO',  'THERMO FISHER SCIENTIFIC': 'TMO',
  'ABBOTT LABORATORIES':      'ABT',  'ABBOTT LABS':             'ABT',
  'DANAHER':                  'DHR',  'DANAHER CORP':            'DHR',
  'BRISTOL MYERS SQUIBB':     'BMY',  'BRISTOL-MYERS SQUIBB':    'BMY',
  'GILEAD SCIENCES':          'GILD',
  'REGENERON':                'REGN', 'REGENERON PHARMACEUTICALS': 'REGN',
  'VERTEX PHARMACEUTICALS':   'VRTX',
  'AMGEN':                    'AMGN', 'AMGEN INC':               'AMGN',
  'CVS HEALTH':               'CVS',  'CVS HEALTH CORP':         'CVS',
  'CIGNA':                    'CI',   'CIGNA GROUP':             'CI',
  'HUMANA':                   'HUM',  'HUMANA INC':              'HUM',
  'MEDTRONIC':                'MDT',  'MEDTRONIC PLC':           'MDT',
  // Consumer
  'COCA COLA':                'KO',   'COCA-COLA CO':            'KO', 'COCACOLA': 'KO',
  'PEPSICO':                  'PEP',  'PEPSICO INC':             'PEP',
  'MCDONALDS':                'MCD',  "MCDONALD'S CORP":         'MCD',
  'STARBUCKS':                'SBUX', 'STARBUCKS CORP':          'SBUX',
  'NIKE':                     'NKE',  'NIKE INC':                'NKE',
  'DISNEY':                   'DIS',  'WALT DISNEY':             'DIS', 'WALT DISNEY CO': 'DIS',
  'WALMART':                  'WMT',  'WALMART INC':             'WMT',
  'TARGET':                   'TGT',  'TARGET CORP':             'TGT',
  'COSTCO':                   'COST', 'COSTCO WHOLESALE':        'COST',
  'HOME DEPOT':               'HD',   'HOME DEPOT INC':          'HD',
  'LOWES':                    "LOW",  "LOWE'S COS":              'LOW',
  'PROCTER GAMBLE':           'PG',   'PROCTER & GAMBLE':        'PG',
  'COLGATE PALMOLIVE':        'CL',
  'KRAFT HEINZ':              'KHC',  'KRAFT HEINZ CO':          'KHC',
  'MONDELEZ':                 'MDLZ', 'MONDELEZ INTL':           'MDLZ',
  'ALTRIA':                   'MO',   'ALTRIA GROUP':            'MO',
  'PHILIP MORRIS':            'PM',   'PHILIP MORRIS INTL':      'PM',
  'BOOKING HOLDINGS':         'BKNG',
  'MERCADOLIBRE':             'MELI', 'MERCADOLIBRE INC':        'MELI',
  // Energy
  'EXXON MOBIL':              'XOM',  'EXXONMOBIL CORP':         'XOM', 'EXXON MOBIL CORP': 'XOM',
  'CHEVRON':                  'CVX',  'CHEVRON CORP':            'CVX',
  'CONOCOPHILLIPS':           'COP',
  'EOG RESOURCES':            'EOG',
  'SCHLUMBERGER':             'SLB',  'SLB':                     'SLB',
  'OCCIDENTAL PETROLEUM':     'OXY',  'OCCIDENTAL PETE CORP':    'OXY',
  // Industrial
  'GENERAL ELECTRIC':         'GE',   'GE AEROSPACE':            'GE',
  'HONEYWELL':                'HON',  'HONEYWELL INTL':          'HON',
  'CATERPILLAR':              'CAT',  'CATERPILLAR INC':         'CAT',
  'DEERE':                    'DE',   'DEERE CO':                'DE',
  'BOEING':                   'BA',   'BOEING CO':               'BA',
  'RTX':                      'RTX',  'RTX CORP':                'RTX', 'RAYTHEON': 'RTX',
  'LOCKHEED MARTIN':          'LMT',  'LOCKHEED MARTIN CORP':    'LMT',
  'NORTHROP GRUMMAN':         'NOC',
  'UNITED PARCEL SERVICE':    'UPS',  'UPS':                     'UPS',
  'FEDEX':                    'FDX',  'FEDEX CORP':              'FDX',
  // Telecom
  'ATT':                      'T',    'AT&T INC':                'T',
  'VERIZON':                  'VZ',   'VERIZON COMMUNICATIONS':  'VZ',
  'T-MOBILE':                 'TMUS', 'TMOBILE US':              'TMUS',
  'COMCAST':                  'CMCSA','COMCAST CORP':            'CMCSA',
}

function normalizeName(name: string): string {
  return name.toUpperCase()
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function findTicker(rawName: string): string | null {
  const name = normalizeName(rawName)
  if (NAME_MAP[name]) return NAME_MAP[name]
  // Partial prefix match
  for (const [key, ticker] of Object.entries(NAME_MAP)) {
    if (name.startsWith(key) || key.startsWith(name.split(' ')[0] + ' ' + (name.split(' ')[1] || ''))) {
      return ticker
    }
  }
  return null
}

interface RawHolding {
  name: string
  cusip: string
  value: number
  shares: number
  putCall: string | null
  type: string  // 'SH' | 'PRN'
}

function parseHoldings(xml: string): RawHolding[] {
  const raw: RawHolding[] = []
  const re = /<infoTable>([\s\S]*?)<\/infoTable>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(xml)) !== null) {
    const block   = m[1]
    const name    = block.match(/<nameOfIssuer>\s*(.*?)\s*<\/nameOfIssuer>/i)?.[1]?.trim() ?? ''
    const cusip   = block.match(/<cusip>\s*(.*?)\s*<\/cusip>/i)?.[1]?.trim() ?? ''
    const valStr  = block.match(/<value>\s*([\d,]+)\s*<\/value>/i)?.[1]?.replace(/,/g,'') ?? '0'
    const shrStr  = block.match(/<sshPrnamt>\s*([\d,]+)\s*<\/sshPrnamt>/i)?.[1]?.replace(/,/g,'') ?? '0'
    const putCall = block.match(/<putCall>\s*(.*?)\s*<\/putCall>/i)?.[1]?.trim() ?? null
    const type    = block.match(/<sshPrnamtType>\s*(.*?)\s*<\/sshPrnamtType>/i)?.[1]?.trim().toUpperCase() ?? 'SH'
    const value   = parseInt(valStr)
    const shares  = parseInt(shrStr)
    if (name && value > 0) raw.push({ name, cusip, value, shares, putCall, type })
  }

  // Deduplicate: same CUSIP + same putCall type can appear twice (discretionary + non-discretionary)
  // Sum shares and value for identical CUSIP+putCall combos
  const map = new Map<string, RawHolding>()
  for (const h of raw) {
    const key = `${h.cusip}|${h.putCall ?? ''}|${h.type}`
    const existing = map.get(key)
    if (existing) {
      existing.value  += h.value
      existing.shares += h.shares
    } else {
      map.set(key, { ...h })
    }
  }
  return [...map.values()]
}

async function getFilingXmls(cik: string): Promise<Array<{ date: string; xml: string }>> {
  const padded  = cik.padStart(10, '0')
  const subRes  = await fetch(`https://data.sec.gov/submissions/CIK${padded}.json`, { headers: EDGAR_HEADERS, signal: AbortSignal.timeout(15000) })
  if (!subRes.ok) return []
  const sub = await subRes.json()

  const forms:      string[] = sub.filings?.recent?.form           ?? []
  const accessions: string[] = sub.filings?.recent?.accessionNumber ?? []
  const dates:      string[] = sub.filings?.recent?.filingDate      ?? []

  // Collect up to 2 most recent 13F-HR indices
  const hits: number[] = []
  for (let i = 0; i < forms.length && hits.length < 2; i++) {
    if (forms[i] === '13F-HR') hits.push(i)
  }

  const results: Array<{ date: string; xml: string }> = []
  for (const idx of hits) {
    try {
      const accession = accessions[idx]
      const date      = dates[idx]
      const acc       = accession.replace(/-/g, '')
      const dirUrl    = `https://www.sec.gov/Archives/edgar/data/${cik}/${acc}/`

      // List the filing directory and find the information table XML
      const dirRes = await fetch(dirUrl, { headers: EDGAR_HEADERS, signal: AbortSignal.timeout(10000) })
      if (!dirRes.ok) continue
      const dirHtml = await dirRes.text()

      // Extract all .xml hrefs, skip primary_doc.xml (cover page)
      const xmlFiles = [...dirHtml.matchAll(/href="([^"]+\.xml)"/gi)]
        .map(m => m[1])
        .filter(f => !f.toLowerCase().includes('primary_doc'))

      if (xmlFiles.length === 0) continue

      // The information table is the non-primary XML — take the first one
      // href is a full path like /Archives/edgar/data/...
      const xmlPath = xmlFiles[0].startsWith('http')
        ? xmlFiles[0]
        : `https://www.sec.gov${xmlFiles[0]}`

      const xmlRes = await fetch(xmlPath, { headers: EDGAR_HEADERS, signal: AbortSignal.timeout(15000) })
      if (!xmlRes.ok) continue
      const xml = await xmlRes.text()

      // Sanity check — must contain infoTable elements
      if (!xml.includes('<infoTable>') && !xml.includes('<infoTable ')) continue

      results.push({ date, xml })
    } catch { continue }
  }
  return results
}

async function fetchInvestor(inv: typeof INVESTORS[0]) {
  try {
    const filings = await getFilingXmls(inv.cik)
    if (filings.length === 0) return null

    const allLatest   = parseHoldings(filings[0].xml)
    const allPrevious = filings[1] ? parseHoldings(filings[1].xml) : []

    // Main portfolio = common equity only (SH type, no put/call options)
    const latest   = allLatest.filter(h => h.type === 'SH' && !h.putCall)
    const previous = allPrevious.filter(h => h.type === 'SH' && !h.putCall)

    // Option/short positions (put options) tracked separately
    const options  = allLatest.filter(h => h.putCall)

    // Map previous holdings by CUSIP for change detection
    const prevMap = new Map(previous.map(h => [h.cusip, h.shares]))

    // Total based on equity positions only (matches Dataroma)
    const totalValue = latest.reduce((s, h) => s + h.value, 0)

    const holdings = latest
      .map(h => {
        const sym        = findTicker(h.name)
        const pct        = totalValue > 0 ? (h.value / totalValue) * 100 : 0
        const prevShares = prevMap.get(h.cusip) ?? null
        let change: 'new' | 'increased' | 'decreased' | 'unchanged' = 'new'
        let changePct: number | null = null
        let shareChange: number | null = null
        if (prevShares !== null) {
          shareChange = h.shares - prevShares
          if (h.shares > prevShares * 1.005)       { change = 'increased'; changePct = ((h.shares - prevShares) / prevShares) * 100 }
          else if (h.shares < prevShares * 0.995)  { change = 'decreased'; changePct = ((h.shares - prevShares) / prevShares) * 100 }
          else                                      { change = 'unchanged' }
        }
        return {
          name: h.name, sym, cusip: h.cusip, value: h.value, shares: h.shares,
          pct: parseFloat(pct.toFixed(2)), change, changePct: changePct !== null ? parseFloat(changePct.toFixed(2)) : null,
          shareChange, putCall: null as null,
        }
      })
      .sort((a, b) => b.value - a.value)

    // Sold positions (SH positions in previous but not in latest)
    const latestCusips = new Set(latest.map(h => h.cusip))
    const sold = previous
      .filter(h => !latestCusips.has(h.cusip))
      .map(h => ({
        name: h.name, sym: findTicker(h.name), cusip: h.cusip, value: 0, shares: 0, pct: 0,
        change: 'sold' as const, changePct: -100, shareChange: -h.shares, putCall: null as null,
      }))

    // Option positions (put/call) shown with SHORT/LONG badge
    const optionHoldings = options.map(h => ({
      name: h.name, sym: findTicker(h.name), cusip: h.cusip, value: h.value, shares: h.shares, pct: 0,
      change: 'unchanged' as const, changePct: null, shareChange: null, putCall: h.putCall,
    }))

    return {
      id:          inv.id,
      name:        inv.name,
      fund:        inv.fund,
      filingDate:  filings[0].date,
      totalValue,
      holdings,
      sold,
      options: optionHoldings,
    }
  } catch { return null }
}

export async function GET() {
  // Check cache
  try {
    const cached = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'))
    if (Date.now() - cached.timestamp < CACHE_TTL) return NextResponse.json(cached.data)
  } catch {}

  // Fetch all investors sequentially to be polite to SEC EDGAR
  const results = []
  for (const inv of INVESTORS) {
    const data = await fetchInvestor(inv)
    if (data) results.push(data)
    await new Promise(r => setTimeout(r, 800))
  }

  try { fs.writeFileSync(CACHE_FILE, JSON.stringify({ timestamp: Date.now(), data: results })) } catch {}
  return NextResponse.json(results)
}
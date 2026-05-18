'use client'
import AppShell from '@/components/layout/AppShell'
import StockLogo from '@/components/ui/StockLogo'
import Link from 'next/link'
import { usePlan } from '@/hooks/usePlan'
import { useState, useEffect, useRef, useCallback } from 'react'

const FREE_OPTIONAL_COLS = new Set(['pe','ps','pb','pfcf'])

interface Quote   { symbol: string; price: number; change: number; changePercentage: number }
interface Profile {
  peRatio?: number | null; forwardPE?: number | null; priceToSales?: number | null
  pbRatio?: number | null; pegRatio?: number | null; pFCF?: number | null
  beta?: number | null; eps?: number | null; marketCap?: number | null
  week52High?: number | null; week52Low?: number | null; dividendYield?: number | null
  dividendPerShare?: number | null; grossMargin?: number | null; opMargin?: number | null
  netMargin?: number | null; roe?: number | null; roa?: number | null
  currentRatio?: number | null; sharesOutstanding?: number | null
}
interface Transaction { id: string; sym: string; name: string; type: 'buy'|'sell'; shares: number; price: number; date: string }
interface Holding     { sym: string; name: string; shares: number; avgCost: number }

const DEMO: Holding[] = [
  { sym: 'AAPL',  name: 'Apple Inc.',     shares: 100, avgCost: 159.22 },
  { sym: 'NVDA',  name: 'NVIDIA Corp.',   shares: 20,  avgCost: 493.50 },
  { sym: 'MSFT',  name: 'Microsoft',      shares: 40,  avgCost: 338.11 },
  { sym: 'TSLA',  name: 'Tesla Inc.',     shares: 50,  avgCost: 217.45 },
  { sym: 'META',  name: 'Meta Platforms', shares: 20,  avgCost: 315.30 },
  { sym: 'AMZN',  name: 'Amazon',         shares: 30,  avgCost: 158.90 },
  { sym: 'GOOGL', name: 'Alphabet',       shares: 60,  avgCost: 142.00 },
  { sym: 'JPM',   name: 'JPMorgan',       shares: 35,  avgCost: 175.80 },
]

const OPTIONAL_COL_GROUPS = [
  {
    label: 'Valuation',
    cols: [
      { id: 'pe',    label: 'P/E Ratio'  },
      { id: 'fwdPe', label: 'Fwd P/E'   },
      { id: 'ps',    label: 'P/S Ratio'  },
      { id: 'pb',    label: 'P/B Ratio'  },
      { id: 'peg',   label: 'PEG Ratio'  },
      { id: 'pfcf',  label: 'P/FCF'      },
    ],
  },
  {
    label: 'Profitability & Returns',
    cols: [
      { id: 'grossMargin', label: 'Gross Margin' },
      { id: 'opMargin',    label: 'Op Margin'    },
      { id: 'netMargin',   label: 'Net Margin'   },
      { id: 'roe',         label: 'ROE'          },
      { id: 'roa',         label: 'ROA'          },
      { id: 'eps',         label: 'EPS'          },
    ],
  },
  {
    label: 'Market Info',
    cols: [
      { id: 'mktCap',    label: 'Mkt Cap'    },
      { id: 'beta',      label: 'Beta'       },
      { id: 'capm',      label: 'CAPM'       },
      { id: 'sharesOut', label: 'Shares Out' },
    ],
  },
  {
    label: 'Financial Health',
    cols: [
      { id: 'currentRatio', label: 'Current Ratio' },
    ],
  },
  {
    label: '52-Week Range',
    cols: [
      { id: 'w52Hi', label: '52W High' },
      { id: 'w52Lo', label: '52W Low'  },
    ],
  },
  {
    label: 'Dividends',
    cols: [
      { id: 'divYield',    label: 'Div Yield'  },
      { id: 'divPerShare', label: 'Div/Share'  },
    ],
  },
]

const OPTIONAL_COLS = OPTIONAL_COL_GROUPS.flatMap(g => g.cols)

const BROKERAGES = ['Robinhood','TD Ameritrade','Fidelity','Schwab','Webull','E*TRADE','Interactive Brokers','Alpaca','Questrade','Merrill Edge']

// ── Mock seed data — replaced by live API when keys are configured ──────────
const MOCK_QUOTES_PORT: Record<string, Quote> = {
  'AAPL':  { symbol:'AAPL',  price:191.24,  change: 1.35,  changePercentage: 0.71  },
  'NVDA':  { symbol:'NVDA',  price:875.39,  change:12.48,  changePercentage: 1.45  },
  'MSFT':  { symbol:'MSFT',  price:378.85,  change:-2.14,  changePercentage:-0.56  },
  'TSLA':  { symbol:'TSLA',  price:177.82,  change: 3.21,  changePercentage: 1.84  },
  'META':  { symbol:'META',  price:505.63,  change: 6.72,  changePercentage: 1.35  },
  'AMZN':  { symbol:'AMZN',  price:184.92,  change: 0.98,  changePercentage: 0.53  },
  'GOOGL': { symbol:'GOOGL', price:165.33,  change:-1.24,  changePercentage:-0.74  },
  'JPM':   { symbol:'JPM',   price:212.47,  change: 1.83,  changePercentage: 0.87  },
  '^TNX':  { symbol:'^TNX',  price:4.28,    change:-0.03,  changePercentage:-0.69  },
}
const MOCK_PROFILES_PORT: Record<string, Profile> = {
  AAPL:  { peRatio:28.4,  forwardPE:25.8, priceToSales:7.1,  pbRatio:45.2, pegRatio:2.85, pFCF:26.4,  beta:1.24, eps:6.73,  marketCap:2_950_000_000_000, week52High:199.62, week52Low:164.08, grossMargin:0.461, opMargin:0.293, netMargin:0.254, roe:1.721, roa:0.298, currentRatio:0.98, sharesOutstanding:15_441_000_000, dividendYield:0.0050, dividendPerShare:0.96 },
  NVDA:  { peRatio:62.3,  forwardPE:35.2, priceToSales:25.8, pbRatio:47.1, pegRatio:0.83, pFCF:61.2,  beta:1.92, eps:14.07, marketCap:2_160_000_000_000, week52High:974.00, week52Low:435.22, grossMargin:0.735, opMargin:0.547, netMargin:0.551, roe:0.918, roa:0.547, currentRatio:4.17, sharesOutstanding: 2_469_000_000, dividendYield:0.00004, dividendPerShare:0.04 },
  MSFT:  { peRatio:34.5,  forwardPE:29.4, priceToSales:12.8, pbRatio:13.1, pegRatio:2.12, pFCF:38.4,  beta:0.90, eps:11.04, marketCap:2_820_000_000_000, week52High:468.35, week52Low:309.45, grossMargin:0.693, opMargin:0.448, netMargin:0.361, roe:0.381, roa:0.176, currentRatio:1.28, sharesOutstanding: 7_435_000_000, dividendYield:0.0079, dividendPerShare:3.00 },
  TSLA:  { peRatio:58.2,  forwardPE:71.4, priceToSales:5.6,  pbRatio:11.3, pegRatio:6.82, pFCF:null,  beta:2.20, eps:3.05,  marketCap:  567_000_000_000, week52High:299.29, week52Low:138.80, grossMargin:0.185, opMargin:0.041, netMargin:0.057, roe:0.098, roa:0.041, currentRatio:1.83, sharesOutstanding: 3_188_000_000, dividendYield:null, dividendPerShare:null },
  META:  { peRatio:24.8,  forwardPE:21.2, priceToSales:8.4,  pbRatio:7.2,  pegRatio:0.78, pFCF:23.1,  beta:1.42, eps:20.40, marketCap:1_286_000_000_000, week52High:571.00, week52Low:335.41, grossMargin:0.814, opMargin:0.419, netMargin:0.352, roe:0.333, roa:0.184, currentRatio:2.69, sharesOutstanding: 2_551_000_000, dividendYield:0.0039, dividendPerShare:2.00 },
  AMZN:  { peRatio:44.1,  forwardPE:33.7, priceToSales:3.2,  pbRatio:9.1,  pegRatio:1.84, pFCF:52.3,  beta:1.18, eps:4.17,  marketCap:1_934_000_000_000, week52High:201.20, week52Low:151.61, grossMargin:0.492, opMargin:0.107, netMargin:0.083, roe:0.223, roa:0.072, currentRatio:1.09, sharesOutstanding:10_466_000_000, dividendYield:null, dividendPerShare:null },
  GOOGL: { peRatio:21.1,  forwardPE:18.4, priceToSales:5.6,  pbRatio:6.8,  pegRatio:0.96, pFCF:28.7,  beta:1.06, eps:7.84,  marketCap:2_037_000_000_000, week52High:191.75, week52Low:130.67, grossMargin:0.560, opMargin:0.315, netMargin:0.232, roe:0.303, roa:0.157, currentRatio:1.97, sharesOutstanding:12_342_000_000, dividendYield:0.0048, dividendPerShare:0.80 },
  JPM:   { peRatio:12.4,  forwardPE:11.8, priceToSales:3.4,  pbRatio:2.1,  pegRatio:1.84, pFCF:null,  beta:1.12, eps:17.14, marketCap:  610_000_000_000, week52High:220.83, week52Low:172.70, grossMargin:0.612, opMargin:0.348, netMargin:0.301, roe:0.165, roa:0.012, currentRatio:null, sharesOutstanding: 2_870_000_000, dividendYield:0.0217, dividendPerShare:4.60 },
}

function computeHoldings(txs: Transaction[]): Holding[] {
  const map: Record<string, { sym: string; name: string; shares: number; totalCost: number }> = {}
  const sorted = [...txs].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  for (const tx of sorted) {
    if (!map[tx.sym]) map[tx.sym] = { sym: tx.sym, name: tx.name, shares: 0, totalCost: 0 }
    if (tx.type === 'buy') {
      map[tx.sym].totalCost += tx.shares * tx.price
      map[tx.sym].shares   += tx.shares
    } else {
      const avgCost = map[tx.sym].shares > 0 ? map[tx.sym].totalCost / map[tx.sym].shares : 0
      map[tx.sym].totalCost -= avgCost * tx.shares
      map[tx.sym].shares   -= tx.shares
    }
  }
  return Object.values(map).filter(h => h.shares > 0.0001).map(h => ({
    sym: h.sym, name: h.name, shares: h.shares,
    avgCost: h.shares > 0 ? h.totalCost / h.shares : 0,
  }))
}

const fmt$  = (v: number, dec = 2) => '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })
const fmtK  = (v: number) => v >= 1e12 ? `$${(v/1e12).toFixed(2)}T` : v >= 1e9 ? `$${(v/1e9).toFixed(1)}B` : v >= 1e6 ? `$${(v/1e6).toFixed(0)}M` : `$${v.toFixed(0)}`
const fmtPct = (v: number | null | undefined) => v != null ? `${(v * 100).toFixed(1)}%` : '—'
const sign  = (v: number) => v >= 0 ? '+' : ''
const green = 'var(--green)'; const red = 'var(--red)'
const col   = (v: number) => v >= 0 ? green : red

export default function PortfolioPage() {
  const { isPro, ready } = usePlan()
  const [mode,         setMode]         = useState<'demo'|'linked'|'manual'>('demo')

  // mode stays 'demo' by default so mock data always shows
  const [quotes,       setQuotes]       = useState<Record<string, Quote>>(MOCK_QUOTES_PORT)
  const [profiles,     setProfiles]     = useState<Record<string, Profile>>(MOCK_PROFILES_PORT)
  const [loading,      setLoading]      = useState(false)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [snapStatus,   setSnapStatus]   = useState<'idle'|'connecting'|'waiting'|'connected'|'error'>('idle')
  const [snapHoldings, setSnapHoldings] = useState<Holding[]>([])
  const [activeCols,   setActiveCols]   = useState<Set<string>>(new Set())
  const [showCols,     setShowCols]     = useState(false)
  const [showAddTx,    setShowAddTx]    = useState(false)
  const [showTxList,   setShowTxList]   = useState(false)
  const [sortCol,      setSortCol]      = useState('value')
  const [sortAsc,      setSortAsc]      = useState(false)
  const [txForm, setTxForm] = useState({ sym: '', name: '', type: 'buy' as 'buy'|'sell', shares: '', price: '', date: new Date().toISOString().slice(0,10) })
  const colRef = useRef<HTMLDivElement>(null)

  // ── Improvement #1: Investment style framework ──
  const [framework, setFramework] = useState<'All'|'Value'|'Growth'|'Dividend'|'Momentum'>('All')

  // ── Improvement #3: Scenario probability sliders ──
  const [bearProb, setBearProb] = useState(25)
  const [bullProb, setBullProb] = useState(25)

  // ── Improvement #8: Target prices ──
  const [targetPrices,  setTargetPrices]  = useState<Record<string,string>>({})
  const [editingTarget, setEditingTarget] = useState<string|null>(null)

  useEffect(() => {
    const saved = localStorage.getItem('am_transactions')
    if (saved) try { setTransactions(JSON.parse(saved)) } catch {}
    // #7: persist mode
    const savedMode = localStorage.getItem('am_portfolio_mode')
    if (savedMode) setMode(savedMode as 'demo'|'linked'|'manual')
    // #8: persist target prices
    const savedTargets = localStorage.getItem('am_target_prices')
    if (savedTargets) try { setTargetPrices(JSON.parse(savedTargets)) } catch {}
    // #1: persist framework
    const savedFramework = localStorage.getItem('am_portfolio_framework')
    if (savedFramework) setFramework(savedFramework as 'All'|'Value'|'Growth'|'Dividend'|'Momentum')
  }, [])

  const saveTx = useCallback((txs: Transaction[]) => {
    setTransactions(txs)
    localStorage.setItem('am_transactions', JSON.stringify(txs))
  }, [])

  const saveTargetPrices = useCallback((tp: Record<string,string>) => {
    setTargetPrices(tp)
    localStorage.setItem('am_target_prices', JSON.stringify(tp))
  }, [])

  // #1: framework → auto-enable columns
  useEffect(() => {
    if (framework === 'All') return
    const map: Record<string, Set<string>> = {
      Value:    new Set(['pe','fwdPe','pb','ps','pfcf']),
      Growth:   new Set(['grossMargin','opMargin','netMargin','roe']),
      Dividend: new Set(['divYield','divPerShare','pfcf','currentRatio']),
      Momentum: new Set(['beta','capm','w52Hi','w52Lo']),
    }
    setActiveCols(map[framework] ?? new Set())
  }, [framework])

  // #3: derived scenario values
  const baseProb = Math.max(0, 100 - bearProb - bullProb)
  const probWeightedCagr = (-0.05 * bearProb/100) + (0.10 * baseProb/100) + (0.20 * bullProb/100)

  const holdings: Holding[] = mode === 'demo' ? DEMO
    : mode === 'manual' ? computeHoldings(transactions)
    : snapHoldings

  useEffect(() => {
    const syms = holdings.map(h => h.sym)
    if (!syms.length) { setLoading(false); return }
    const all = [...syms, '^TNX'].join(',')
    fetch(`/api/quotes?symbols=${all}`)
      .then(r => r.json())
      .then((data: Quote[]) => {
        if (!Array.isArray(data)) return
        // Start from mock, overlay any real quotes on top
        const map: Record<string, Quote> = { ...MOCK_QUOTES_PORT }
        data.forEach(q => { if (q && q.symbol && q.price != null) map[q.symbol] = q })
        setQuotes(map)
      })
      .catch(() => {})
    fetch(`/api/profiles?symbols=${syms.join(',')}`)
      .then(r => r.json())
      .then((data: Record<string, Profile>) => {
        if (!data || typeof data !== 'object' || Array.isArray(data)) return
        // Start from mock, overlay only valid (non-null) real profiles
        const merged: Record<string, Profile> = { ...MOCK_PROFILES_PORT }
        Object.entries(data).forEach(([k, v]) => { if (v && typeof v === 'object') merged[k] = v as Profile })
        setProfiles(merged)
      })
      .catch(() => {})
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, transactions, snapHoldings])

  useEffect(() => {
    function handler(e: MouseEvent) { if (colRef.current && !colRef.current.contains(e.target as Node)) setShowCols(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  async function connectSnap() {
    setSnapStatus('connecting')
    try {
      await fetch('/api/snaptrade/register', { method: 'POST' })
      const res  = await fetch('/api/snaptrade/connect')
      const data = await res.json()
      if (data.url) { window.open(data.url, '_blank'); setSnapStatus('waiting') }
      else setSnapStatus('error')
    } catch { setSnapStatus('error') }
  }

  async function fetchSnapHoldings() {
    try {
      const res  = await fetch('/api/snaptrade/holdings')
      const data = await res.json()
      if (data.connected && data.holdings?.length) {
        setSnapHoldings(data.holdings.map((h: { symbol: string; description: string; quantity: number; price: number }) => ({
          sym: h.symbol, name: h.description, shares: h.quantity, avgCost: h.price,
        })))
        setSnapStatus('connected')
      } else setSnapStatus('waiting')
    } catch { setSnapStatus('error') }
  }

  const rf   = (quotes['^TNX']?.price ?? 4.5) / 100
  const rows = holdings.map(h => {
    const q        = quotes[h.sym]
    const p        = profiles[h.sym]
    const price    = q?.price ?? h.avgCost
    const value    = price * h.shares
    const cost     = h.avgCost * h.shares
    const gainAmt  = value - cost
    const gainPct  = cost > 0 ? (gainAmt / cost) * 100 : 0
    const dayChgAmt = (q?.change ?? 0) * h.shares
    const dayChgPct = q?.changePercentage ?? 0
    const beta     = p?.beta ?? 1.0
    const capm     = (rf + beta * (0.10 - rf)) * 100
    return { ...h, price, value, cost, gainAmt, gainPct, dayChgAmt, dayChgPct, beta, capm, p }
  })

  const totalValue   = rows.reduce((s, r) => s + r.value, 0)
  const totalCost    = rows.reduce((s, r) => s + r.cost,  0)
  const totalGain    = totalValue - totalCost
  const totalGainPct = totalCost > 0 ? (totalGain / totalCost) * 100 : 0
  const todayGain    = rows.reduce((s, r) => s + r.dayChgAmt, 0)
  const todayPct     = (totalValue - todayGain) > 0 ? (todayGain / (totalValue - todayGain)) * 100 : 0

  function toggleSort(c: string) {
    if (sortCol === c) setSortAsc(a => !a)
    else { setSortCol(c); setSortAsc(false) }
  }
  const sorted = [...rows].sort((a, b) => {
    const map: Record<string, number> = {
      value: a.value - b.value, gainPct: a.gainPct - b.gainPct,
      gainAmt: a.gainAmt - b.gainAmt, price: a.price - b.price,
      dayChgPct: a.dayChgPct - b.dayChgPct, shares: a.shares - b.shares,
      pe: (a.p?.peRatio ?? 0) - (b.p?.peRatio ?? 0),
    }
    const diff = map[sortCol] ?? (a.sym.localeCompare(b.sym))
    return sortAsc ? diff : -diff
  })

  function Th({ id, label, right = true, className = '', tooltip }: { id: string; label: string; right?: boolean; className?: string; tooltip?: string }) {
    const active = sortCol === id
    return (
      <th className={`px-3 py-2.5 text-[9px] uppercase tracking-wide font-semibold cursor-pointer select-none whitespace-nowrap ${right ? 'text-right' : 'text-left'} ${className}`}
        style={{ color: active ? 'var(--gold)' : 'var(--text-faint)' }}
        onClick={() => toggleSort(id)}>
        {label}{active ? (sortAsc ? ' ↑' : ' ↓') : ''}
        {tooltip && (
          <span title={tooltip} className="w-3.5 h-3.5 rounded-full text-[8px] font-bold inline-flex items-center justify-center ml-1 cursor-help opacity-50 hover:opacity-100"
            style={{ background: 'var(--border-dim)' }}>?</span>
        )}
      </th>
    )
  }

  function submitTx(e: React.FormEvent) {
    e.preventDefault()
    const shares = parseFloat(txForm.shares)
    const price  = parseFloat(txForm.price)
    if (!txForm.sym || isNaN(shares) || isNaN(price) || !txForm.date) return
    const newTx: Transaction = { id: Date.now().toString(), sym: txForm.sym.toUpperCase(), name: txForm.name || txForm.sym.toUpperCase(), type: txForm.type, shares, price, date: txForm.date }
    saveTx([...transactions, newTx])
    setTxForm(f => ({ ...f, sym: '', name: '', shares: '', price: '', date: new Date().toISOString().slice(0,10) }))
    setShowAddTx(false)
  }

  function deleteTx(id: string) { saveTx(transactions.filter(t => t.id !== id)) }

  const noHoldings = !loading && rows.length === 0
  const totalActiveCols = activeCols.size

  // ── Portfolio Intelligence ─────────────────────────────────────────────
  const SECTOR_MAP: Record<string, string> = {
    AAPL:'Tech', MSFT:'Tech', GOOGL:'Tech', META:'Tech', NVDA:'Tech', AMD:'Tech', INTC:'Tech', CRM:'Tech', ORCL:'Tech',
    AMZN:'Consumer', WMT:'Consumer', COST:'Consumer', TGT:'Consumer', SBUX:'Consumer', NKE:'Consumer',
    TSLA:'Auto', GM:'Auto', F:'Auto',
    JPM:'Finance', BAC:'Finance', GS:'Finance', WFC:'Finance', V:'Finance', MA:'Finance', BRK:'Finance',
    JNJ:'Healthcare', PFE:'Healthcare', UNH:'Healthcare', ABBV:'Healthcare', MRK:'Healthcare',
    XOM:'Energy', CVX:'Energy', COP:'Energy',
    DIS:'Media', NFLX:'Media', SPOT:'Media',
  }
  const SECTOR_COLORS: Record<string, string> = {
    Tech:'#4F9EF0', Finance:'#C9A84C', Consumer:'#1DB96A', Auto:'#8B7CF6',
    Healthcare:'#E8A830', Energy:'#E8394D', Media:'#f472b6', Other:'#6b7280',
  }
  const portBeta = totalValue > 0 ? rows.reduce((s, r) => s + r.beta * (r.value / totalValue), 0) : 1
  const sectorWeights = rows.reduce((acc, r) => {
    const s = SECTOR_MAP[r.sym] ?? 'Other'
    acc[s] = (acc[s] ?? 0) + (totalValue > 0 ? r.value / totalValue * 100 : 0)
    return acc
  }, {} as Record<string, number>)
  const topHolder = rows.length > 0 ? rows.reduce((best, r) => r.value > best.value ? r : best, rows[0]) : null
  const topWeight = totalValue > 0 && topHolder ? topHolder.value / totalValue * 100 : 0
  const wtAvg = (field: (p: Profile | undefined | null) => number | null | undefined) =>
    totalValue > 0 ? rows.reduce((s, r) => s + ((field(r.p) ?? 0) * r.value / totalValue), 0) : 0
  const avgGM  = wtAvg(p => p?.grossMargin) * 100
  const avgROE = wtAvg(p => p?.roe) * 100
  const avgCR  = wtAvg(p => p?.currentRatio)
  const portScore = Math.round(
    Math.min(avgGM / 60 * 100, 100) * 0.35 +
    Math.min(Math.max(avgROE, 0) / 25 * 100, 100) * 0.25 +
    Math.min(avgCR / 2 * 100, 100) * 0.20 +
    Math.min(rows.length / 10 * 100, 100) * 0.20
  )
  const portGrade = portScore >= 80 ? 'A' : portScore >= 65 ? 'B' : portScore >= 50 ? 'C' : 'D'
  const portScoreColor = portScore >= 80 ? green : portScore >= 65 ? 'var(--gold)' : 'var(--red)'
  const impliedGrowthRate = (pe?: number | null, fwdPe?: number | null) =>
    pe && fwdPe && fwdPe > 0 && pe > fwdPe ? Math.min(Math.max((pe / fwdPe - 1) / 2, 0.05), 0.30) : 0.10
  const qualityStars = (gm?: number | null, roe?: number | null, cr?: number | null) => {
    let s = 0
    if ((gm ?? 0) > 0.40) s++; if ((gm ?? 0) > 0.60) s++
    if ((roe ?? 0) > 0.15) s++; if ((roe ?? 0) > 0.25) s++
    if ((cr ?? 0) > 1.5) s++
    return s
  }
  const moatLabel = (gm?: number | null) => (gm ?? 0) > 0.50 ? 'Wide' : (gm ?? 0) > 0.30 ? 'Narrow' : 'None'
  const moatColor = (gm?: number | null) => (gm ?? 0) > 0.50 ? green : (gm ?? 0) > 0.30 ? 'var(--gold)' : 'var(--text-faint)'

  // Scenario card badges — assigned once per render from rows
  const scenarioBadges: Record<string, { label: string; borderColor: string }> = (() => {
    const b: Record<string, { label: string; borderColor: string }> = {}
    if (!rows.length) return b
    const rm = rows.map(r => ({
      sym: r.sym, beta: r.beta, value: r.value,
      g: impliedGrowthRate(r.p?.peRatio, r.p?.forwardPE),
      stars: qualityStars(r.p?.grossMargin, r.p?.roe, r.p?.currentRatio),
      gm: r.p?.grossMargin ?? 0,
    }))
    const byUpside = [...rm].sort((a, x) => (x.value * Math.pow(1+x.g,5) - x.value) - (a.value * Math.pow(1+a.g,5) - a.value))
    if (byUpside[0]) b[byUpside[0].sym] = { label: 'Highest Upside', borderColor: 'var(--green)' }
    const byBeta = [...rm].filter(r => !b[r.sym]).sort((a, x) => x.beta - a.beta)
    if (byBeta[0]?.beta > 1.4) b[byBeta[0].sym] = { label: 'High Risk', borderColor: 'var(--gold)' }
    const byRA = [...rm].filter(r => !b[r.sym]).sort((a, x) => (x.g / Math.max(x.beta, 0.1)) - (a.g / Math.max(a.beta, 0.1)))
    if (byRA[0]) b[byRA[0].sym] = { label: 'Best Risk-Adj.', borderColor: '#60A5FA' }
    const byQ = [...rm].filter(r => !b[r.sym]).sort((a, x) => x.stars - a.stars)
    if (byQ[0]) b[byQ[0].sym] = { label: 'Quality Hold', borderColor: '#A78BFA' }
    rm.filter(r => !b[r.sym]).forEach(r => {
      b[r.sym] = r.gm > 0.40
        ? { label: 'Strong', borderColor: '#10B981' }
        : { label: 'Hold',   borderColor: 'var(--border)' }
    })
    return b
  })()

  // #6: Annual dividend income
  const annualDivIncome = holdings.reduce((s, h) => {
    const p = profiles[h.sym]
    return s + ((p?.dividendPerShare ?? 0) * h.shares)
  }, 0)

  // #4: Health improvement suggestions
  const suggestions: { text: string; pts: number }[] = []
  if (rows.length < 8) suggestions.push({ text: `Add ${8 - rows.length} more position${8-rows.length>1?'s':''} to improve diversification`, pts: Math.min((8-rows.length)*3,15) })
  if (topWeight > 20 && topHolder) suggestions.push({ text: `Trim ${topHolder.sym} below 20% concentration`, pts: 8 })
  if (avgGM < 40) suggestions.push({ text: 'Rotate into higher-margin businesses (target >40% gross margin)', pts: 7 })
  if (portBeta > 1.3) suggestions.push({ text: 'Add a lower-beta position to reduce portfolio volatility', pts: 6 })
  if (avgROE < 15) suggestions.push({ text: 'Focus on higher ROE companies (target >15%)', pts: 5 })
  const top3Suggestions = suggestions.sort((a,b) => b.pts - a.pts).slice(0, 3)

  return (
    <AppShell>
      <div className="w-full">

        {/* ── Header ───────────────────────────────────────────────────────── */}
        <div className="flex items-end justify-between mb-6">
          <div>
            <div className="text-[9px] uppercase tracking-[2px] mb-1" style={{ color: 'var(--gold)' }}>Investments</div>
            <h1 className="font-serif text-3xl">My Portfolio</h1>
          </div>
          <div className="flex rounded-xl overflow-hidden" style={{ border: '1px solid var(--border-dim)', background: 'var(--surface2)' }}>
            {(isPro
              ? [['demo','Demo'],['linked','Link Brokerage'],['manual','Manual Entry']] as const
              : [['manual','Manual Entry']] as const
            ).map(([m, label]) => (
              <button key={m} onClick={() => { const mv = m as 'demo'|'linked'|'manual'; setMode(mv); localStorage.setItem('am_portfolio_mode', mv) }}
                className="px-4 py-2 text-[12px] font-medium transition-colors"
                style={{ background: mode === m ? 'var(--gold)' : 'transparent', color: mode === m ? '#000' : 'var(--text-dim)' }}>
                {label}
              </button>
            ))}
            {!isPro && (
              <div className="flex items-center gap-1.5 px-3 text-[10px] font-semibold" style={{ color: 'var(--text-faint)', borderLeft: '1px solid var(--border-dim)' }}>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                Demo & Brokerage — Pro
              </div>
            )}
          </div>
        </div>

        {/* ── Investment style framework tabs (#1) ─────────────────────────── */}
        <div className="flex items-center gap-2 mb-4">
          {(['All','Value','Growth','Dividend','Momentum'] as const).map(f => (
            <button key={f}
              onClick={() => { setFramework(f); localStorage.setItem('am_portfolio_framework', f) }}
              className="px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors"
              style={{
                background: framework === f ? 'var(--gold)' : 'var(--surface2)',
                color: framework === f ? '#000' : 'var(--text-dim)',
                border: `1px solid ${framework === f ? 'var(--gold)' : 'var(--border-dim)'}`,
              }}>
              {f}
            </button>
          ))}
        </div>

        {/* ── Summary stats ────────────────────────────────────────────────── */}
        <div className="grid grid-cols-5 gap-4 mb-6">
          {[
            { label: 'Portfolio Value', value: `$${totalValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}`, sub: `${holdings.length} positions`, color: 'var(--text)' },
            { label: "Today's Gain",    value: `${sign(todayGain)}$${Math.abs(todayGain).toLocaleString('en-US', { maximumFractionDigits: 0 })}`, sub: `${sign(todayPct)}${todayPct.toFixed(2)}%`, color: col(todayGain) },
            { label: 'Total Return',    value: `${sign(totalGain)}$${Math.abs(totalGain).toLocaleString('en-US', { maximumFractionDigits: 0 })}`, sub: 'all time', color: col(totalGain) },
            { label: 'Return %',        value: `${sign(totalGainPct)}${totalGainPct.toFixed(2)}%`, sub: 'vs cost basis', color: col(totalGainPct) },
            { label: 'Annual Dividends', value: annualDivIncome > 0 ? fmt$(annualDivIncome, 0) : '$0', sub: `${holdings.length} positions`, color: 'var(--gold)' },
          ].map(s => (
            <div key={s.label} className="card p-5">
              <div className="text-[10px] uppercase tracking-wide mb-2" style={{ color: 'var(--text-faint)' }}>{s.label}</div>
              <div className="font-mono text-xl font-semibold mb-0.5" style={{ color: s.color }}>{s.value}</div>
              <div className="text-[11px]" style={{ color: s.color !== 'var(--text)' ? s.color : 'var(--text-faint)', opacity: 0.8 }}>{s.sub}</div>
            </div>
          ))}
        </div>

        {/* ── Link Brokerage section ────────────────────────────────────────── */}
        {mode === 'linked' && snapStatus !== 'connected' && (
          <div className="card p-6 mb-6">
            <div className="flex items-start gap-6">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <div className="text-[10px] uppercase tracking-wide font-semibold px-2 py-0.5 rounded" style={{ background: 'rgba(217,178,106,0.15)', color: 'var(--gold)' }}>
                    Powered by SnapTrade
                  </div>
                </div>
                <h2 className="font-semibold text-[16px] mt-2 mb-1">Connect Your Brokerage</h2>
                <p className="text-[13px] mb-4" style={{ color: 'var(--text-faint)' }}>
                  Securely link your brokerage account to automatically sync your holdings, cost basis, and transaction history. Read-only access — we never trade on your behalf.
                </p>
                <div className="flex flex-wrap gap-2 mb-5">
                  {BROKERAGES.map(b => (
                    <span key={b} className="px-2.5 py-1 rounded-lg text-[11px]"
                      style={{ background: 'var(--surface2)', border: '1px solid var(--border-dim)', color: 'var(--text-dim)' }}>{b}</span>
                  ))}
                  <span className="px-2.5 py-1 rounded-lg text-[11px]" style={{ background: 'var(--surface2)', border: '1px solid var(--border-dim)', color: 'var(--text-faint)' }}>+ 100 more</span>
                </div>
                <div className="flex items-center gap-3">
                  {snapStatus === 'idle' || snapStatus === 'error' ? (
                    <button onClick={connectSnap}
                      className="px-5 py-2.5 rounded-lg text-[13px] font-semibold"
                      style={{ background: 'var(--gold)', color: '#000' }}>
                      Connect Brokerage →
                    </button>
                  ) : snapStatus === 'connecting' ? (
                    <button disabled className="px-5 py-2.5 rounded-lg text-[13px] font-semibold" style={{ background: 'var(--surface2)', color: 'var(--text-faint)', border: '1px solid var(--border-dim)' }}>
                      Opening portal…
                    </button>
                  ) : (
                    <>
                      <div className="text-[13px]" style={{ color: 'var(--text-faint)' }}>Connected your account in the portal?</div>
                      <button onClick={fetchSnapHoldings}
                        className="px-4 py-2 rounded-lg text-[13px] font-semibold"
                        style={{ background: 'var(--gold)', color: '#000' }}>
                        Load My Holdings →
                      </button>
                    </>
                  )}
                  {snapStatus === 'error' && <span className="text-[12px]" style={{ color: red }}>Connection failed — make sure you&apos;re signed in.</span>}
                </div>
              </div>
              <div className="hidden lg:flex flex-col gap-2 text-[12px]" style={{ color: 'var(--text-faint)', minWidth: 200 }}>
                {['Bank-level encryption','Read-only access','Instant sync','Supports 12,000+ securities'].map(f => (
                  <div key={f} className="flex items-center gap-2">
                    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="var(--green)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 8l4 4 8-8"/></svg>
                    {f}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Manual entry toolbar ──────────────────────────────────────────── */}
        {mode === 'manual' && (
          <div className="flex items-center gap-3 mb-6">
            <button onClick={() => setShowAddTx(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-semibold"
              style={{ background: 'var(--gold)', color: '#000' }}>
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M8 2v12M2 8h12"/></svg>
              Add Transaction
            </button>
            {transactions.length > 0 && (
              <button onClick={() => setShowTxList(v => !v)}
                className="px-4 py-2 rounded-lg text-[13px] transition-colors"
                style={{ background: 'var(--surface2)', border: '1px solid var(--border-dim)', color: 'var(--text-dim)' }}>
                {showTxList ? 'Hide' : 'View'} Transactions ({transactions.length})
              </button>
            )}
          </div>
        )}

        {/* ── Transaction history ───────────────────────────────────────────── */}
        {mode === 'manual' && showTxList && transactions.length > 0 && (
          <div className="card overflow-hidden mb-6">
            <div className="px-4 py-3 text-[11px] uppercase tracking-wide font-semibold" style={{ borderBottom: '1px solid var(--border-dim)', color: 'var(--text-faint)' }}>
              Transaction History
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-dim)', background: 'var(--surface2)' }}>
                    {['Date','Symbol','Type','Shares','Price','Total',''].map(h => (
                      <th key={h} className={`px-4 py-2 text-[9px] uppercase tracking-wide font-semibold whitespace-nowrap ${h === '' ? '' : 'text-left'}`} style={{ color: 'var(--text-faint)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...transactions].sort((a,b)=>b.date.localeCompare(a.date)).map((tx, i) => (
                    <tr key={tx.id} style={{ borderBottom: i < transactions.length-1 ? '1px solid var(--border-dim)' : 'none' }}>
                      <td className="px-4 py-2.5 font-mono text-[12px] whitespace-nowrap" style={{ color: 'var(--text-faint)' }}>{tx.date}</td>
                      <td className="px-4 py-2.5 font-mono text-[12px] font-semibold whitespace-nowrap" style={{ color: 'var(--gold)' }}>{tx.sym}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase"
                          style={{ background: tx.type === 'buy' ? 'rgba(34,200,122,0.12)' : 'rgba(255,79,106,0.12)', color: tx.type === 'buy' ? green : red }}>
                          {tx.type}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[12px] whitespace-nowrap">{tx.shares.toFixed(4)}</td>
                      <td className="px-4 py-2.5 font-mono text-[12px] whitespace-nowrap">{fmt$(tx.price)}</td>
                      <td className="px-4 py-2.5 font-mono text-[12px] whitespace-nowrap">{fmt$(tx.shares * tx.price, 0)}</td>
                      <td className="px-4 py-2.5">
                        <button onClick={() => deleteTx(tx.id)} className="text-[11px] transition-colors" style={{ color: 'var(--text-faint)' }}
                          onMouseEnter={e => (e.currentTarget.style.color = red)}
                          onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-faint)')}>✕</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── Holdings table ────────────────────────────────────────────────── */}
        {(mode !== 'linked' || snapStatus === 'connected') && (
          <div className="card overflow-hidden">
            {/* Toolbar */}
            <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid var(--border-dim)' }}>
              <div className="text-[13px] font-semibold flex items-center">
                Holdings
                {mode === 'demo' && <span className="ml-2 text-[10px] px-2 py-0.5 rounded" style={{ background: 'rgba(217,178,106,0.12)', color: 'var(--gold)' }}>Demo</span>}
                <span className="text-[9px] px-2 py-0.5 rounded-full ml-2" style={{ background: 'var(--surface2)', color: 'var(--text-faint)', border: '1px solid var(--border-dim)' }}>
                  {mode === 'demo' ? 'Demo data' : 'Live · just now'}
                </span>
              </div>
              <div ref={colRef} className="relative">
                <button onClick={() => setShowCols(v => !v)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] transition-colors"
                  style={{ background: 'var(--surface2)', border: '1px solid var(--border-dim)', color: 'var(--text-dim)' }}>
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><rect x="1" y="3" width="14" height="2" rx="1"/><rect x="1" y="7" width="14" height="2" rx="1"/><rect x="1" y="11" width="14" height="2" rx="1"/></svg>
                  Columns {totalActiveCols > 0 && `+${totalActiveCols}`}
                </button>
                {showCols && (
                  <div className="absolute right-0 top-full mt-2 rounded-xl shadow-2xl z-50 w-64"
                    style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)' }}>
                    <div className="px-3 pt-3 pb-1 text-[10px] uppercase tracking-wide font-semibold" style={{ color: 'var(--text-faint)' }}>
                      Optional Columns
                    </div>
                    <div className="max-h-96 overflow-y-auto pb-2">
                      {OPTIONAL_COL_GROUPS.map(group => (
                        <div key={group.label} className="px-3 pt-3">
                          <div className="text-[9px] uppercase tracking-widest mb-1.5 font-bold" style={{ color: 'var(--gold)', opacity: 0.7 }}>{group.label}</div>
                          {group.cols.map(c => {
                            const locked = !isPro && !FREE_OPTIONAL_COLS.has(c.id)
                            return (
                              <label key={c.id} className={`flex items-center gap-2.5 px-1 py-1.5 rounded transition-colors ${locked ? 'opacity-40' : 'cursor-pointer hover:bg-white/[0.04]'}`}>
                                <input type="checkbox" checked={activeCols.has(c.id)} disabled={locked}
                                  onChange={e => setActiveCols(prev => { const s = new Set(prev); e.target.checked ? s.add(c.id) : s.delete(c.id); return s })}
                                  className="rounded" style={{ accentColor: 'var(--gold)' }} />
                                <span className="text-[12px] flex-1" style={{ color: 'var(--text-dim)' }}>{c.label}</span>
                                {locked && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--text-faint)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>}
                              </label>
                            )
                          })}
                        </div>
                      ))}
                    </div>
                    {totalActiveCols > 0 && (
                      <div className="px-3 pb-3 pt-1" style={{ borderTop: '1px solid var(--border-dim)' }}>
                        <button onClick={() => setActiveCols(new Set())} className="w-full py-1.5 text-[11px] rounded-lg mt-1" style={{ color: 'var(--text-faint)', background: 'var(--surface2)' }}>
                          Clear all ({totalActiveCols})
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Scrollable table */}
            <div className="overflow-x-auto"
              style={{ scrollbarWidth: 'thin', scrollbarColor: 'var(--border-dim) transparent' }}>
              <table className="min-w-full">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-dim)', background: 'var(--surface2)' }}>
                    {/* Default columns */}
                    <Th id="sym"       label="Position"    right={false} className="pl-4 sticky left-0" tooltip="Your holding — click to open full stock analysis" />
                    <Th id="shares"    label="Shares"    tooltip="Number of shares you own" />
                    <Th id="avgCost"   label="Avg Price" tooltip="Your average purchase price per share" />
                    <Th id="price"     label="Cur Price" tooltip="Current market price" />
                    <Th id="pct"       label="% Portfolio" tooltip="This position as % of total portfolio value" />
                    <Th id="value"     label="USD Value" tooltip="Current market value of this position" />
                    <Th id="dayChgPct" label="Day Change" tooltip="Today's price movement for this holding" />
                    <Th id="gainAmt"   label="Gain / Loss $" tooltip="Dollar profit or loss vs your average cost" />
                    <Th id="gainPct"   label="Gain / Loss %" tooltip="Percentage return vs your average cost" />
                    <Th id="myTarget"  label="My Target" tooltip="Your personal price target for this holding. Stored locally." />
                    {/* Valuation */}
                    {activeCols.has('pe')           && <Th id="pe"           label="P/E"    tooltip="Price-to-Earnings — how much you pay per $1 of profit. Lower = cheaper" />}
                    {activeCols.has('fwdPe')        && <Th id="fwdPe"        label="Fwd P/E" tooltip="Forward P/E using next year's estimated earnings. Lower = cheaper" />}
                    {activeCols.has('ps')           && <Th id="ps"           label="P/S"    tooltip="Price-to-Sales — useful for unprofitable growth companies" />}
                    {activeCols.has('pb')           && <Th id="pb"           label="P/B"    tooltip="Price-to-Book — compares price to net assets. <1 = potential value" />}
                    {activeCols.has('peg')          && <Th id="peg"          label="PEG"    tooltip="P/E divided by growth rate. <1 = potentially undervalued growth stock" />}
                    {activeCols.has('pfcf')         && <Th id="pfcf"         label="P/FCF"  tooltip="Price-to-Free-Cash-Flow — how expensive vs cash generation" />}
                    {/* Profitability */}
                    {activeCols.has('grossMargin')  && <Th id="grossMargin"  label="Gross %" tooltip="Revenue minus cost of goods sold, as %. Higher = stronger pricing power" />}
                    {activeCols.has('opMargin')     && <Th id="opMargin"     label="Op %"   tooltip="Operating profit margin — efficiency before interest/taxes" />}
                    {activeCols.has('netMargin')    && <Th id="netMargin"    label="Net %"  tooltip="Net profit margin — bottom line profitability" />}
                    {activeCols.has('roe')          && <Th id="roe"          label="ROE"    tooltip="Return on Equity — profit generated per dollar of shareholder equity" />}
                    {activeCols.has('roa')          && <Th id="roa"          label="ROA"    tooltip="Return on Assets — how efficiently assets generate profit" />}
                    {activeCols.has('eps')          && <Th id="eps"          label="EPS"    tooltip="Earnings per share (trailing twelve months)" />}
                    {/* Market Info */}
                    {activeCols.has('mktCap')       && <Th id="mktCap"       label="Mkt Cap"    tooltip="Total market value of all shares outstanding" />}
                    {activeCols.has('beta')         && <Th id="beta"         label="Beta"       tooltip="Volatility relative to the S&P 500. >1 = more volatile than market" />}
                    {activeCols.has('capm')         && <Th id="capm"         label="CAPM"       tooltip="Capital Asset Pricing Model expected return based on beta and risk-free rate" />}
                    {activeCols.has('sharesOut')    && <Th id="sharesOut"    label="Shares Out" />}
                    {/* Financial Health */}
                    {activeCols.has('currentRatio') && <Th id="currentRatio" label="Curr Ratio" tooltip="Current assets ÷ current liabilities. >1.5 = financially healthy" />}
                    {/* 52W */}
                    {activeCols.has('w52Hi')        && <Th id="w52Hi"        label="52W High" tooltip="Highest price in the last 52 weeks" />}
                    {activeCols.has('w52Lo')        && <Th id="w52Lo"        label="52W Low"  tooltip="Lowest price in the last 52 weeks" />}
                    {/* Dividends */}
                    {activeCols.has('divYield')     && <Th id="divYield"     label="Div Yield"  tooltip="Annual dividends as % of current price" />}
                    {activeCols.has('divPerShare')  && <Th id="divPerShare"  label="Div/Share"  tooltip="Annual dividend paid per share" />}
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? Array.from({ length: 6 }).map((_, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid var(--border-dim)' }}>
                        {Array.from({ length: 9 + totalActiveCols }).map((_, j) => (
                          <td key={j} className="px-3 py-3"><div className="h-3 rounded animate-pulse ml-auto" style={{ background: 'var(--surface2)', width: j === 0 ? 120 : 60 }} /></td>
                        ))}
                      </tr>
                    ))
                    : noHoldings
                    ? (
                      <tr><td colSpan={31} className="px-4 py-12 text-center text-[13px]" style={{ color: 'var(--text-faint)' }}>
                        {mode === 'manual' ? 'No holdings yet — add your first transaction above.' : 'No holdings found.'}
                      </td></tr>
                    )
                    : sorted.map((r, i) => {
                      const pct    = totalValue > 0 ? (r.value / totalValue) * 100 : 0
                      const p      = r.p ?? {}
                      const isLast = i === sorted.length - 1
                      const td = 'px-3 py-3 text-right font-mono text-[12px] whitespace-nowrap'
                      return (
                        <tr key={r.sym}
                          style={{ borderBottom: isLast ? 'none' : '1px solid var(--border-dim)', background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.008)' }}>

                          {/* Position — sticky so name stays visible while scrolling */}
                          <td className="px-4 py-3 whitespace-nowrap sticky left-0" style={{ background: i % 2 === 0 ? 'var(--surface)' : 'color-mix(in srgb, var(--surface) 99%, white 1%)' }}>
                            <Link href={`/stock/${r.sym}`} className="flex items-center gap-2.5">
                              <StockLogo symbol={r.sym} size={30} rounded="rounded-lg" />
                              <div>
                                <div className="font-mono text-[12px] font-semibold" style={{ color: 'var(--gold)' }}>{r.sym}</div>
                                <div className="text-[10px] truncate max-w-[120px]" style={{ color: 'var(--text-faint)' }}>{r.name}</div>
                              </div>
                            </Link>
                          </td>

                          <td className={td}>{r.shares.toLocaleString('en-US', { maximumFractionDigits: 4 })}</td>
                          <td className={td}>{fmt$(r.avgCost)}</td>
                          <td className={td}>{fmt$(r.price)}</td>

                          {/* % of portfolio with mini bar */}
                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-16 h-1 rounded-full overflow-hidden" style={{ background: 'var(--surface2)' }}>
                                <div className="h-full rounded-full" style={{ width: `${Math.min(pct, 100)}%`, background: 'var(--gold)' }} />
                              </div>
                              <span className="font-mono text-[12px]">{pct.toFixed(1)}%</span>
                            </div>
                          </td>

                          <td className={`${td} font-semibold`}>
                            ${r.value.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                          </td>

                          {/* Day change */}
                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            <div className="font-mono text-[11px] font-semibold" style={{ color: col(r.dayChgPct) }}>
                              {sign(r.dayChgPct)}{r.dayChgPct.toFixed(2)}%
                            </div>
                            <div className="font-mono text-[10px]" style={{ color: col(r.dayChgAmt) }}>
                              {sign(r.dayChgAmt)}${Math.abs(r.dayChgAmt).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                            </div>
                          </td>

                          <td className={`${td} font-semibold`} style={{ color: col(r.gainAmt) }}>
                            {sign(r.gainAmt)}${Math.abs(r.gainAmt).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                          </td>
                          <td className={`${td} font-semibold`} style={{ color: col(r.gainPct) }}>
                            {sign(r.gainPct)}{r.gainPct.toFixed(2)}%
                          </td>

                          {/* ── My Target (#8) ── */}
                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            {editingTarget === r.sym ? (
                              <input
                                autoFocus
                                defaultValue={targetPrices[r.sym] ?? ''}
                                className="w-20 px-2 py-1 rounded text-[12px] font-mono text-right outline-none"
                                style={{ background: 'var(--bg2)', border: '1px solid var(--gold)', color: 'var(--gold)' }}
                                onBlur={e => { const v = e.target.value.trim(); const tp = { ...targetPrices }; if (v) tp[r.sym] = v; else delete tp[r.sym]; saveTargetPrices(tp); setEditingTarget(null) }}
                                onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditingTarget(null) }}
                              />
                            ) : targetPrices[r.sym] ? (
                              <span
                                className="font-mono text-[12px] cursor-pointer group"
                                style={{ color: 'var(--gold)' }}
                                onClick={() => setEditingTarget(r.sym)}>
                                ${targetPrices[r.sym]}
                                <span className="opacity-0 group-hover:opacity-100 ml-1 text-[10px]">✎</span>
                              </span>
                            ) : (
                              <button
                                className="font-mono text-[12px] opacity-40 hover:opacity-100"
                                style={{ color: 'var(--gold)' }}
                                onClick={() => setEditingTarget(r.sym)}>
                                +
                              </button>
                            )}
                          </td>

                          {/* ── Optional: Valuation ── */}
                          {activeCols.has('pe')           && <td className={td}>{p.peRatio?.toFixed(1)        ?? '—'}</td>}
                          {activeCols.has('fwdPe')        && <td className={td}>{p.forwardPE?.toFixed(1)      ?? '—'}</td>}
                          {activeCols.has('ps')           && <td className={td}>{p.priceToSales?.toFixed(1)   ?? '—'}</td>}
                          {activeCols.has('pb')           && <td className={td}>{p.pbRatio?.toFixed(1)        ?? '—'}</td>}
                          {activeCols.has('peg')          && <td className={td}>{p.pegRatio?.toFixed(2)       ?? '—'}</td>}
                          {activeCols.has('pfcf')         && <td className={td}>{p.pFCF?.toFixed(1)           ?? '—'}</td>}

                          {/* ── Optional: Profitability ── */}
                          {activeCols.has('grossMargin')  && <td className={td}>{fmtPct(p.grossMargin)}</td>}
                          {activeCols.has('opMargin')     && <td className={td}>{fmtPct(p.opMargin)}</td>}
                          {activeCols.has('netMargin')    && <td className={td}>{fmtPct(p.netMargin)}</td>}
                          {activeCols.has('roe')          && <td className={td}>{fmtPct(p.roe)}</td>}
                          {activeCols.has('roa')          && <td className={td}>{fmtPct(p.roa)}</td>}
                          {activeCols.has('eps')          && <td className={td}>{p.eps != null ? `$${p.eps.toFixed(2)}` : '—'}</td>}

                          {/* ── Optional: Market Info ── */}
                          {activeCols.has('mktCap')       && <td className={td}>{p.marketCap ? fmtK(p.marketCap) : '—'}</td>}
                          {activeCols.has('beta')         && <td className={td}>{p.beta?.toFixed(2) ?? '—'}</td>}
                          {activeCols.has('capm')         && <td className={`${td} font-semibold`} style={{ color: 'var(--gold)' }}>{r.capm.toFixed(1)}%</td>}
                          {activeCols.has('sharesOut')    && <td className={td}>{p.sharesOutstanding ? fmtK(p.sharesOutstanding).replace('$','') : '—'}</td>}

                          {/* ── Optional: Financial Health ── */}
                          {activeCols.has('currentRatio') && <td className={td}>{p.currentRatio?.toFixed(2) ?? '—'}</td>}

                          {/* ── Optional: 52W ── */}
                          {activeCols.has('w52Hi')        && <td className={td}>{p.week52High ? fmt$(p.week52High) : '—'}</td>}
                          {activeCols.has('w52Lo')        && <td className={td}>{p.week52Low  ? fmt$(p.week52Low)  : '—'}</td>}

                          {/* ── Optional: Dividends ── */}
                          {activeCols.has('divYield')    && <td className={td}>{p.dividendYield != null ? `${(p.dividendYield * 100).toFixed(2)}%` : '—'}</td>}
                          {activeCols.has('divPerShare') && <td className={td}>{p.dividendPerShare != null ? fmt$(p.dividendPerShare) : '—'}</td>}
                        </tr>
                      )
                    })
                  }
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ══ Portfolio Intelligence ════════════════════════════════════════════ */}
      {rows.length > 0 && (
        <div className="space-y-4 mt-6">

          {/* 1 — Health Overview */}
          <div className="card p-5">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="text-[9px] uppercase tracking-[2px] mb-0.5" style={{ color: 'var(--gold)' }}>Portfolio Intelligence</div>
                <h2 className="font-serif text-[18px]">Health Overview</h2>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex flex-col items-center">
                  <div className="relative w-14 h-14">
                    <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
                      <circle cx="28" cy="28" r="22" fill="none" strokeWidth="4" stroke="var(--border-dim)" />
                      <circle cx="28" cy="28" r="22" fill="none" strokeWidth="4"
                        stroke={portScoreColor}
                        strokeDasharray={`${portScore / 100 * 138.2} 138.2`}
                        strokeLinecap="round" />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="font-mono text-[13px] font-bold" style={{ color: portScoreColor }}>{portScore}</span>
                    </div>
                  </div>
                  <div className="text-[9px] uppercase tracking-[2px] mt-1" style={{ color: 'var(--text-faint)' }}>Score</div>
                </div>
                <div className="flex flex-col items-center px-4" style={{ borderLeft: '1px solid var(--border-dim)' }}>
                  <div className="font-serif text-[30px] font-bold leading-none" style={{ color: portScoreColor }}>{portGrade}</div>
                  <div className="text-[9px] uppercase tracking-[2px] mt-1" style={{ color: 'var(--text-faint)' }}>Grade</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3 mb-4">
              {[
                { label: 'Portfolio Beta', value: portBeta.toFixed(2), sub: portBeta < 1 ? 'Defensive' : portBeta < 1.3 ? 'Moderate' : 'Aggressive', color: portBeta < 1 ? green : portBeta < 1.3 ? 'var(--gold)' : 'var(--red)' },
                { label: 'Top Concentration', value: `${topWeight.toFixed(1)}%`, sub: topHolder ? topHolder.sym : '—', color: topWeight > 30 ? 'var(--red)' : topWeight > 20 ? 'var(--gold)' : green },
                { label: 'Avg Gross Margin', value: `${avgGM.toFixed(1)}%`, sub: avgGM > 50 ? 'Strong quality' : avgGM > 30 ? 'Moderate' : 'Low', color: avgGM > 50 ? green : avgGM > 30 ? 'var(--gold)' : 'var(--red)' },
                { label: 'Avg ROE', value: `${avgROE.toFixed(1)}%`, sub: avgROE > 20 ? 'Excellent' : avgROE > 12 ? 'Good' : 'Below avg', color: avgROE > 20 ? green : avgROE > 12 ? 'var(--gold)' : 'var(--red)' },
              ].map(s => (
                <div key={s.label} className="rounded-lg p-3" style={{ background: 'var(--bg2)' }}>
                  <div className="text-[9px] uppercase tracking-[2px] mb-1.5" style={{ color: 'var(--text-faint)' }}>{s.label}</div>
                  <div className="font-mono text-[16px] font-bold" style={{ color: s.color }}>{s.value}</div>
                  <div className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>{s.sub}</div>
                </div>
              ))}
            </div>

            <div>
              <div className="text-[9px] uppercase tracking-[2px] mb-2" style={{ color: 'var(--text-faint)' }}>Sector Allocation</div>
              <div className="flex rounded-full overflow-hidden h-2 mb-2.5">
                {Object.entries(sectorWeights).map(([sector, pct]) => (
                  <div key={sector} style={{ width: `${pct}%`, background: SECTOR_COLORS[sector] ?? '#6b7280' }} title={`${sector}: ${pct.toFixed(1)}%`} />
                ))}
              </div>
              <div className="flex flex-wrap gap-3">
                {Object.entries(sectorWeights).map(([sector, pct]) => (
                  <div key={sector} className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full shrink-0" style={{ background: SECTOR_COLORS[sector] ?? '#6b7280' }} />
                    <span className="font-mono text-[10px]" style={{ color: 'var(--text-dim)' }}>{sector} <span style={{ color: 'var(--text-faint)' }}>{pct.toFixed(1)}%</span></span>
                  </div>
                ))}
              </div>
            </div>

            {topWeight > 25 && topHolder && (
              <div className="mt-3 flex items-center gap-2 px-3 py-2 rounded-lg text-[11px]"
                style={{ background: 'rgba(232,57,77,0.08)', border: '1px solid rgba(232,57,77,0.2)', color: 'var(--red)' }}>
                ⚠ Concentration Risk — {topHolder.sym} is {topWeight.toFixed(1)}% of your portfolio. Consider trimming to reduce single-stock risk.
              </div>
            )}

            {/* #4 — How to improve score */}
            {top3Suggestions.length > 0 && (
              <div className="mt-4 rounded-lg p-3" style={{ background: 'var(--bg2)' }}>
                <div className="text-[9px] uppercase tracking-[2px] mb-2 font-semibold" style={{ color: 'var(--gold)' }}>How to improve</div>
                <div className="space-y-2">
                  {top3Suggestions.map((s, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: 'var(--gold)' }} />
                      <span className="text-[11px] flex-1" style={{ color: 'var(--text-dim)' }}>{s.text}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded font-mono font-semibold" style={{ background: 'rgba(201,168,76,0.15)', color: 'var(--gold)' }}>+{s.pts} pts</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 2 — Valuation Deep Dive */}
          <div className="card p-5">
            <div className="text-[9px] uppercase tracking-[2px] mb-0.5" style={{ color: 'var(--gold)' }}>Valuation</div>
            <h2 className="font-serif text-[18px] mb-4">Deep Dive</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px]">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-dim)' }}>
                    {['Symbol', 'P/E', 'Fwd P/E', 'P/S', 'P/B', 'PEG', 'P/FCF', 'FCF Yield', 'To 52W High'].map((h, i) => (
                      <th key={h} className={`pb-2.5 text-[9px] uppercase tracking-wide font-semibold ${i > 0 ? 'text-right' : 'text-left'}`}
                        style={{ color: 'var(--text-faint)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => {
                    const fcfYield = r.p?.pFCF && r.p.pFCF > 0 ? (1 / r.p.pFCF * 100) : null
                    const to52H = r.p?.week52High ? ((r.p.week52High - r.price) / r.price * 100) : null
                    return (
                      <tr key={r.sym} style={{ borderBottom: '1px solid var(--border-dim)' }}>
                        <td className="py-3 pr-6">
                          <div className="font-mono text-[12px] font-semibold">{r.sym}</div>
                          <div className="text-[10px]" style={{ color: 'var(--text-faint)' }}>{fmtPct(r.p?.grossMargin)} GM</div>
                        </td>
                        <td className="py-3 text-right font-mono text-[12px]">{r.p?.peRatio?.toFixed(1) ?? '—'}</td>
                        <td className="py-3 text-right font-mono text-[12px]">{r.p?.forwardPE?.toFixed(1) ?? '—'}</td>
                        <td className="py-3 text-right font-mono text-[12px]">{r.p?.priceToSales?.toFixed(1) ?? '—'}</td>
                        <td className="py-3 text-right font-mono text-[12px]">{r.p?.pbRatio?.toFixed(1) ?? '—'}</td>
                        <td className="py-3 text-right font-mono text-[12px]">{r.p?.pegRatio?.toFixed(2) ?? '—'}</td>
                        <td className="py-3 text-right font-mono text-[12px]">{r.p?.pFCF?.toFixed(1) ?? '—'}</td>
                        <td className="py-3 text-right font-mono text-[12px]"
                          style={{ color: fcfYield ? (fcfYield > 4 ? green : fcfYield > 2 ? 'var(--gold)' : 'var(--text-faint)') : 'var(--text-faint)' }}>
                          {fcfYield ? `${fcfYield.toFixed(1)}%` : '—'}
                        </td>
                        <td className="py-3 text-right font-mono text-[12px]"
                          style={{ color: to52H == null ? 'var(--text-faint)' : to52H > 0 ? green : 'var(--red)' }}>
                          {to52H != null ? `${sign(to52H)}${to52H.toFixed(1)}%` : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3 — Scenario Analysis (Vela-style) */}
          <div className="card overflow-hidden">

            {/* Header + sliders */}
            <div className="px-5 pt-5 pb-4" style={{ borderBottom: '1px solid var(--border-dim)' }}>
              <div className="text-[9px] uppercase tracking-[2px] mb-0.5" style={{ color: 'var(--gold)' }}>Risk Analysis</div>
              <h2 className="font-serif text-[18px] mb-1">Scenario Analysis — What Your Positions Could Be Worth</h2>
              <p className="text-[11px] mb-3" style={{ color: 'var(--text-faint)' }}>
                Bear = base × 0.6 · Base = P/E-implied CAGR · Bull = base × 1.6 · Adjust probability weights below.
              </p>
              <div className="flex items-center gap-6 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold" style={{ color: 'var(--red)' }}>Bear</span>
                  <input type="range" min={5} max={70} value={bearProb}
                    onChange={e => setBearProb(Number(e.target.value))}
                    className="w-24" style={{ accentColor: 'var(--gold)' }} />
                  <span className="font-mono text-[10px] w-8 text-center" style={{ color: 'var(--gold)' }}>{bearProb}%</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold" style={{ color: green }}>Bull</span>
                  <input type="range" min={5} max={70} value={bullProb}
                    onChange={e => setBullProb(Number(e.target.value))}
                    className="w-24" style={{ accentColor: 'var(--gold)' }} />
                  <span className="font-mono text-[10px] w-8 text-center" style={{ color: 'var(--gold)' }}>{bullProb}%</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold" style={{ color: 'var(--gold)' }}>Base (auto):</span>
                  <span className="font-mono text-[10px]" style={{ color: 'var(--text-faint)' }}>{baseProb}%</span>
                </div>
              </div>
            </div>

            {/* Horizontal cards */}
            <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--border-dim)' }}>
              <div className="flex gap-3 overflow-x-auto pb-1" style={{ scrollbarWidth: 'thin', scrollbarColor: 'var(--border-dim) transparent' }}>
                {[...rows].sort((a, b) => {
                  const ga = impliedGrowthRate(a.p?.peRatio, a.p?.forwardPE)
                  const gb = impliedGrowthRate(b.p?.peRatio, b.p?.forwardPE)
                  return (b.value * Math.pow(1+gb, 5) - b.value) - (a.value * Math.pow(1+ga, 5) - a.value)
                }).map(r => {
                  const g     = impliedGrowthRate(r.p?.peRatio, r.p?.forwardPE)
                  const base5 = r.value * Math.pow(1 + g, 5)
                  const gain  = base5 - r.value
                  const badge = scenarioBadges[r.sym]
                  const bc    = badge?.borderColor ?? 'var(--border-dim)'
                  return (
                    <div key={r.sym} className="rounded-xl p-4 shrink-0 w-[205px]"
                      style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)', borderTopColor: bc, borderTopWidth: 2 }}>
                      <div className="font-semibold text-[13px] leading-tight mb-0.5 truncate">{r.name}</div>
                      <div className="text-[10px] font-mono mb-3" style={{ color: 'var(--text-faint)' }}>
                        {r.sym} · {Number.isInteger(r.shares) ? r.shares : r.shares.toFixed(2)} shs ·{' '}
                        <span style={{ color: green }}>+{(g * 100).toFixed(1)}% fwd</span>
                      </div>
                      <div className="text-[9px] uppercase tracking-[2px] mb-0.5" style={{ color: 'var(--text-faint)' }}>Today</div>
                      <div className="font-mono text-[13px] font-semibold mb-3">{fmtK(r.value)}</div>
                      <div className="text-[9px] uppercase tracking-[2px] mb-0.5" style={{ color: 'var(--text-faint)' }}>+ 5 Years</div>
                      <div className="font-mono font-black text-[22px] leading-none mb-1" style={{ color: bc }}>{fmtK(base5)}</div>
                      <div className="font-mono text-[11px] mb-3" style={{ color: gain >= 0 ? green : red }}>
                        {gain >= 0 ? '+' : '−'}{fmtK(Math.abs(gain))}
                      </div>
                      {badge && (
                        <span className="inline-block text-[9px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap"
                          style={{ background: `color-mix(in srgb, ${bc} 10%, transparent)`, border: `1px solid ${bc}`, color: bc, opacity: 0.9 }}>
                          {badge.label}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Table section label */}
            <div className="px-5 pt-4 pb-1">
              <div className="text-[9px] uppercase tracking-[2px] font-semibold" style={{ color: 'var(--text-faint)' }}>
                Scenario Analysis — What Your Positions Could Be Worth
              </div>
            </div>

            {/* Per-holding scenario table */}
            <div className="overflow-x-auto" style={{ scrollbarWidth: 'thin', scrollbarColor: 'var(--border-dim) transparent' }}>
              <table className="w-full min-w-[1000px]">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-dim)', background: 'var(--surface2)' }}>
                    {['Company','Value Today','Bear CAGR','Bear +5yr','Base CAGR','Base +5yr','Bull CAGR','Bull +5yr','Prob-Weighted','vs S&P 500','DCF Est.'].map((h, i) => (
                      <th key={h} className={`px-4 py-2.5 text-[9px] uppercase tracking-wide font-semibold whitespace-nowrap ${i > 0 ? 'text-right' : 'text-left'}`}
                        style={{ color: 'var(--text-faint)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...rows].sort((a, b) => b.value - a.value).map((r, i, arr) => {
                    const g        = impliedGrowthRate(r.p?.peRatio, r.p?.forwardPE)
                    const bearCagr = g * 0.6
                    const bullCagr = g * 1.6
                    const bear5    = r.value * Math.pow(1 + bearCagr, 5)
                    const base5    = r.value * Math.pow(1 + g, 5)
                    const bull5    = r.value * Math.pow(1 + bullCagr, 5)
                    const pw5      = r.value * Math.pow(1 + probWeightedCagr, 5)
                    const sp5      = r.value * Math.pow(1.10, 5)
                    const vsSpx    = pw5 - sp5
                    const eps      = r.p?.eps ?? 0
                    const fwdPE    = r.p?.forwardPE ?? 15
                    let dcfVal: number | null = null
                    if (eps > 0 && fwdPE > 0) {
                      let pv = 0
                      for (let t = 1; t <= 5; t++) pv += eps * Math.pow(1 + g, t) / Math.pow(1.10, t)
                      pv += eps * Math.pow(1 + g, 5) * fwdPE / Math.pow(1.10, 5)
                      dcfVal = pv * r.shares
                    }
                    const isLast = i === arr.length - 1
                    return (
                      <tr key={r.sym} style={{ borderBottom: isLast ? 'none' : '1px solid var(--border-dim)' }}>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-semibold text-[12px]">{r.name}</div>
                          <div className="text-[10px] font-mono" style={{ color: 'var(--text-faint)' }}>{r.sym}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-[12px] font-semibold">{fmtK(r.value)}</td>
                        <td className="px-4 py-3 text-right font-mono text-[11px]" style={{ color: 'var(--red)' }}>
                          +{(bearCagr * 100).toFixed(1)}%
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-[12px]"
                          style={{ color: bear5 < r.value ? 'var(--red)' : 'var(--text-dim)' }}>{fmtK(bear5)}</td>
                        <td className="px-4 py-3 text-right font-mono text-[11px]" style={{ color: 'var(--gold)' }}>
                          +{(g * 100).toFixed(1)}%
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-[13px] font-bold">{fmtK(base5)}</td>
                        <td className="px-4 py-3 text-right font-mono text-[11px]" style={{ color: green }}>
                          +{(bullCagr * 100).toFixed(1)}%
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-[12px] font-semibold" style={{ color: green }}>{fmtK(bull5)}</td>
                        <td className="px-4 py-3 text-right font-mono text-[12px] font-bold" style={{ color: 'var(--gold)' }}>{fmtK(pw5)}</td>
                        <td className="px-4 py-3 text-right font-mono text-[11px]"
                          style={{ color: vsSpx >= 0 ? green : 'var(--red)' }}>
                          {vsSpx >= 0 ? '+' : '−'}{fmtK(Math.abs(vsSpx))}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-[11px]"
                          style={{ color: dcfVal ? (dcfVal > r.value ? green : 'var(--red)') : 'var(--text-faint)' }}>
                          {dcfVal ? fmtK(dcfVal) : '—'}
                        </td>
                      </tr>
                    )
                  })}

                  {/* All Holdings totals row */}
                  {(() => {
                    const tBear5 = rows.reduce((s, r) => { const g = impliedGrowthRate(r.p?.peRatio, r.p?.forwardPE); return s + r.value * Math.pow(1+g*0.6, 5) }, 0)
                    const tBase5 = rows.reduce((s, r) => { const g = impliedGrowthRate(r.p?.peRatio, r.p?.forwardPE); return s + r.value * Math.pow(1+g,   5) }, 0)
                    const tBull5 = rows.reduce((s, r) => { const g = impliedGrowthRate(r.p?.peRatio, r.p?.forwardPE); return s + r.value * Math.pow(1+g*1.6, 5) }, 0)
                    const tPW5   = totalValue * Math.pow(1 + probWeightedCagr, 5)
                    const tSP5   = totalValue * Math.pow(1.10, 5)
                    const tVsSPX = tPW5 - tSP5
                    const avgG   = rows.length ? rows.reduce((s, r) => s + impliedGrowthRate(r.p?.peRatio, r.p?.forwardPE), 0) / rows.length : 0.10
                    return (
                      <tr style={{ borderTop: '2px solid var(--border-dim)', background: 'rgba(201,168,76,0.04)' }}>
                        <td className="px-4 py-3 font-bold text-[12px]" style={{ color: 'var(--gold)' }}>All Holdings</td>
                        <td className="px-4 py-3 text-right font-mono text-[12px] font-bold" style={{ color: 'var(--gold)' }}>{fmtK(totalValue)}</td>
                        <td className="px-4 py-3 text-right font-mono text-[11px]" style={{ color: 'var(--red)' }}>+{(avgG*0.6*100).toFixed(1)}% avg</td>
                        <td className="px-4 py-3 text-right font-mono text-[12px]" style={{ color: 'var(--text-dim)' }}>{fmtK(tBear5)}</td>
                        <td className="px-4 py-3 text-right font-mono text-[11px]" style={{ color: 'var(--gold)' }}>+{(avgG*100).toFixed(1)}% avg</td>
                        <td className="px-4 py-3 text-right font-mono text-[13px] font-black" style={{ color: 'var(--gold)' }}>{fmtK(tBase5)}</td>
                        <td className="px-4 py-3 text-right font-mono text-[11px]" style={{ color: green }}>+{(avgG*1.6*100).toFixed(1)}% avg</td>
                        <td className="px-4 py-3 text-right font-mono text-[12px] font-semibold" style={{ color: green }}>{fmtK(tBull5)}</td>
                        <td className="px-4 py-3 text-right font-mono text-[12px] font-bold" style={{ color: 'var(--gold)' }}>{fmtK(tPW5)}</td>
                        <td className="px-4 py-3 text-right font-mono text-[11px]"
                          style={{ color: tVsSPX >= 0 ? green : 'var(--red)' }}>
                          {tVsSPX >= 0 ? '+' : '−'}{fmtK(Math.abs(tVsSPX))}
                        </td>
                        <td className="px-4 py-3 text-right text-[11px]" style={{ color: 'var(--text-faint)' }}>—</td>
                      </tr>
                    )
                  })()}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3 text-[10px]" style={{ color: 'var(--text-faint)', borderTop: '1px solid var(--border-dim)' }}>
              Prob-weighted: {bearProb}% bear / {baseProb}% base / {bullProb}% bull · S&P 500 base = +10% CAGR → {fmtK(totalValue * Math.pow(1.10, 5))} on current {fmtK(totalValue)} portfolio · DCF: discounted EPS at 10% + terminal at Fwd P/E · All values illustrative — not financial advice.
            </div>
          </div>

          {/* 5 — Growth DNA */}
          <div className="card p-5">
            <div className="text-[9px] uppercase tracking-[2px] mb-0.5" style={{ color: 'var(--gold)' }}>Quality</div>
            <h2 className="font-serif text-[18px] mb-4">Growth DNA</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px]">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-dim)' }}>
                    {['Symbol', 'Gross Margin', 'Op Margin', 'Net Margin', 'ROE', 'ROA', 'Quality', 'Stage'].map((h, i) => (
                      <th key={h} className={`pb-2.5 text-[9px] uppercase tracking-wide font-semibold ${i > 0 ? 'text-right' : 'text-left'}`}
                        style={{ color: 'var(--text-faint)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => {
                    const stars = qualityStars(r.p?.grossMargin, r.p?.roe, r.p?.currentRatio)
                    const gm    = (r.p?.grossMargin ?? 0) * 100
                    const stage      = gm > 60 ? 'Premium' : gm > 40 ? 'Growth' : gm > 20 ? 'Mature' : 'Value'
                    const stageColor = gm > 60 ? '#4F9EF0'  : gm > 40 ? green    : gm > 20 ? 'var(--gold)' : 'var(--text-faint)'
                    return (
                      <tr key={r.sym} style={{ borderBottom: '1px solid var(--border-dim)' }}>
                        <td className="py-3 pr-6">
                          <div className="font-mono text-[12px] font-semibold">{r.sym}</div>
                          <div className="text-[10px]" style={{ color: 'var(--text-faint)' }}>{r.name.split(' ')[0]}</div>
                        </td>
                        <td className="py-3 text-right font-mono text-[12px]"
                          style={{ color: (r.p?.grossMargin ?? 0) > 0.4 ? green : 'var(--text)' }}>{fmtPct(r.p?.grossMargin)}</td>
                        <td className="py-3 text-right font-mono text-[12px]"
                          style={{ color: (r.p?.opMargin ?? 0) > 0.15 ? green : (r.p?.opMargin ?? 0) < 0 ? 'var(--red)' : 'var(--text)' }}>{fmtPct(r.p?.opMargin)}</td>
                        <td className="py-3 text-right font-mono text-[12px]"
                          style={{ color: (r.p?.netMargin ?? 0) > 0.10 ? green : (r.p?.netMargin ?? 0) < 0 ? 'var(--red)' : 'var(--text)' }}>{fmtPct(r.p?.netMargin)}</td>
                        <td className="py-3 text-right font-mono text-[12px]"
                          style={{ color: (r.p?.roe ?? 0) > 0.15 ? green : 'var(--text)' }}>{fmtPct(r.p?.roe)}</td>
                        <td className="py-3 text-right font-mono text-[12px]"
                          style={{ color: (r.p?.roa ?? 0) > 0.05 ? green : 'var(--text)' }}>{fmtPct(r.p?.roa)}</td>
                        <td className="py-3 text-right">
                          <span className="font-mono text-[12px]" style={{ color: 'var(--gold)' }}>
                            {'★'.repeat(stars)}{'☆'.repeat(5 - stars)}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-mono"
                            style={{ background: `${stageColor}20`, color: stageColor }}>{stage}</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 6 — Risk & Quality Scorecard */}
          <div className="card p-5">
            <div className="text-[9px] uppercase tracking-[2px] mb-0.5" style={{ color: 'var(--gold)' }}>Risk</div>
            <h2 className="font-serif text-[18px] mb-4">Risk & Quality Scorecard</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px]">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-dim)' }}>
                    {['Symbol', 'Beta', 'Current Ratio', 'Div Yield', 'P/FCF', 'Moat', 'Risk Level', 'Conviction'].map((h, i) => (
                      <th key={h} className={`pb-2.5 text-[9px] uppercase tracking-wide font-semibold ${i > 0 ? 'text-right' : 'text-left'}`}
                        style={{ color: 'var(--text-faint)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => {
                    const weight     = totalValue > 0 ? r.value / totalValue * 100 : 0
                    const conviction = weight > 15 ? 'High' : weight > 8 ? 'Medium' : 'Low'
                    const convColor  = weight > 15 ? green  : weight > 8 ? 'var(--gold)' : 'var(--text-faint)'
                    const risk       = r.beta > 1.3 ? 'High' : r.beta > 0.9 ? 'Moderate' : 'Low'
                    const riskColor  = r.beta > 1.3 ? 'var(--red)' : r.beta > 0.9 ? 'var(--gold)' : green
                    const mLabel     = moatLabel(r.p?.grossMargin)
                    const mColor     = moatColor(r.p?.grossMargin)
                    return (
                      <tr key={r.sym} style={{ borderBottom: '1px solid var(--border-dim)' }}>
                        <td className="py-3 pr-6">
                          <div className="font-mono text-[12px] font-semibold">{r.sym}</div>
                          <div className="text-[10px]" style={{ color: 'var(--text-faint)' }}>{weight.toFixed(1)}% of portfolio</div>
                        </td>
                        <td className="py-3 text-right font-mono text-[12px]"
                          style={{ color: r.beta > 1.3 ? 'var(--red)' : r.beta < 0.8 ? green : 'var(--text)' }}>
                          {r.beta.toFixed(2)}
                        </td>
                        <td className="py-3 text-right font-mono text-[12px]"
                          style={{ color: (r.p?.currentRatio ?? 0) > 2 ? green : (r.p?.currentRatio ?? 0) < 1 ? 'var(--red)' : 'var(--text)' }}>
                          {r.p?.currentRatio?.toFixed(2) ?? '—'}
                        </td>
                        <td className="py-3 text-right font-mono text-[12px]">
                          {r.p?.dividendYield != null ? `${(r.p.dividendYield * 100).toFixed(2)}%` : '—'}
                        </td>
                        <td className="py-3 text-right font-mono text-[12px]">{r.p?.pFCF?.toFixed(1) ?? '—'}</td>
                        <td className="py-3 text-right">
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-mono"
                            style={{ background: `${mColor}20`, color: mColor }}>{mLabel}</span>
                        </td>
                        <td className="py-3 text-right">
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-mono"
                            style={{ background: `${riskColor}20`, color: riskColor }}>{risk}</span>
                        </td>
                        <td className="py-3 text-right">
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-mono"
                            style={{ background: `${convColor}20`, color: convColor }}>{conviction}</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* ── Add Transaction Modal ─────────────────────────────────────────── */}
      {showAddTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.7)' }}
          onClick={e => { if (e.target === e.currentTarget) setShowAddTx(false) }}>
          <div className="w-full max-w-md rounded-2xl p-6" style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)' }}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-semibold text-[16px]">Add Transaction</h2>
              <button onClick={() => setShowAddTx(false)} style={{ color: 'var(--text-faint)' }}>✕</button>
            </div>
            <form onSubmit={submitTx} className="space-y-4">
              <div className="flex rounded-lg overflow-hidden" style={{ border: '1px solid var(--border-dim)' }}>
                {(['buy','sell'] as const).map(t => (
                  <button type="button" key={t} onClick={() => setTxForm(f => ({ ...f, type: t }))}
                    className="flex-1 py-2 text-[13px] font-semibold capitalize transition-colors"
                    style={{ background: txForm.type === t ? (t === 'buy' ? 'rgba(34,200,122,0.2)' : 'rgba(255,79,106,0.2)') : 'transparent', color: txForm.type === t ? (t === 'buy' ? green : red) : 'var(--text-faint)' }}>
                    {t === 'buy' ? '▲ Buy' : '▼ Sell'}
                  </button>
                ))}
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-faint)' }}>Symbol</label>
                <input value={txForm.sym}
                  onChange={e => setTxForm(f => ({ ...f, sym: e.target.value.toUpperCase() }))}
                  placeholder="AAPL" required
                  className="w-full px-3 py-2.5 rounded-lg font-mono text-[14px] outline-none"
                  style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)', color: 'var(--text)' }} />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-faint)' }}>Company Name</label>
                <input value={txForm.name}
                  onChange={e => setTxForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Apple Inc."
                  className="w-full px-3 py-2.5 rounded-lg text-[13px] outline-none"
                  style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)', color: 'var(--text)' }} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-faint)' }}>Shares</label>
                  <input type="number" min="0" step="any" value={txForm.shares}
                    onChange={e => setTxForm(f => ({ ...f, shares: e.target.value }))}
                    placeholder="100" required
                    className="w-full px-3 py-2.5 rounded-lg font-mono text-[14px] outline-none"
                    style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)', color: 'var(--text)' }} />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-faint)' }}>Price per Share</label>
                  <input type="number" min="0" step="any" value={txForm.price}
                    onChange={e => setTxForm(f => ({ ...f, price: e.target.value }))}
                    placeholder="159.22" required
                    className="w-full px-3 py-2.5 rounded-lg font-mono text-[14px] outline-none"
                    style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)', color: 'var(--text)' }} />
                </div>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-faint)' }}>Date</label>
                <input type="date" value={txForm.date}
                  onChange={e => setTxForm(f => ({ ...f, date: e.target.value }))}
                  required
                  className="w-full px-3 py-2.5 rounded-lg text-[13px] outline-none"
                  style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)', color: 'var(--text)', colorScheme: 'dark' }} />
              </div>
              {txForm.shares && txForm.price && (
                <div className="px-3 py-2.5 rounded-lg text-[12px]" style={{ background: 'var(--surface2)', border: '1px solid var(--border-dim)' }}>
                  <span style={{ color: 'var(--text-faint)' }}>Total: </span>
                  <span className="font-mono font-semibold">${(parseFloat(txForm.shares || '0') * parseFloat(txForm.price || '0')).toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>
                  <span className="ml-3" style={{ color: 'var(--text-faint)' }}>Avg cost recorded: </span>
                  <span className="font-mono font-semibold">${parseFloat(txForm.price || '0').toFixed(2)}</span>
                </div>
              )}
              <button type="submit"
                className="w-full py-2.5 rounded-lg text-[13px] font-semibold"
                style={{ background: 'var(--gold)', color: '#000' }}>
                Add {txForm.type === 'buy' ? 'Buy' : 'Sell'} Transaction
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  )
}

'use client'
import { useState, useMemo, useEffect } from 'react'
import AppShell from '@/components/layout/AppShell'
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer,
  PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from 'recharts'

// ─── Shared types (mirrors Watchlist page) ────────────────────────────────────
interface WatchItem {
  sym: string; name: string; sector: string; addedOn: string
  fromRadar?: boolean; radarScore?: number
  entryPrice?: number; shares?: number
}
interface WatchlistDef { id: string; name: string; isPaper?: boolean; items: WatchItem[] }
interface HoldingRow {
  symbol: string; name: string; weight: number; ytd: number; oneY: number; pe: number
  inSource: boolean; srcWeight: number | null
}
interface SectorEntry { name: string; value: number; fill: string }

// ─── Mock stock data (same source as Watchlist tab) ───────────────────────────
const MS: Record<string, {
  price: number; changePct: number; analystUpside: number; pe: number
  epsGrowth: number; revGrowth: number; grossMargin: number
  returnSinceAdded: number; sector: string
}> = {
  AAPL: { price:191.24, changePct: 0.71, analystUpside:10.1, pe:28.4, epsGrowth:12.3,  revGrowth:8.1,   grossMargin:46.1, returnSinceAdded:14.2, sector:'Consumer Tech'  },
  NVDA: { price:875.39, changePct: 1.45, analystUpside:20.0, pe:62.4, epsGrowth:427.0, revGrowth:265.0, grossMargin:78.4, returnSinceAdded:42.8, sector:'Semiconductors'  },
  MSFT: { price:415.20, changePct: 0.82, analystUpside:10.8, pe:34.2, epsGrowth:18.2,  revGrowth:17.1,  grossMargin:72.3, returnSinceAdded:22.1, sector:'Cloud'           },
  GOOGL:{ price:163.45, changePct:-0.34, analystUpside:19.3, pe:22.8, epsGrowth:35.2,  revGrowth:15.1,  grossMargin:58.4, returnSinceAdded:18.7, sector:'Internet'        },
  AMZN: { price:178.90, changePct: 1.23, analystUpside:20.2, pe:41.3, epsGrowth:82.4,  revGrowth:12.5,  grossMargin:49.1, returnSinceAdded:31.4, sector:'E-Commerce'      },
  JPM:  { price:198.45, changePct: 0.45, analystUpside:8.3,  pe:11.2, epsGrowth:8.1,   revGrowth:9.2,   grossMargin:65.3, returnSinceAdded:8.9,  sector:'Banking'         },
  CRWD: { price:361.82, changePct: 1.47, analystUpside:16.1, pe:285.0,epsGrowth:145.0, revGrowth:33.0,  grossMargin:74.8, returnSinceAdded:28.4, sector:'Cybersecurity'   },
  FICO: { price:1842.3, changePct: 1.22, analystUpside:14.0, pe:42.8, epsGrowth:28.4,  revGrowth:12.1,  grossMargin:81.2, returnSinceAdded:19.6, sector:'Analytics'       },
  AXON: { price:271.45, changePct: 1.43, analystUpside:17.9, pe:124.0,epsGrowth:82.4,  revGrowth:54.0,  grossMargin:62.3, returnSinceAdded:34.8, sector:'Public Safety'   },
  TTD:  { price:58.32,  changePct:-1.42, analystUpside:37.2, pe:68.4, epsGrowth:42.1,  revGrowth:27.8,  grossMargin:81.4, returnSinceAdded:-9.8, sector:'Ad Technology'   },
  CELH: { price:42.18,  changePct: 2.13, analystUpside:54.1, pe:35.2, epsGrowth:12.1,  revGrowth:8.2,   grossMargin:49.2, returnSinceAdded:-22.4,sector:'Beverages'       },
  DUOL: { price:217.82, changePct: 1.93, analystUpside:21.7, pe:142.0,epsGrowth:185.0, revGrowth:42.8,  grossMargin:73.1, returnSinceAdded:12.8, sector:'EdTech'          },
  TSLA: { price:251.45, changePct:-1.26, analystUpside:-22.4,pe:48.2, epsGrowth:-41.2, revGrowth:8.5,   grossMargin:17.8, returnSinceAdded:32.3, sector:'EV & Energy'     },
  META: { price:520.17, changePct: 1.43, analystUpside:19.2, pe:24.8, epsGrowth:118.0, revGrowth:27.4,  grossMargin:80.8, returnSinceAdded:23.8, sector:'Social Media'    },
  ZS:   { price:185.32, changePct:-1.14, analystUpside:24.1, pe:248.0,epsGrowth:62.4,  revGrowth:27.2,  grossMargin:77.4, returnSinceAdded:-4.97,sector:'Cybersecurity'   },
  NET:  { price:92.45,  changePct: 1.36, analystUpside:24.4, pe:185.0,epsGrowth:82.1,  revGrowth:28.6,  grossMargin:78.2, returnSinceAdded:23.3, sector:'Network'         },
  PLTR: { price:24.82,  changePct: 2.22, analystUpside:-23.5,pe:245.0,epsGrowth:134.0, revGrowth:20.2,  grossMargin:80.1, returnSinceAdded:37.9, sector:'AI Analytics'    },
  TSM:  { price:145.82, changePct: 0.92, analystUpside:16.8, pe:22.1, epsGrowth:28.4,  revGrowth:24.2,  grossMargin:53.2, returnSinceAdded:22.4, sector:'Semiconductors'  },
}

const SECTOR_COLORS: Record<string, string> = {
  'Consumer Tech':'#C9A84C','Semiconductors':'#60A5FA','Cloud':'#34D399','Internet':'#A78BFA',
  'E-Commerce':'#F59E0B','Banking':'#6B7280','Cybersecurity':'#EF4444','Analytics':'#8B5CF6',
  'Public Safety':'#10B981','Ad Technology':'#F97316','Beverages':'#EC4899','EdTech':'#06B6D4',
  'EV & Energy':'#3B82F6','Social Media':'#D946EF','Network':'#14B8A6','AI Analytics':'#7C3AED',
  'Technology':'#C9A84C','Financials':'#F59E0B','Healthcare':'#10B981','Industrials':'#8B5CF6',
  'Energy':'#EF4444','Cons. Discr.':'#6366F1','Cons. Staples':'#06B6D4','Comm. Svc.':'#D946EF',
  'Other':'#6B7280',
}

const LS_KEY = 'am_watchlists_v2'

// ─── Default watchlists (mirrors Watchlist page) ──────────────────────────────
const DEFAULT_LISTS: WatchlistDef[] = [
  { id:'wl1', name:'My Watchlist', items:[
    {sym:'AAPL', name:'Apple Inc.',         sector:'Consumer Tech',  addedOn:'2025-01-15'},
    {sym:'NVDA', name:'NVIDIA Corporation', sector:'Semiconductors', addedOn:'2025-01-20'},
    {sym:'MSFT', name:'Microsoft',          sector:'Cloud',          addedOn:'2025-02-03'},
    {sym:'GOOGL',name:'Alphabet Inc.',      sector:'Internet',       addedOn:'2025-02-10'},
    {sym:'AMZN', name:'Amazon.com',         sector:'E-Commerce',     addedOn:'2025-02-18'},
    {sym:'JPM',  name:'JPMorgan Chase',     sector:'Banking',        addedOn:'2025-03-01'},
  ]},
  { id:'wl2', name:'Radar Picks', items:[
    {sym:'CRWD', name:'CrowdStrike',      sector:'Cybersecurity', addedOn:'2025-04-01', fromRadar:true, radarScore:84},
    {sym:'FICO', name:'Fair Isaac',       sector:'Analytics',     addedOn:'2025-04-01', fromRadar:true, radarScore:82},
    {sym:'AXON', name:'Axon Enterprise',  sector:'Public Safety', addedOn:'2025-04-01', fromRadar:true, radarScore:79},
    {sym:'TTD',  name:'The Trade Desk',   sector:'Ad Technology', addedOn:'2025-04-01', fromRadar:true, radarScore:76},
    {sym:'CELH', name:'Celsius Holdings', sector:'Beverages',     addedOn:'2025-04-01', fromRadar:true, radarScore:72},
    {sym:'DUOL', name:'Duolingo',         sector:'EdTech',        addedOn:'2025-04-01', fromRadar:true, radarScore:69},
  ]},
  { id:'wl3', name:'Paper Portfolio', isPaper:true, items:[
    {sym:'TSLA', name:'Tesla Inc.',     sector:'EV & Energy',  addedOn:'2025-01-10', entryPrice:190.00, shares:50 },
    {sym:'META', name:'Meta Platforms', sector:'Social Media',  addedOn:'2025-01-10', entryPrice:420.00, shares:25 },
    {sym:'ZS',   name:'Zscaler',        sector:'Cybersecurity', addedOn:'2025-01-10', entryPrice:195.00, shares:30 },
    {sym:'NET',  name:'Cloudflare',     sector:'Network',       addedOn:'2025-01-10', entryPrice:75.00,  shares:100},
    {sym:'PLTR', name:'Palantir',       sector:'AI Analytics',  addedOn:'2025-01-10', entryPrice:18.00,  shares:200},
  ]},
]

// ─── Radar screen mock lists ──────────────────────────────────────────────────
const RADAR_SCREENS: Record<string, WatchItem[]> = {
  allmarket: [
    {sym:'NVDA', name:'NVIDIA Corp.',     sector:'Semiconductors', addedOn:'2025-05-01', fromRadar:true, radarScore:94},
    {sym:'CRWD', name:'CrowdStrike',      sector:'Cybersecurity',  addedOn:'2025-05-01', fromRadar:true, radarScore:84},
    {sym:'FICO', name:'Fair Isaac',       sector:'Analytics',      addedOn:'2025-05-01', fromRadar:true, radarScore:82},
    {sym:'AXON', name:'Axon Enterprise',  sector:'Public Safety',  addedOn:'2025-05-01', fromRadar:true, radarScore:79},
    {sym:'META', name:'Meta Platforms',   sector:'Social Media',   addedOn:'2025-05-01', fromRadar:true, radarScore:77},
    {sym:'TTD',  name:'The Trade Desk',   sector:'Ad Technology',  addedOn:'2025-05-01', fromRadar:true, radarScore:76},
    {sym:'AMZN', name:'Amazon.com',       sector:'E-Commerce',     addedOn:'2025-05-01', fromRadar:true, radarScore:76},
    {sym:'MSFT', name:'Microsoft',        sector:'Cloud',          addedOn:'2025-05-01', fromRadar:true, radarScore:74},
    {sym:'GOOGL',name:'Alphabet',         sector:'Internet',       addedOn:'2025-05-01', fromRadar:true, radarScore:72},
    {sym:'DUOL', name:'Duolingo',         sector:'EdTech',         addedOn:'2025-05-01', fromRadar:true, radarScore:69},
  ],
  largecap: [
    {sym:'NVDA', name:'NVIDIA Corp.',   sector:'Semiconductors', addedOn:'2025-05-01', fromRadar:true, radarScore:94},
    {sym:'META', name:'Meta Platforms', sector:'Social Media',   addedOn:'2025-05-01', fromRadar:true, radarScore:77},
    {sym:'AMZN', name:'Amazon.com',     sector:'E-Commerce',     addedOn:'2025-05-01', fromRadar:true, radarScore:76},
    {sym:'MSFT', name:'Microsoft',      sector:'Cloud',          addedOn:'2025-05-01', fromRadar:true, radarScore:74},
    {sym:'GOOGL',name:'Alphabet',       sector:'Internet',       addedOn:'2025-05-01', fromRadar:true, radarScore:72},
    {sym:'AAPL', name:'Apple Inc.',     sector:'Consumer Tech',  addedOn:'2025-05-01', fromRadar:true, radarScore:71},
  ],
  midcap: [
    {sym:'CRWD', name:'CrowdStrike',      sector:'Cybersecurity', addedOn:'2025-05-01', fromRadar:true, radarScore:84},
    {sym:'FICO', name:'Fair Isaac',       sector:'Analytics',     addedOn:'2025-05-01', fromRadar:true, radarScore:82},
    {sym:'AXON', name:'Axon Enterprise',  sector:'Public Safety', addedOn:'2025-05-01', fromRadar:true, radarScore:79},
    {sym:'TTD',  name:'The Trade Desk',   sector:'Ad Technology', addedOn:'2025-05-01', fromRadar:true, radarScore:76},
    {sym:'DUOL', name:'Duolingo',         sector:'EdTech',        addedOn:'2025-05-01', fromRadar:true, radarScore:69},
  ],
  smallcap: [
    {sym:'CELH', name:'Celsius Holdings', sector:'Beverages',     addedOn:'2025-05-01', fromRadar:true, radarScore:72},
    {sym:'NET',  name:'Cloudflare',       sector:'Network',       addedOn:'2025-05-01', fromRadar:true, radarScore:68},
    {sym:'PLTR', name:'Palantir',         sector:'AI Analytics',  addedOn:'2025-05-01', fromRadar:true, radarScore:65},
  ],
  tech: [
    {sym:'NVDA', name:'NVIDIA Corp.',    sector:'Semiconductors', addedOn:'2025-05-01', fromRadar:true, radarScore:94},
    {sym:'CRWD', name:'CrowdStrike',     sector:'Cybersecurity',  addedOn:'2025-05-01', fromRadar:true, radarScore:84},
    {sym:'MSFT', name:'Microsoft',       sector:'Cloud',          addedOn:'2025-05-01', fromRadar:true, radarScore:74},
    {sym:'AXON', name:'Axon Enterprise', sector:'Public Safety',  addedOn:'2025-05-01', fromRadar:true, radarScore:79},
    {sym:'ZS',   name:'Zscaler',         sector:'Cybersecurity',  addedOn:'2025-05-01', fromRadar:true, radarScore:71},
    {sym:'NET',  name:'Cloudflare',      sector:'Network',        addedOn:'2025-05-01', fromRadar:true, radarScore:68},
    {sym:'PLTR', name:'Palantir',        sector:'AI Analytics',   addedOn:'2025-05-01', fromRadar:true, radarScore:65},
  ],
  insider: [
    {sym:'AAPL', name:'Apple Inc.',     sector:'Consumer Tech', addedOn:'2025-05-01', fromRadar:true, radarScore:71},
    {sym:'META', name:'Meta Platforms', sector:'Social Media',  addedOn:'2025-05-01', fromRadar:true, radarScore:77},
    {sym:'GOOGL',name:'Alphabet',       sector:'Internet',      addedOn:'2025-05-01', fromRadar:true, radarScore:72},
    {sym:'AMZN', name:'Amazon.com',     sector:'E-Commerce',    addedOn:'2025-05-01', fromRadar:true, radarScore:76},
    {sym:'JPM',  name:'JPMorgan Chase', sector:'Banking',       addedOn:'2025-05-01', fromRadar:true, radarScore:68},
  ],
}

// ─── Benchmark data ───────────────────────────────────────────────────────────
type BmKey = 'SPY'|'QQQ'|'DIA'|'IWM'
interface BmData {
  label: string; description: string
  sectors: SectorEntry[]
  tickers: string[]
  metrics: { oneY:number; threeY:number; ytd:number; sharpe:number; maxDD:number; vol:number; alpha:number; beta:number }
}
const BENCHMARKS: Record<BmKey, BmData> = {
  SPY: {
    label:'S&P 500 (SPY)', description:'Largest 500 US stocks by market cap',
    tickers:['AAPL','MSFT','NVDA','AMZN','JPM','BRK.B','UNH','XOM'],
    sectors:[
      {name:'Technology',  value:28, fill:'#C9A84C'},{name:'Financials', value:13,fill:'#F59E0B'},
      {name:'Healthcare',  value:13, fill:'#10B981'},{name:'Cons. Discr.',value:10,fill:'#6366F1'},
      {name:'Industrials', value: 8, fill:'#8B5CF6'},{name:'Energy',      value: 4,fill:'#EF4444'},
      {name:'Other',       value:24, fill:'#6B7280'},
    ],
    metrics:{ oneY:24.2, threeY:11.8, ytd:9.1, sharpe:1.38, maxDD:-10.3, vol:12.4, alpha:0, beta:1.00 },
  },
  QQQ: {
    label:'NASDAQ 100 (QQQ)', description:'Top 100 non-financial NASDAQ stocks',
    tickers:['MSFT','AAPL','NVDA','AMZN','META','GOOGL','TSLA'],
    sectors:[
      {name:'Technology',  value:52, fill:'#C9A84C'},{name:'Cons. Discr.',value:18,fill:'#6366F1'},
      {name:'Healthcare',  value: 6, fill:'#10B981'},{name:'Industrials', value: 5,fill:'#8B5CF6'},
      {name:'Comm. Svc.',  value:16, fill:'#F59E0B'},{name:'Other',        value: 3,fill:'#6B7280'},
    ],
    metrics:{ oneY:31.4, threeY:13.2, ytd:12.8, sharpe:1.52, maxDD:-13.1, vol:15.2, alpha:0, beta:1.18 },
  },
  DIA: {
    label:'Dow Jones (DIA)', description:'30 large-cap blue chip US stocks',
    tickers:['MSFT','GS','HD','CAT','UNH'],
    sectors:[
      {name:'Financials',  value:22, fill:'#F59E0B'},{name:'Healthcare',  value:20, fill:'#10B981'},
      {name:'Industrials', value:18, fill:'#8B5CF6'},{name:'Technology',  value:16, fill:'#C9A84C'},
      {name:'Cons. Discr.',value:12, fill:'#6366F1'},{name:'Other',       value:12, fill:'#6B7280'},
    ],
    metrics:{ oneY:16.4, threeY:10.2, ytd:6.8, sharpe:1.18, maxDD:-9.4, vol:11.2, alpha:0, beta:0.88 },
  },
  IWM: {
    label:'Russell 2000 (IWM)', description:'2000 small-cap US stocks',
    tickers:['CELH','NET','PLTR','TTD','AXON'],
    sectors:[
      {name:'Healthcare',  value:17, fill:'#10B981'},{name:'Financials',  value:16, fill:'#F59E0B'},
      {name:'Industrials', value:15, fill:'#8B5CF6'},{name:'Technology',  value:14, fill:'#C9A84C'},
      {name:'Cons. Discr.',value:11, fill:'#6366F1'},{name:'Energy',       value: 6,fill:'#EF4444'},
      {name:'Other',       value:21, fill:'#6B7280'},
    ],
    metrics:{ oneY:12.8, threeY:4.2, ytd:4.4, sharpe:0.82, maxDD:-16.8, vol:18.4, alpha:0, beta:1.12 },
  },
}

// ─── My Portfolio (left side — fixed real portfolio) ─────────────────────────
const MY_RAW: HoldingRow[] = [
  { symbol:'AAPL',  name:'Apple Inc.',      weight:22, ytd: 8.4, oneY: 18.2, pe:28, inSource:false, srcWeight:null },
  { symbol:'NVDA',  name:'NVIDIA Corp.',    weight:21, ytd:42.1, oneY:112.4, pe:62, inSource:false, srcWeight:null },
  { symbol:'MSFT',  name:'Microsoft Corp.', weight:18, ytd: 6.2, oneY: 22.8, pe:34, inSource:false, srcWeight:null },
  { symbol:'GOOGL', name:'Alphabet Inc.',   weight:14, ytd:11.8, oneY: 31.6, pe:24, inSource:false, srcWeight:null },
  { symbol:'AMZN',  name:'Amazon.com Inc.', weight:12, ytd:14.3, oneY: 44.2, pe:42, inSource:false, srcWeight:null },
  { symbol:'META',  name:'Meta Platforms',  weight: 8, ytd:16.9, oneY: 62.1, pe:26, inSource:false, srcWeight:null },
  { symbol:'TSM',   name:'Taiwan Semi.',    weight: 5, ytd:22.4, oneY: 48.7, pe:22, inSource:false, srcWeight:null },
]
const MY_SYMS = MY_RAW.map(h => h.symbol)
const mySectors: SectorEntry[] = [
  { name:'Technology',  value:78, fill:'#C9A84C' },
  { name:'Cons. Discr.',value:12, fill:'#6366F1' },
  { name:'Healthcare',  value: 5, fill:'#10B981' },
  { name:'Financials',  value: 5, fill:'#F59E0B' },
]
const MY_METRICS_BM = { oneY:38.4, threeY:18.6, ytd:16.2, sharpe:1.74, maxDD:-14.8, vol:18.6, alpha:6.2, beta:1.22 }

// ─── Helpers ──────────────────────────────────────────────────────────────────
function avg(nums: number[]): number {
  const valid = nums.filter(n => isFinite(n))
  return valid.length ? valid.reduce((s, n) => s + n, 0) / valid.length : 0
}
function pct(v: number, d = 1) { return `${v >= 0 ? '+' : ''}${v.toFixed(d)}%` }
function clr(v: number) { return v >= 0 ? GREEN : RED }

const GOLD = '#C9A84C'
const GREEN = '#1DB96A'
const RED   = '#E8394D'
const DIM   = 'rgba(156,163,175,0.55)'

// ─── Compute sectors from watchlist items ─────────────────────────────────────
function sectorsFromItems(items: WatchItem[]): SectorEntry[] {
  if (!items.length) return []
  const map: Record<string, number> = {}
  items.forEach(i => { map[i.sector] = (map[i.sector] ?? 0) + 1 })
  return Object.entries(map)
    .map(([name, count]) => ({
      name, fill: SECTOR_COLORS[name] ?? '#6B7280',
      value: Math.round((count / items.length) * 100),
    }))
    .sort((a, b) => b.value - a.value)
}

// ─── Compute scoreboard metrics from watchlist items ──────────────────────────
function wlMetrics(items: WatchItem[], isPaper: boolean) {
  const rows = items.map(i => {
    const ms = MS[i.sym]
    if (!ms) return null
    let oneY = ms.returnSinceAdded
    if (isPaper && i.entryPrice) {
      oneY = ((ms.price - i.entryPrice) / i.entryPrice) * 100
    }
    return { oneY, ytd: ms.changePct, upside: ms.analystUpside, pe: ms.pe < 500 ? ms.pe : null, eps: ms.epsGrowth, rev: ms.revGrowth, margin: ms.grossMargin, rs: i.radarScore ?? null }
  }).filter(Boolean) as { oneY:number; ytd:number; upside:number; pe:number|null; eps:number; rev:number; margin:number; rs:number|null }[]

  const peVals = rows.map(r => r.pe).filter((v): v is number => v !== null)
  const rsVals = rows.map(r => r.rs).filter((v): v is number => v !== null)

  const sectorMap: Record<string, number> = {}
  items.forEach(i => { sectorMap[i.sector] = (sectorMap[i.sector] ?? 0) + 1 })
  const sectorConc = items.length ? Math.round(Math.max(...Object.values(sectorMap)) / items.length * 100) : 0

  let totalValue: number | undefined
  if (isPaper) {
    totalValue = items.reduce((s, i) => {
      const ms = MS[i.sym]; return s + (ms?.price ?? 0) * (i.shares ?? 0)
    }, 0)
  }

  return {
    avgOneY:   avg(rows.map(r => r.oneY)),
    avgYtd:    avg(rows.map(r => r.ytd)),
    avgUpside: avg(rows.map(r => r.upside)),
    avgPE:     avg(peVals),
    avgEps:    avg(rows.map(r => r.eps)),
    avgRev:    avg(rows.map(r => r.rev)),
    avgMargin: avg(rows.map(r => r.margin)),
    avgRS:     rsVals.length ? avg(rsVals) : null,
    sectorConc,
    totalValue,
  }
}

// My portfolio's watchlist-mode metrics (precomputed)
const MY_WL = {
  avgOneY:   avg(MY_RAW.map(h => h.oneY)),
  avgYtd:    avg(MY_RAW.map(h => h.ytd)),
  avgUpside: avg(MY_RAW.map(h => MS[h.symbol]?.analystUpside ?? 0).filter(v => isFinite(v))),
  avgPE:     avg(MY_RAW.map(h => h.pe)),
  avgEps:    avg(MY_RAW.map(h => MS[h.symbol]?.epsGrowth ?? 0).filter(v => isFinite(v))),
  avgRev:    avg(MY_RAW.map(h => MS[h.symbol]?.revGrowth ?? 0).filter(v => isFinite(v))),
  avgMargin: avg(MY_RAW.map(h => MS[h.symbol]?.grossMargin ?? 0).filter(v => isFinite(v))),
  sectorConc: 78,
}

// ─── Scoreboard row component ─────────────────────────────────────────────────
function MetricRow({ label, mine, bm, higherBetter = true, fmt }: {
  label: string; mine: number; bm: number; higherBetter?: boolean
  fmt: (v: number) => string
}) {
  const myWins = higherBetter ? mine > bm : mine < bm
  return (
    <tr className="border-b border-white/[0.05] last:border-0">
      <td className="py-3 px-4 text-[13px]" style={{ color:'var(--text-dim)' }}>{label}</td>
      <td className="py-3 px-4 text-right">
        <span className="text-[13px] font-semibold" style={{ color: myWins ? GOLD : 'var(--text)' }}>{fmt(mine)}</span>
        {myWins && <span className="ml-1.5 text-[10px] text-[#C9A84C]">✓</span>}
      </td>
      <td className="py-3 px-4 text-right">
        <span className="text-[13px] font-semibold" style={{ color: !myWins ? GOLD : 'var(--text)' }}>{fmt(bm)}</span>
        {!myWins && <span className="ml-1.5 text-[10px] text-[#C9A84C]">✓</span>}
      </td>
    </tr>
  )
}

function SectorDiffRow({ name, mine, bm }: { name: string; mine: number; bm: number }) {
  const diff = mine - bm
  return (
    <tr className="border-b border-white/[0.05] last:border-0">
      <td className="py-2 px-3 text-[12px]" style={{ color:'var(--text-dim)' }}>{name}</td>
      <td className="py-2 px-3 text-right text-[12px]">{mine > 0 ? `${mine}%` : '—'}</td>
      <td className="py-2 px-3 text-right text-[12px]">{bm > 0 ? `${bm}%` : '—'}</td>
      <td className="py-2 px-3 text-right text-[12px] font-semibold" style={{ color: Math.abs(diff) > 5 ? (diff > 0 ? GOLD : RED) : 'var(--text-dim)' }}>
        {diff > 0 ? `+${diff.toFixed(0)}%` : diff === 0 ? '—' : `${diff.toFixed(0)}%`}
      </td>
    </tr>
  )
}

function PieTooltip({ active, payload }: { active?: boolean; payload?: { name: string; value: number }[] }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl px-3 py-2 text-[12px]" style={{ background:'var(--surface2)', border:'1px solid var(--border)', color:'var(--text)' }}>
      <strong>{payload[0].name}</strong>: {payload[0].value}%
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function PortfolioComparePage() {
  const [watchlists, setWatchlists] = useState<WatchlistDef[]>(DEFAULT_LISTS)
  const [sourceId,   setSourceId]   = useState('bm_SPY')
  const [customInput,setCustomInput]= useState('')
  const [expert,     setExpert]     = useState(false)
  const [sortCol,    setSortCol]    = useState<'weight'|'ytd'|'oneY'|'pe'>('weight')
  const [sortDir,    setSortDir]    = useState<1|-1>(1)
  const [search,     setSearch]     = useState('')
  const [aiOpen,     setAiOpen]     = useState(false)

  // ── Live portfolio from am_transactions (FIX 4) ─────────────────────────────
  const [myRaw, setMyRaw] = useState<HoldingRow[]>(MY_RAW)
  const [txImported, setTxImported] = useState(false)

  const mySyms = useMemo(() => myRaw.map(h => h.symbol), [myRaw])
  const mySectors = useMemo((): SectorEntry[] => {
    const map: Record<string, number> = {}
    myRaw.forEach(h => { const sec = MS[h.symbol]?.sector ?? 'Other'; map[sec] = (map[sec] ?? 0) + (h.weight || 0) })
    const total = Object.values(map).reduce((s, v) => s + v, 0)
    const entries = Object.entries(map)
      .map(([name, v]) => ({ name, value: total > 0 ? Math.round(v / total * 100) : 0, fill: SECTOR_COLORS[name] ?? '#6B7280' }))
      .sort((a, b) => b.value - a.value).filter(s => s.value > 0)
    return entries.length > 0 ? entries : mySectors
  }, [myRaw])
  const myWl = useMemo(() => ({
    avgOneY:   avg(myRaw.map(h => h.oneY)),
    avgYtd:    avg(myRaw.map(h => h.ytd)),
    avgUpside: avg(myRaw.map(h => MS[h.symbol]?.analystUpside ?? 0).filter(v => isFinite(v))),
    avgPE:     avg(myRaw.map(h => h.pe)),
    avgEps:    avg(myRaw.map(h => MS[h.symbol]?.epsGrowth ?? 0).filter(v => isFinite(v))),
    avgRev:    avg(myRaw.map(h => MS[h.symbol]?.revGrowth ?? 0).filter(v => isFinite(v))),
    avgMargin: avg(myRaw.map(h => MS[h.symbol]?.grossMargin ?? 0).filter(v => isFinite(v))),
    sectorConc: mySectors.length > 0 ? Math.max(...mySectors.map(s => s.value)) : 78,
  }), [myRaw, mySectors])

  // Load watchlists from localStorage + read ?wl= query param
  useEffect(() => {
    try {
      const stored = localStorage.getItem(LS_KEY)
      if (stored) setWatchlists(JSON.parse(stored))
    } catch { /* use default */ }
    const params = new URLSearchParams(window.location.search)
    const wlParam = params.get('wl')
    if (wlParam) setSourceId(`wl_${wlParam}`)

    // Try to load live portfolio from am_transactions
    try {
      const txRaw = localStorage.getItem('am_transactions')
      if (!txRaw) return
      const txs: { sym: string; type: string; shares: number; price: number; date: string }[] = JSON.parse(txRaw)
      if (!txs.length) return
      const map: Record<string, { shares: number; totalCost: number }> = {}
      for (const tx of [...txs].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())) {
        if (!map[tx.sym]) map[tx.sym] = { shares: 0, totalCost: 0 }
        if (tx.type === 'buy') { map[tx.sym].totalCost += tx.shares * tx.price; map[tx.sym].shares += tx.shares }
        else { const avg2 = map[tx.sym].shares > 0 ? map[tx.sym].totalCost / map[tx.sym].shares : 0; map[tx.sym].totalCost -= avg2 * tx.shares; map[tx.sym].shares -= tx.shares }
      }
      const holdings = Object.entries(map).filter(([, h]) => h.shares > 0.0001)
      if (!holdings.length) return
      const totalCost = holdings.reduce((s, [, h]) => s + h.totalCost, 0)
      const rows: HoldingRow[] = holdings.map(([sym, h]) => {
        const ms = MS[sym]
        const weight = totalCost > 0 ? Math.round(h.totalCost / totalCost * 100) : 0
        const entryPrice = h.shares > 0 ? h.totalCost / h.shares : 0
        const currentPrice = ms?.price ?? entryPrice
        const oneY = entryPrice > 0 ? ((currentPrice - entryPrice) / entryPrice) * 100 : 0
        return { symbol: sym, name: ms ? sym : sym, weight, ytd: ms?.changePct ?? 0, oneY, pe: ms?.pe ?? 0, inSource: false, srcWeight: null }
      }).filter(r => r.weight > 0)
      if (rows.length > 0) { setMyRaw(rows); setTxImported(true) }
    } catch { /* fall back to mock */ }
  }, [])

  // ── Derive source data ──────────────────────────────────────────────────────
  const source = useMemo(() => {
    // BENCHMARK
    if (sourceId.startsWith('bm_')) {
      const key = sourceId.slice(3) as BmKey
      const bm = BENCHMARKS[key]
      if (!bm) return null
      return { type: 'benchmark' as const, label: bm.label, shortLabel: key, description: bm.description, tickers: bm.tickers, sectors: bm.sectors, bmKey: key, wlItems: undefined as WatchItem[] | undefined, isPaper: false }
    }
    // WATCHLIST (from localStorage)
    if (sourceId.startsWith('wl_')) {
      const listId = sourceId.slice(3)
      const list = watchlists.find(l => l.id === listId)
      if (!list) return null
      const totalVal = list.isPaper ? list.items.reduce((s, i) => s + (MS[i.sym]?.price ?? 0) * (i.shares ?? 0), 0) : 0
      const desc = list.isPaper
        ? `${list.items.length} positions · $${Math.round(totalVal).toLocaleString('en-US')} simulated`
        : `${list.items.length} stocks`
      return { type: (list.isPaper ? 'paper' : 'watchlist') as 'paper'|'watchlist', label: list.name, shortLabel: list.name.split(' ')[0], description: desc, tickers: list.items.map(i => i.sym), sectors: sectorsFromItems(list.items), wlItems: list.items, isPaper: !!list.isPaper, bmKey: undefined as BmKey | undefined }
    }
    // RADAR SCREEN
    if (sourceId.startsWith('radar_')) {
      const key = sourceId.slice(6)
      const items = RADAR_SCREENS[key] ?? []
      const labels: Record<string, string> = { allmarket:'All Market Top 10', largecap:'Large Cap', midcap:'Mid Cap', smallcap:'Small Cap', tech:'Technology', insider:'Insider Focus' }
      return { type: 'radar' as const, label: `Radar — ${labels[key] ?? key}`, shortLabel: 'Radar', description: `${items.length} Radar picks`, tickers: items.map(i => i.sym), sectors: sectorsFromItems(items), wlItems: items, isPaper: false, bmKey: undefined as BmKey | undefined }
    }
    // CUSTOM
    if (sourceId === 'custom') {
      const syms = customInput.toUpperCase().split(/[,\s]+/).map(s => s.trim()).filter(s => s.length > 0).slice(0, 10)
      const items: WatchItem[] = syms.map(sym => ({ sym, name: MS[sym]?.sector ?? sym, sector: MS[sym]?.sector ?? 'Other', addedOn: new Date().toISOString().slice(0,10) }))
      return { type: 'custom' as const, label: `Custom Basket (${syms.length})`, shortLabel: 'Custom', description: syms.join(', ') || 'Enter tickers below', tickers: syms, sectors: sectorsFromItems(items), wlItems: items, isPaper: false, bmKey: undefined as BmKey | undefined }
    }
    return null
  }, [sourceId, watchlists, customInput])

  // ── Scoreboard ─────────────────────────────────────────────────────────────
  const scoreboardRows = useMemo(() => {
    if (!source) return []
    if (source.type === 'benchmark' && source.bmKey) {
      const bm = BENCHMARKS[source.bmKey]
      return [
        { label:'1-Year Return',    mine:MY_METRICS_BM.oneY,   bm:bm.metrics.oneY,   higher:true,  fmt:(v:number) => pct(v) },
        { label:'3-Year (Ann.)',     mine:MY_METRICS_BM.threeY, bm:bm.metrics.threeY, higher:true,  fmt:(v:number) => pct(v) },
        { label:'YTD Return',        mine:MY_METRICS_BM.ytd,    bm:bm.metrics.ytd,    higher:true,  fmt:(v:number) => pct(v) },
        { label:'Sharpe Ratio',      mine:MY_METRICS_BM.sharpe, bm:bm.metrics.sharpe, higher:true,  fmt:(v:number) => v.toFixed(2) },
        { label:'Max Drawdown',      mine:MY_METRICS_BM.maxDD,  bm:bm.metrics.maxDD,  higher:false, fmt:(v:number) => `${v.toFixed(1)}%` },
        { label:'Volatility (σ)',    mine:MY_METRICS_BM.vol,    bm:bm.metrics.vol,    higher:false, fmt:(v:number) => `${v.toFixed(1)}%` },
        { label:'Alpha (vs SPY)',    mine:MY_METRICS_BM.alpha,  bm:bm.metrics.alpha,  higher:true,  fmt:(v:number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%` },
        { label:'Beta',              mine:MY_METRICS_BM.beta,   bm:bm.metrics.beta,   higher:false, fmt:(v:number) => v.toFixed(2) },
      ]
    }
    // Watchlist / Paper / Radar / Custom
    const srcWl = wlMetrics(source.wlItems ?? [], source.isPaper)
    return [
      { label: source.isPaper ? 'Avg Simulated Return' : 'Avg 1-Year Return', mine:myWl.avgOneY,   bm:srcWl.avgOneY,   higher:true,  fmt:(v:number) => pct(v) },
      { label:'Avg YTD Change',      mine:myWl.avgYtd,    bm:srcWl.avgYtd,    higher:true,  fmt:(v:number) => pct(v) },
      { label:'Avg Analyst Upside',  mine:myWl.avgUpside, bm:srcWl.avgUpside, higher:true,  fmt:(v:number) => pct(v) },
      { label:'Avg P/E Ratio',       mine:myWl.avgPE,     bm:srcWl.avgPE,     higher:false, fmt:(v:number) => v.toFixed(1)+'x' },
      { label:'Avg EPS Growth',      mine:myWl.avgEps,    bm:srcWl.avgEps,    higher:true,  fmt:(v:number) => pct(v, 0) },
      { label:'Avg Rev Growth',      mine:myWl.avgRev,    bm:srcWl.avgRev,    higher:true,  fmt:(v:number) => pct(v, 0) },
      { label:'Avg Gross Margin',    mine:myWl.avgMargin, bm:srcWl.avgMargin, higher:true,  fmt:(v:number) => `${v.toFixed(1)}%` },
      { label:'Sector Concentration',mine:myWl.sectorConc,bm:srcWl.sectorConc,higher:false, fmt:(v:number) => `${v.toFixed(0)}%` },
    ]
  }, [source, myWl])

  const myWins = scoreboardRows.filter(r => r.higher ? r.mine > r.bm : r.mine < r.bm).length
  const bmWins = scoreboardRows.length - myWins

  // ── Overlap ─────────────────────────────────────────────────────────────────
  const srcSymSet   = useMemo(() => new Set(source?.tickers ?? []), [source])
  const mySymSet    = new Set(mySyms)
  const inBoth      = myRaw.filter(h => srcSymSet.has(h.symbol))
  const onlyMine    = myRaw.filter(h => !srcSymSet.has(h.symbol))
  const onlySrc     = (source?.tickers ?? []).filter(sym => !mySymSet.has(sym))

  // ── Sector union ────────────────────────────────────────────────────────────
  const srcSectors  = source?.sectors ?? []
  const allSectorNames = useMemo(() => {
    const s = new Set([...mySectors.map(x => x.name), ...srcSectors.map(x => x.name)])
    return Array.from(s)
  }, [srcSectors, mySectors])
  function getSV(sectors: SectorEntry[], name: string) {
    return sectors.find(s => s.name === name)?.value ?? 0
  }

  // ── Risk radar ──────────────────────────────────────────────────────────────
  const riskData = useMemo(() => {
    let bmRisk = { vol: 40, beta: 44, dd: 62, conc: 72, sec: 68, liq: 88 }
    if (source?.type === 'benchmark' && source.bmKey) {
      const bm = BENCHMARKS[source.bmKey]
      bmRisk = {
        vol:  Math.round(100 - bm.metrics.vol  * 2.8),
        beta: Math.round(100 - bm.metrics.beta * 28),
        dd:   Math.round(100 + bm.metrics.maxDD * 1.8),
        conc: 72, sec: 68, liq: 88,
      }
    } else if (source?.wlItems) {
      const wl = source.wlItems
      const sectorMap: Record<string,number> = {}
      wl.forEach(i => { sectorMap[i.sector] = (sectorMap[i.sector] ?? 0) + 1 })
      const topSec = wl.length ? Math.max(...Object.values(sectorMap)) / wl.length * 100 : 50
      bmRisk = { vol: 52, beta: 48, dd: 58, conc: Math.round(100 - topSec * 0.5), sec: Math.round(100 - topSec * 0.4), liq: 82 }
    }
    return [
      { axis:'Volatility',    mine:58, bm:bmRisk.vol  },
      { axis:'Beta',          mine:52, bm:bmRisk.beta },
      { axis:'Max Drawdown',  mine:62, bm:bmRisk.dd   },
      { axis:'Concentration', mine:38, bm:bmRisk.conc },
      { axis:'Sector Conc.',  mine:28, bm:bmRisk.sec  },
      { axis:'Liquidity',     mine:92, bm:bmRisk.liq  },
    ]
  }, [source])

  // ── Deep Dive table ─────────────────────────────────────────────────────────
  const tableRows = useMemo(() => {
    return myRaw.map(h => {
      // find source weight: for benchmark use their known weight, for watchlist use equal weight
      let srcWeight: number | null = null
      if (source?.type === 'benchmark' && source.bmKey) {
        // SPY/QQQ etc. don't have per-stock weights in our simple data, show presence
        srcWeight = srcSymSet.has(h.symbol) ? null : null
      }
      return { ...h, inSource: srcSymSet.has(h.symbol), srcWeight }
    })
    .filter(h => search === '' || h.symbol.toLowerCase().includes(search.toLowerCase()) || h.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      const av = a[sortCol] ?? 0; const bv = b[sortCol] ?? 0
      return (av - bv) * sortDir
    })
  }, [myRaw, source, srcSymSet, sortCol, sortDir, search])

  function toggleSort(col: typeof sortCol) {
    if (sortCol === col) setSortDir(d => d === 1 ? -1 : 1)
    else { setSortCol(col); setSortDir(-1) }
  }
  function SortBtn({ col }: { col: typeof sortCol }) {
    const active = sortCol === col
    return (
      <button onClick={() => toggleSort(col)} className="ml-0.5 opacity-60 hover:opacity-100 transition-opacity text-[10px]">
        {active ? (sortDir === -1 ? '▼' : '▲') : '⇅'}
      </button>
    )
  }

  // ── AI Report ───────────────────────────────────────────────────────────────
  const aiReport = useMemo(() => {
    if (!source) return null
    const srcName = source.label
    const srcTickers = source.tickers.slice(0, 6).join(', ')
    const overlapList  = inBoth.map(h => h.symbol).join(', ') || 'None'
    const onlyMineList = onlyMine.map(h => h.symbol).join(', ') || 'None'
    const onlySrcList  = onlySrc.slice(0, 6).join(', ') || 'None'
    const myTech = getSV(mySectors, 'Technology')
    const srcTech = getSV(srcSectors, 'Technology') || getSV(srcSectors, 'Consumer Tech') || getSV(srcSectors, 'Semiconductors')
    const outperforms = myWins > bmWins

    return {
      headline: outperforms
        ? `Your portfolio wins ${myWins}/${scoreboardRows.length} metrics vs ${srcName}`
        : `${srcName} leads ${bmWins}/${scoreboardRows.length} metrics vs your portfolio`,
      strengths: [
        `Overlap is ${inBoth.length} stock${inBoth.length !== 1 ? 's' : ''} (${overlapList}) — ${inBoth.length === 0 ? 'fully differentiated exposure' : 'partial alignment'}`,
        `Your exclusive holdings (${onlyMineList}) drive differentiated alpha vs ${source.shortLabel}`,
        `${myTech}% tech vs ${srcTech}% — ${myTech > srcTech ? `your +${myTech - srcTech}pt tech overweight boosted 2024 returns` : `${srcTech - myTech}pt tech underweight relative to benchmark`}`,
      ],
      risks: [
        `${onlySrc.length} stocks in ${source.shortLabel} not in your portfolio (${onlySrcList}) — missing exposure`,
        source.isPaper
          ? `Your paper portfolio shows ${pct(wlMetrics(source.wlItems ?? [], true).avgOneY)} avg simulated return — consider converting top performers`
          : `${srcName} sector spread may offer diversification your portfolio lacks`,
        `Concentration risk: ${myWl.sectorConc}% in single sector vs ${getSV(srcSectors, mySectors[0]?.name) || 'benchmark'}% in same`,
      ],
      opportunities: [
        onlySrc.length > 0
          ? `Research ${onlySrcList} — present in ${srcName} but absent from your portfolio`
          : `Add complementary sectors from ${srcName} to reduce concentration`,
        source.type === 'paper'
          ? `Top paper performers (${source.wlItems?.filter(i => { const ms = MS[i.sym]; return ms && i.entryPrice && ((ms.price - i.entryPrice) / i.entryPrice) > 0.15 }).map(i => i.sym).join(', ') || 'N/A'}) are up 15%+ — consider adding to real portfolio`
          : `Add 5-10% from ${srcName} top holdings (${srcTickers}) to improve diversification`,
        `Rebalance if tech > 80% — trim NVDA/AAPL gains into laggards for risk-adjusted return improvement`,
      ],
    }
  }, [source, inBoth, onlyMine, onlySrc, myWins, bmWins, srcSectors, scoreboardRows.length])

  // ── My Portfolio description ────────────────────────────────────────────────
  const myTotalEstimate = 126957 // fixed estimate for display

  // ── Dropdown options ────────────────────────────────────────────────────────
  const sourceShortLabel = source?.shortLabel ?? '—'
  const sourceDescription = source?.description ?? ''

  return (
    <AppShell>
      <div className="max-w-[1280px] mx-auto px-6 py-8 space-y-8">

        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight" style={{ color:'var(--text)' }}>Portfolio Compare</h1>
            <p className="text-[13px] mt-0.5" style={{ color:'var(--text-faint)' }}>
              Compare your portfolio against any watchlist, benchmark, or Radar screen
            </p>
          </div>
          <div className="flex items-center gap-2 px-1 py-1 rounded-xl" style={{ background:'var(--surface)', border:'1px solid var(--border-dim)' }}>
            {(['Beginner','Expert'] as const).map(m => (
              <button key={m} onClick={() => setExpert(m === 'Expert')}
                className="px-4 py-1.5 rounded-lg text-[13px] font-medium transition-all"
                style={expert === (m === 'Expert')
                  ? { background:'var(--gold)', color:'#000', boxShadow:'0 2px 8px rgba(201,168,76,0.35)' }
                  : { color:'var(--text-dim)' }}>
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Live import banner */}
        {txImported && (
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl"
            style={{ background:'rgba(201,168,76,0.07)', borderLeft:'3px solid var(--gold)', border:'1px solid rgba(201,168,76,0.25)', borderLeftWidth:'3px', borderLeftColor:'var(--gold)' }}>
            <span className="text-[12px] font-mono" style={{ color:'var(--gold)' }}>📊 Portfolio live-imported from My Portfolio — {myRaw.length} holdings</span>
            <button onClick={() => setTxImported(false)} className="ml-auto text-[11px] px-2 py-0.5 rounded" style={{ color:'var(--text-faint)', background:'var(--surface2)' }}>✕</button>
          </div>
        )}

        {/* Selector */}
        <div className="card p-6">
          <div className="flex items-center gap-4 flex-wrap">
            {/* My Portfolio pill */}
            <div className="flex-1 min-w-[180px] px-4 py-3 rounded-xl flex items-center gap-3"
              style={{ background:'rgba(201,168,76,0.08)', border:'1px solid rgba(201,168,76,0.24)' }}>
              <div className="w-9 h-9 rounded-full flex items-center justify-center text-[14px] font-bold flex-shrink-0"
                style={{ background:'linear-gradient(135deg,var(--gold),#c9a227)', color:'#000' }}>Me</div>
              <div>
                <div className="label-xs">My Portfolio</div>
                <div className="text-[14px] font-semibold" style={{ color:'var(--text)' }}>
                  {myRaw.length} holdings · ${myTotalEstimate.toLocaleString('en-US')}
                </div>
              </div>
            </div>

            <div className="w-10 h-10 rounded-full flex items-center justify-center text-[11px] font-black flex-shrink-0"
              style={{ background:'var(--surface2)', border:'1px solid var(--border-dim)', color:'var(--text-faint)' }}>VS</div>

            {/* Dropdown */}
            <div className="flex-1 min-w-[260px]">
              <div className="label-xs mb-1.5">Compare Against</div>
              <select value={sourceId} onChange={e => setSourceId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl text-[14px] font-medium outline-none cursor-pointer"
                style={{ background:'var(--surface2)', border:'1px solid var(--border-dim)', color:'var(--text)' }}>

                <optgroup label="── MY WATCHLISTS">
                  {watchlists.map(list => {
                    const totalVal = list.isPaper ? list.items.reduce((s, i) => s + (MS[i.sym]?.price ?? 0) * (i.shares ?? 0), 0) : 0
                    const suffix = list.isPaper
                      ? ` · ${list.items.length} positions · $${Math.round(totalVal).toLocaleString('en-US')}`
                      : ` · ${list.items.length} stocks`
                    const badge = list.isPaper ? ' 📋' : list.items.some(i => i.fromRadar) ? ' ✦' : ''
                    return <option key={list.id} value={`wl_${list.id}`}>{list.name}{badge}{suffix}</option>
                  })}
                </optgroup>

                <optgroup label="── RADAR SCREENS">
                  <option value="radar_allmarket">Radar — All Market Top 10</option>
                  <option value="radar_largecap">Radar — Large Cap</option>
                  <option value="radar_midcap">Radar — Mid Cap</option>
                  <option value="radar_smallcap">Radar — Small Cap</option>
                  <option value="radar_tech">Radar — Technology</option>
                  <option value="radar_insider">Radar — Insider Focus</option>
                </optgroup>

                <optgroup label="── BENCHMARKS">
                  <option value="bm_SPY">S&amp;P 500 (SPY)</option>
                  <option value="bm_QQQ">Nasdaq 100 (QQQ)</option>
                  <option value="bm_DIA">Dow Jones (DIA)</option>
                  <option value="bm_IWM">Russell 2000 (IWM)</option>
                </optgroup>

                <optgroup label="── CUSTOM">
                  <option value="custom">Custom Basket — enter tickers</option>
                </optgroup>
              </select>
              {source && <div className="text-[11px] mt-1" style={{ color:'var(--text-faint)' }}>{sourceDescription}</div>}
            </div>

            {/* Source badge */}
            {source && (
              <div className="flex-1 min-w-[160px] px-4 py-3 rounded-xl flex items-center gap-3"
                style={{ background: source.type === 'paper' ? 'rgba(167,139,250,0.08)' : source.type === 'radar' ? 'rgba(201,168,76,0.08)' : 'rgba(99,102,241,0.08)', border: `1px solid ${source.type === 'paper' ? 'rgba(167,139,250,0.24)' : source.type === 'radar' ? 'rgba(201,168,76,0.24)' : 'rgba(99,102,241,0.24)'}` }}>
                <div>
                  <div className="label-xs">
                    {source.type === 'paper' ? 'Paper Portfolio' : source.type === 'radar' ? 'Radar Screen' : source.type === 'benchmark' ? 'Benchmark' : source.type === 'watchlist' ? 'Watchlist' : 'Custom'}
                  </div>
                  <div className="text-[14px] font-semibold truncate max-w-[160px]" style={{ color:'var(--text)' }}>{source.label}</div>
                </div>
              </div>
            )}
          </div>

          {/* Custom input */}
          {sourceId === 'custom' && (
            <div className="mt-4 pt-4 border-t border-white/[0.06]">
              <label className="label-xs block mb-2">Enter up to 10 tickers (comma or space separated)</label>
              <input value={customInput} onChange={e => setCustomInput(e.target.value)}
                placeholder="e.g. AAPL, MSFT, NVDA, TSLA"
                className="w-full px-3 py-2.5 rounded-xl text-[14px] outline-none"
                style={{ background:'var(--surface2)', border:'1px solid var(--border-dim)', color:'var(--text)' }} />
            </div>
          )}
        </div>

        {!source ? (
          <div className="card p-8 text-center text-[13px]" style={{ color:'var(--text-faint)' }}>Select a comparison source above</div>
        ) : (<>

        {/* Section 1: Performance Scoreboard */}
        <div className="card overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.06]">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-[15px] font-semibold" style={{ color:'var(--text)' }}>Performance Scoreboard</h2>
                <p className="text-[12px] mt-0.5" style={{ color:'var(--text-faint)' }}>
                  {source.type === 'benchmark' ? 'Key metrics head-to-head' : 'Equal-weighted averages across all holdings'} — ✓ marks the winner
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-center">
                  <div className="text-[22px] font-black" style={{ color: myWins >= 5 ? GOLD : RED }}>{myWins}</div>
                  <div className="label-xs">Your wins</div>
                </div>
                <div className="text-[13px] font-bold" style={{ color:'var(--text-faint)' }}>/</div>
                <div className="text-center">
                  <div className="text-[22px] font-black" style={{ color: bmWins >= 5 ? GOLD : 'var(--text-dim)' }}>{bmWins}</div>
                  <div className="label-xs">Benchmark</div>
                </div>
                <div className="px-3 py-1.5 rounded-xl text-[12px] font-bold"
                  style={{ background: myWins > bmWins ? 'rgba(29,185,106,0.12)' : 'rgba(232,57,77,0.10)', color: myWins > bmWins ? GREEN : RED, border:`1px solid ${myWins > bmWins ? 'rgba(29,185,106,0.24)' : 'rgba(232,57,77,0.24)'}` }}>
                  {myWins > bmWins ? '🏆 You Lead' : '⚠ Source Leads'}
                </div>
              </div>
            </div>
          </div>
          <table className="w-full">
            <thead>
              <tr style={{ background:'var(--surface2)' }}>
                <th className="py-3 px-4 text-left label-xs">Metric</th>
                <th className="py-3 px-4 text-right label-xs">Your Portfolio</th>
                <th className="py-3 px-4 text-right label-xs">{sourceShortLabel}</th>
              </tr>
            </thead>
            <tbody>
              {scoreboardRows.map(r => (
                <MetricRow key={r.label} label={r.label} mine={r.mine} bm={r.bm} higherBetter={r.higher} fmt={r.fmt} />
              ))}
            </tbody>
            <tfoot>
              <tr style={{ background:'rgba(201,168,76,0.04)', borderTop:'1px solid rgba(201,168,76,0.12)' }}>
                <td className="py-3 px-4 text-[13px] font-bold" style={{ color:'var(--gold)' }}>Overall Edge</td>
                <td className="py-3 px-4 text-right text-[13px] font-bold" style={{ color: myWins > bmWins ? GOLD : 'var(--text-dim)' }}>{myWins} / {scoreboardRows.length}</td>
                <td className="py-3 px-4 text-right text-[13px] font-bold" style={{ color: bmWins > myWins ? GOLD : 'var(--text-dim)' }}>{bmWins} / {scoreboardRows.length}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Section 2: Overlap & Gap */}
        <div className="card p-6">
          <h2 className="text-[15px] font-semibold mb-4" style={{ color:'var(--text)' }}>Overlap &amp; Gap Analysis</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* In Both */}
            <div className="rounded-xl p-4" style={{ background:'rgba(201,168,76,0.06)', border:'1px solid rgba(201,168,76,0.16)' }}>
              <div className="label-xs mb-3" style={{ color: GOLD }}>⬡ In Both ({inBoth.length})</div>
              {inBoth.length === 0
                ? <p className="text-[12px]" style={{ color:'var(--text-faint)' }}>No overlap — fully differentiated</p>
                : inBoth.map(h => (
                  <div key={h.symbol} className="flex items-center justify-between py-1.5 border-b border-white/[0.05] last:border-0">
                    <div>
                      <span className="text-[12px] font-semibold" style={{ color: GOLD }}>{h.symbol}</span>
                      <span className="text-[11px] ml-1.5" style={{ color:'var(--text-faint)' }}>{h.weight}% yours</span>
                    </div>
                    <span className="text-[12px]" style={{ color: clr(h.oneY) }}>{pct(h.oneY)}</span>
                  </div>
                ))
              }
            </div>

            {/* Only Mine */}
            <div className="rounded-xl p-4" style={{ background:'rgba(29,185,106,0.06)', border:'1px solid rgba(29,185,106,0.16)' }}>
              <div className="label-xs mb-3" style={{ color: GREEN }}>+ Only Yours ({onlyMine.length})</div>
              {onlyMine.map(h => (
                <div key={h.symbol} className="flex items-center justify-between py-1.5 border-b border-white/[0.05] last:border-0">
                  <div>
                    <span className="text-[12px] font-semibold" style={{ color: GREEN }}>{h.symbol}</span>
                    <span className="text-[11px] ml-1.5" style={{ color:'var(--text-faint)' }}>{h.weight}%</span>
                  </div>
                  <span className="text-[12px]" style={{ color: clr(h.oneY) }}>{pct(h.oneY)}</span>
                </div>
              ))}
            </div>

            {/* Only Source — Opportunity column */}
            <div className="rounded-xl p-4" style={{ background:'rgba(232,57,77,0.05)', border:'1px solid rgba(232,57,77,0.14)' }}>
              <div className="label-xs mb-3" style={{ color: RED }}>
                → Only in {sourceShortLabel} ({onlySrc.length})
              </div>
              {onlySrc.length === 0
                ? <p className="text-[12px]" style={{ color:'var(--text-faint)' }}>No exclusive holdings</p>
                : onlySrc.slice(0, 8).map(sym => {
                  const ms = MS[sym]
                  const isPaperFlag = source.isPaper
                  return (
                    <div key={sym} className="py-1.5 border-b border-white/[0.05] last:border-0">
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-semibold" style={{ color: RED }}>{sym}</span>
                        {ms && <span className="text-[12px]" style={{ color: clr(ms.returnSinceAdded) }}>{pct(ms.returnSinceAdded)}</span>}
                      </div>
                      {isPaperFlag && (
                        <div className="text-[10px] mt-0.5" style={{ color:'#A78BFA' }}>
                          In your paper portfolio — consider for real portfolio
                        </div>
                      )}
                      {source.type === 'radar' && (() => {
                        const radarItem = source.wlItems?.find(i => i.sym === sym)
                        return radarItem?.radarScore ? (
                          <div className="text-[10px] mt-0.5" style={{ color: GOLD }}>Radar Score: {radarItem.radarScore}</div>
                        ) : null
                      })()}
                    </div>
                  )
                })
              }
              {onlySrc.length > 8 && <div className="text-[11px] mt-2" style={{ color:'var(--text-faint)' }}>+{onlySrc.length - 8} more</div>}
            </div>
          </div>

          {/* Overlap bar */}
          <div className="mt-4 flex items-center gap-3">
            <div className="label-xs w-20 shrink-0">Overlap</div>
            <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background:'var(--surface2)' }}>
              <div className="h-full rounded-full transition-all"
                style={{ width:`${myRaw.length > 0 ? Math.round(inBoth.length / myRaw.length * 100) : 0}%`, background:'linear-gradient(90deg,var(--gold),rgba(201,168,76,0.4))' }} />
            </div>
            <div className="text-[12px] font-semibold w-10 text-right" style={{ color: GOLD }}>
              {myRaw.length > 0 ? Math.round(inBoth.length / myRaw.length * 100) : 0}%
            </div>
          </div>
        </div>

        {/* Section 3: Sector Comparison */}
        <div className="card p-6">
          <h2 className="text-[15px] font-semibold mb-6" style={{ color:'var(--text)' }}>Sector Exposure Comparison</h2>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* My Donut */}
            <div className="flex flex-col items-center">
              <div className="label-xs mb-2">Your Portfolio</div>
              <div className="donut-wrap w-full" style={{ height:180 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={mySectors} dataKey="value" cx="50%" cy="50%" innerRadius={50} outerRadius={72} strokeWidth={1} stroke="rgba(255,255,255,0.06)" paddingAngle={2}>
                      {mySectors.map((s, i) => <Cell key={i} fill={s.fill} />)}
                    </Pie>
                    <Tooltip content={<PieTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 justify-center mt-2">
                {mySectors.map(s => (
                  <span key={s.name} className="flex items-center gap-1 text-[10px]" style={{ color:'var(--text-dim)' }}>
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background:s.fill }} />
                    {s.name} {s.value}%
                  </span>
                ))}
              </div>
            </div>

            {/* Diff Table */}
            <div>
              <div className="label-xs mb-3">Sector Δ (You vs {sourceShortLabel})</div>
              {srcSectors.length === 0
                ? <p className="text-[12px]" style={{ color:'var(--text-faint)' }}>No sector data for this source</p>
                : (
                  <table className="w-full">
                    <thead>
                      <tr>
                        <th className="text-left pb-2 label-xs">Sector</th>
                        <th className="text-right pb-2 label-xs">Yours</th>
                        <th className="text-right pb-2 label-xs">Source</th>
                        <th className="text-right pb-2 label-xs">Δ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allSectorNames.map(name => (
                        <SectorDiffRow key={name} name={name}
                          mine={getSV(mySectors, name)} bm={getSV(srcSectors, name)} />
                      ))}
                    </tbody>
                  </table>
                )
              }
              <div className="mt-4 px-3 py-2 rounded-xl flex gap-2 items-start" style={{ background:'var(--ai-dim)', border:'1px solid rgba(99,102,241,0.2)' }}>
                <span className="text-[13px] shrink-0">✦</span>
                <p className="text-[11px] leading-relaxed" style={{ color:'var(--text-dim)' }}>
                  {getSV(mySectors, 'Technology') > getSV(srcSectors, 'Technology')
                    ? `Your tech overweight vs ${sourceShortLabel} gives upside leverage in bull markets but creates drawdown risk in rate-rising environments.`
                    : `${sourceShortLabel} carries higher tech exposure — your diversification may dampen volatility.`
                  }
                </p>
              </div>
            </div>

            {/* Source Donut */}
            <div className="flex flex-col items-center">
              <div className="label-xs mb-2">{source.label}</div>
              {srcSectors.length > 0 ? (
                <>
                  <div className="donut-wrap w-full" style={{ height:180 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={srcSectors} dataKey="value" cx="50%" cy="50%" innerRadius={50} outerRadius={72} strokeWidth={1} stroke="rgba(255,255,255,0.06)" paddingAngle={2}>
                          {srcSectors.map((s, i) => <Cell key={i} fill={s.fill} />)}
                        </Pie>
                        <Tooltip content={<PieTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 justify-center mt-2">
                    {srcSectors.slice(0, 4).map(s => (
                      <span key={s.name} className="flex items-center gap-1 text-[10px]" style={{ color:'var(--text-dim)' }}>
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ background:s.fill }} />
                        {s.name} {s.value}%
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-[12px] mt-8" style={{ color:'var(--text-faint)' }}>No sector data</div>
              )}
            </div>
          </div>
        </div>

        {/* Section 4: Risk Radar */}
        <div className="card p-6">
          <h2 className="text-[15px] font-semibold mb-1" style={{ color:'var(--text)' }}>Risk Profile Radar</h2>
          <p className="text-[12px] mb-6" style={{ color:'var(--text-faint)' }}>Higher = better. Scores are relative.</p>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
            <div style={{ height:280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={riskData} cx="50%" cy="50%">
                  <PolarGrid stroke="rgba(255,255,255,0.08)" />
                  <PolarAngleAxis dataKey="axis" tick={{ fill:'rgba(156,163,175,0.72)', fontSize:11 }} />
                  <Radar name="Your Portfolio" dataKey="mine" stroke={GOLD} fill={GOLD} fillOpacity={0.18} strokeWidth={1.5} />
                  <Radar name={source.label} dataKey="bm" stroke="#6366F1" fill="#6366F1" fillOpacity={0.12} strokeWidth={1.5} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-3">
              <div className="flex gap-4 mb-4">
                <span className="flex items-center gap-2 text-[12px]" style={{ color:'var(--text-dim)' }}>
                  <span className="w-3 h-[2px] rounded" style={{ background:GOLD, display:'inline-block' }} />Your Portfolio
                </span>
                <span className="flex items-center gap-2 text-[12px]" style={{ color:'var(--text-dim)' }}>
                  <span className="w-3 h-[2px] rounded" style={{ background:'#6366F1', display:'inline-block' }} />{sourceShortLabel}
                </span>
              </div>
              {riskData.map(d => (
                <div key={d.axis}>
                  <div className="flex justify-between mb-1">
                    <span className="text-[12px]" style={{ color:'var(--text-dim)' }}>{d.axis}</span>
                    <span className="text-[11px]" style={{ color:'var(--text-faint)' }}>
                      <span style={{ color:GOLD }}>{d.mine}</span> vs <span style={{ color:'#6366F1' }}>{d.bm}</span>
                    </span>
                  </div>
                  <div className="relative h-1.5 rounded-full overflow-hidden" style={{ background:'var(--surface2)' }}>
                    <div className="absolute inset-y-0 left-0 rounded-full" style={{ width:`${d.bm}%`, background:'rgba(99,102,241,0.36)' }} />
                    <div className="absolute inset-y-0 left-0 rounded-full transition-all" style={{ width:`${d.mine}%`, background:'rgba(201,168,76,0.6)' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Section 5: Deep Dive Table */}
        <div className="card overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-[15px] font-semibold" style={{ color:'var(--text)' }}>Stock-Level Deep Dive</h2>
              <p className="text-[12px] mt-0.5" style={{ color:'var(--text-faint)' }}>Your holdings vs {source.label}</p>
            </div>
            <input type="text" placeholder="Filter stocks…" value={search} onChange={e => setSearch(e.target.value)}
              className="px-3 py-2 rounded-lg text-[13px] outline-none"
              style={{ background:'var(--surface2)', border:'1px solid var(--border-dim)', color:'var(--text)', width:180 }} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ background:'var(--surface2)' }}>
                  <th className="py-3 px-4 text-left label-xs">Symbol</th>
                  <th className="py-3 px-4 text-left label-xs">Name</th>
                  <th className="py-3 px-4 text-right label-xs">Your Wt% <SortBtn col="weight" /></th>
                  <th className="py-3 px-4 text-right label-xs">YTD <SortBtn col="ytd" /></th>
                  <th className="py-3 px-4 text-right label-xs">1Y <SortBtn col="oneY" /></th>
                  <th className="py-3 px-4 text-right label-xs">P/E <SortBtn col="pe" /></th>
                  <th className="py-3 px-4 text-center label-xs">In {sourceShortLabel}?</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map(h => (
                  <tr key={h.symbol} className="border-b border-white/[0.05] last:border-0 hover:bg-white/[0.02] transition-colors">
                    <td className="py-3 px-4">
                      <span className="text-[13px] font-semibold font-mono" style={{ color: GOLD }}>{h.symbol}</span>
                    </td>
                    <td className="py-3 px-4 text-[12px]" style={{ color:'var(--text-dim)' }}>{h.name}</td>
                    <td className="py-3 px-4 text-right text-[13px] font-semibold">{h.weight}%</td>
                    <td className="py-3 px-4 text-right text-[13px] font-medium" style={{ color: clr(h.ytd) }}>{pct(h.ytd)}</td>
                    <td className="py-3 px-4 text-right text-[13px] font-medium" style={{ color: clr(h.oneY) }}>{pct(h.oneY)}</td>
                    <td className="py-3 px-4 text-right text-[12px]" style={{ color:'var(--text-dim)' }}>{h.pe > 0 ? h.pe : 'N/A'}</td>
                    <td className="py-3 px-4 text-center text-[12px]">
                      {h.inSource ? <span style={{ color: GREEN }}>✓</span> : <span style={{ color: DIM }}>—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {tableRows.length === 0 && (
              <div className="py-8 text-center text-[13px]" style={{ color:'var(--text-faint)' }}>
                No holdings match &ldquo;{search}&rdquo;
              </div>
            )}
          </div>
        </div>

        {/* Section 6: AI Opportunity Report */}
        <div className="card overflow-hidden">
          <button onClick={() => setAiOpen(o => !o)}
            className="w-full px-6 py-4 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
            style={{ borderBottom: aiOpen ? '1px solid var(--border-dim)' : 'none' }}>
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                style={{ background:'var(--ai-dim)', border:'1px solid rgba(99,102,241,0.28)' }}>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="#818CF8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 1v3M8 12v3M1 8h3M12 8h3M3.05 3.05l2.12 2.12M10.83 10.83l2.12 2.12M10.83 5.17l2.12-2.12M3.05 12.95l2.12-2.12"/>
                </svg>
              </div>
              <div className="text-left">
                <div className="text-[14px] font-semibold" style={{ color:'var(--text)' }}>AI Opportunity Report</div>
                <div className="text-[11px]" style={{ color:'var(--text-faint)' }}>
                  Personalized analysis vs {source.label} · {aiOpen ? 'Click to collapse' : 'Click to expand'}
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold text-white ml-1" style={{ background:'var(--ai)' }}>AI</span>
            </div>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
              style={{ color:'var(--text-faint)', transform: aiOpen ? 'rotate(180deg)' : 'none', transition:'transform 0.2s' }}>
              <path d="M4 6l4 4 4-4"/>
            </svg>
          </button>

          {aiOpen && aiReport && (
            <div className="px-6 py-6 space-y-6">
              <div className="px-4 py-3 rounded-xl" style={{ background:'rgba(201,168,76,0.07)', border:'1px solid rgba(201,168,76,0.18)' }}>
                <p className="text-[14px] font-semibold leading-relaxed" style={{ color: GOLD }}>{aiReport.headline}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <div className="label-xs mb-3" style={{ color: GREEN }}>✦ Strengths</div>
                  <div className="space-y-2">
                    {aiReport.strengths.map((s, i) => (
                      <div key={i} className="flex gap-2 text-[12px] leading-relaxed" style={{ color:'var(--text-dim)' }}>
                        <span className="mt-0.5 shrink-0" style={{ color: GREEN }}>↑</span>{s}
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="label-xs mb-3" style={{ color: RED }}>⚠ Risks</div>
                  <div className="space-y-2">
                    {aiReport.risks.map((r, i) => (
                      <div key={i} className="flex gap-2 text-[12px] leading-relaxed" style={{ color:'var(--text-dim)' }}>
                        <span className="mt-0.5 shrink-0" style={{ color: RED }}>↓</span>{r}
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="label-xs mb-3" style={{ color: GOLD }}>→ Opportunities</div>
                  <div className="space-y-2">
                    {aiReport.opportunities.map((o, i) => (
                      <div key={i} className="flex gap-2 text-[12px] leading-relaxed" style={{ color:'var(--text-dim)' }}>
                        <span className="mt-0.5 shrink-0" style={{ color: GOLD }}>→</span>{o}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              {expert && (
                <div style={{ height:160 }}>
                  <div className="label-xs mb-3">1-Year Return by Your Holdings</div>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={myRaw} margin={{ top:0, right:0, left:-20, bottom:0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                      <XAxis dataKey="symbol" tick={{ fill:'rgba(156,163,175,0.6)', fontSize:10 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill:'rgba(156,163,175,0.6)', fontSize:10 }} axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
                      <Bar dataKey="oneY" radius={[4,4,0,0]}>
                        {myRaw.map((h, i) => <Cell key={i} fill={h.oneY >= 0 ? GOLD : RED} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
              <div className="text-[11px] pt-2 border-t border-white/[0.06]" style={{ color:'var(--text-faint)' }}>
                ✦ AI-generated analysis using live watchlist &amp; portfolio data. Not financial advice.
              </div>
            </div>
          )}
        </div>

        </>)}
      </div>
    </AppShell>
  )
}

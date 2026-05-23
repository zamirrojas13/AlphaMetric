'use client'
import AppShell from '@/components/layout/AppShell'
import StockLogo from '@/components/ui/StockLogo'
import CountUp from '@/components/ui/CountUp'
import Link from 'next/link'
import { useEffect, useState, useRef, useCallback } from 'react'
import { PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, BarChart, Bar, ReferenceLine } from 'recharts'

// ── Interfaces ─────────────────────────────────────────────────────────────
interface Quote   { symbol: string; price: number; change: number; changePercentage: number }
interface Profile { beta?: number | null }
interface SectorData    { sector: string; changesPercentage: string; symbol: string }
interface EarningEvent  { symbol: string; date: string; estimate: number | null; yoyPct: number | null }
interface DivData       { annualDps: number | null; currentYield: number | null; frequency: string; nextExDate: string | null }
interface NewsItem      { id: string; title: string; url: string; source: string; publishedAt: number; sentiment?: 'positive'|'negative'|'neutral' }
interface MarketMetrics { pe: number|null; forwardPE: number|null; epsGrowthYoY: number|null; shillerPE: number|null }
interface SuperInvestorHolding { investor: string; fund: string; symbol: string; value: number; changeType: 'new'|'added'|'reduced'|'sold' }
interface EcoEvent      { label: string; date: string; value: string|null; previous: string|null; unit: string }

// ── Static data ────────────────────────────────────────────────────────────
const DEMO_HOLDINGS = [
  { sym: 'AAPL',  name: 'Apple',     shares: 100, avgCost: 159.22 },
  { sym: 'NVDA',  name: 'NVIDIA',    shares: 20,  avgCost: 493.50 },
  { sym: 'MSFT',  name: 'Microsoft', shares: 40,  avgCost: 338.11 },
  { sym: 'TSLA',  name: 'Tesla',     shares: 50,  avgCost: 217.45 },
  { sym: 'META',  name: 'Meta',      shares: 20,  avgCost: 315.30 },
  { sym: 'AMZN',  name: 'Amazon',    shares: 30,  avgCost: 158.90 },
  { sym: 'GOOGL', name: 'Alphabet',  shares: 60,  avgCost: 142.00 },
  { sym: 'JPM',   name: 'JPMorgan',  shares: 35,  avgCost: 175.80 },
]
const FALLBACK_BETAS: Record<string, number> = {
  AAPL:1.24, NVDA:1.92, MSFT:0.90, TSLA:2.20, META:1.42, AMZN:1.18, GOOGL:1.06, JPM:1.12,
}
const MARKET_STRIP = [
  { sym:'^GSPC', label:'S&P 500',  bond:false },
  { sym:'^IXIC', label:'NASDAQ',   bond:false },
  { sym:'^DJI',  label:'DJIA',     bond:false },
  { sym:'^TNX',  label:'10Y Bond', bond:true  },
]
const WATCHLIST    = ['AAPL','NVDA','MSFT','TSLA','META','AMZN','GOOGL','JPM']
const SLICE_COLORS = ['#D9B26A','#60A5FA','#34D399','#F87171','#A78BFA','#FBBF24','#2DD4BF','#FB923C','#E879F9','#64748B']
const QUICK_LINKS = [
  { href:'/screener', label:'Stock Screener',   icon:<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 4h12M4 8h8M6 12h4"/></svg> },
  { href:'/reports',  label:'AI Reports',        icon:<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8 1v3M8 12v3M1 8h3M12 8h3M3.05 3.05l2.12 2.12M10.83 10.83l2.12 2.12M10.83 5.17l2.12-2.12M3.05 12.95l2.12-2.12"/></svg> },
  { href:'/dcf',      label:'DCF Calculator',    icon:<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="1" width="12" height="14" rx="1.5"/><rect x="4" y="3" width="8" height="3" rx="0.5"/></svg> },
  { href:'/wealth',   label:'Wealth Planner',    icon:<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12 L4 8 L7 10 L10 5 L13 7 L15 3"/><path d="M1 14 h14"/></svg> },
  { href:'/market',   label:'Market Comparison', icon:<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 14V8m4 6V5m4 9V3m4 11V7"/></svg> },
]

// ── Widget size system ─────────────────────────────────────────────────────
type WidgetSize = 'sm' | 'md-h' | 'md-v' | 'lg' | 'xl' | 'xl-lg'

const SIZE_CONFIG: Record<WidgetSize, { cols: number; rows: number; label: string; tip: string }> = {
  'sm':    { cols:1, rows:1, label:'Small',    tip:'1×1 compact square'      },
  'md-h':  { cols:2, rows:1, label:'Wide',     tip:'2×1 horizontal rectangle' },
  'md-v':  { cols:1, rows:2, label:'Tall',     tip:'1×2 vertical rectangle'   },
  'lg':    { cols:2, rows:2, label:'Large',    tip:'2×2 big square'            },
  'xl':    { cols:4, rows:1, label:'Full',     tip:'4×1 full-width banner'    },
  'xl-lg': { cols:4, rows:2, label:'Full XL',  tip:'4×2 full-width tall'      },
}

// ── Widget catalog ─────────────────────────────────────────────────────────
type WidgetId =
  | 'portfolio-value' | 'todays-gain'   | 'total-return' | 'total-return-pct'
  | 'beta'            | 'alpha'          | 'positions'    | 'cash'
  | 'market-pulse'    | 'allocation'     | 'research-tools'
  | 'daily-winners'   | 'daily-losers'   | 'alltime-winners' | 'alltime-losers'
  | 'ai-analysis'
  | 'portfolio-chart'   | 'portfolio-health' | 'sector-breakdown' | 'dividend-income'
  | 'cost-basis'        | 'sharpe-ratio'     | 'unrealized-gain'  | 'market-sectors'
  | 'market-metrics'    | 'economic-calendar'| 'earnings-calendar'| 'market-heatmap'
  | 'news-feed'         | 'ai-news-digest'   | 'super-investors'  | 'stock-spotlight'
  | 'ai-risk-alert'     | 'fire-progress'    | 'net-worth'        | 'savings-rate'
  | 'wealth-coach'      | 'watchlist-compact'
  | 'radar-top-pick'    | 'radar-track-record' | 'radar-insider-alert'
  | 'watchlist-best-worst' | 'watchlist-heatmap'
  | 'portfolio-top-movers' | 'portfolio-dividends'
  | 'research-valuation'   | 'research-dcf'       | 'research-insiders'
  | 'news-portfolio'
  | 'market-fear-greed'    | 'market-sector-grid'
  | 'wealth-goals'         | 'screener-top-picks'

interface WidgetMeta {
  id: WidgetId; label: string; defaultSize: WidgetSize
  sizes: WidgetSize[]; level: string; desc: string
}
const WIDGET_CATALOG: WidgetMeta[] = [
  { id:'portfolio-value',  label:'Portfolio Value',      defaultSize:'sm',   sizes:['sm','md-h'],           level:'Beginner',     desc:'Total market value of your holdings'           },
  { id:'todays-gain',      label:"Today's Gain",         defaultSize:'sm',   sizes:['sm','md-h'],           level:'Beginner',     desc:"Daily P&L with dollar amount and percentage"   },
  { id:'total-return',     label:'Total Return $',       defaultSize:'sm',   sizes:['sm'],                  level:'Beginner',     desc:'All-time dollar gain or loss vs cost basis'    },
  { id:'total-return-pct', label:'Total Return %',       defaultSize:'sm',   sizes:['sm'],                  level:'Beginner',     desc:'Percentage return vs your cost basis'          },
  { id:'beta',             label:'Beta',                 defaultSize:'sm',   sizes:['sm'],                  level:'Intermediate', desc:'Portfolio volatility relative to the market'   },
  { id:'alpha',            label:'Alpha',                defaultSize:'sm',   sizes:['sm','md-h'],           level:'Intermediate', desc:'Risk-adjusted excess return vs SPY'            },
  { id:'positions',        label:'Positions',            defaultSize:'sm',   sizes:['sm'],                  level:'Beginner',     desc:'Number of open holdings in your portfolio'     },
  { id:'cash',             label:'Cash',                 defaultSize:'sm',   sizes:['sm','md-h'],           level:'Beginner',     desc:'Liquid cash position — click pencil to edit'   },
  { id:'market-pulse',     label:'Market Pulse',         defaultSize:'md-h', sizes:['md-h','lg'],           level:'Beginner',     desc:'Live prices and changes for your watchlist'    },
  { id:'allocation',       label:'Portfolio Allocation', defaultSize:'sm',   sizes:['sm','md-v','lg'],      level:'Beginner',     desc:'Position weights as a donut chart'             },
  { id:'research-tools',   label:'Research Tools',       defaultSize:'sm',   sizes:['sm','md-v'],           level:'Beginner',     desc:'Quick links to screeners, DCF, and reports'   },
  { id:'daily-winners',    label:'Daily Winners',        defaultSize:'sm',   sizes:['sm','md-v','lg'],      level:'Beginner',     desc:"Your top gainers today"                        },
  { id:'daily-losers',     label:'Daily Losers',         defaultSize:'sm',   sizes:['sm','md-v','lg'],      level:'Beginner',     desc:'Your biggest decliners today'                  },
  { id:'alltime-winners',  label:'All-Time Winners',     defaultSize:'sm',   sizes:['sm','md-v','lg'],      level:'Intermediate', desc:'Best performers since you bought them'         },
  { id:'alltime-losers',   label:'All-Time Losers',      defaultSize:'sm',   sizes:['sm','md-v','lg'],      level:'Intermediate', desc:'Worst performers since purchase'               },
  { id:'ai-analysis',      label:'AI Portfolio Analysis',defaultSize:'xl',   sizes:['xl','xl-lg'],          level:'Beginner',     desc:'Claude-powered deep dive into your portfolio'  },
  { id:'portfolio-chart',    label:'Portfolio Chart',        defaultSize:'xl',   sizes:['xl','xl-lg'],          level:'Beginner',     desc:'Portfolio performance vs SPY over time'            },
  { id:'portfolio-health',   label:'Portfolio Health',       defaultSize:'sm',   sizes:['sm','md-h'],           level:'Intermediate', desc:'A–D grade based on quality metrics'                },
  { id:'sector-breakdown',   label:'Sector Breakdown',       defaultSize:'md-h', sizes:['md-h','lg'],           level:'Intermediate', desc:'Your portfolio weight by sector'                   },
  { id:'dividend-income',    label:'Dividend Income',        defaultSize:'sm',   sizes:['sm','md-h'],           level:'Intermediate', desc:'Annual projected dividends from holdings'          },
  { id:'cost-basis',         label:'Cost Basis',             defaultSize:'sm',   sizes:['sm','md-h'],           level:'Beginner',     desc:'What you paid vs current value'                   },
  { id:'sharpe-ratio',       label:'Sharpe Ratio',           defaultSize:'sm',   sizes:['sm'],                  level:'Expert',       desc:'Risk-adjusted return of your portfolio'            },
  { id:'unrealized-gain',    label:'Unrealized Gain',        defaultSize:'sm',   sizes:['sm'],                  level:'Beginner',     desc:'Unrealized dollar P&L across all positions'       },
  { id:'market-sectors',     label:'Market Sectors',         defaultSize:'md-h', sizes:['md-h','lg'],           level:'Intermediate', desc:'S&P 500 sector performance today'                 },
  { id:'market-metrics',     label:'Market Metrics',         defaultSize:'sm',   sizes:['sm','md-h'],           level:'Expert',       desc:'Shiller PE, trailing PE, forward PE'              },
  { id:'economic-calendar',  label:'Economic Calendar',      defaultSize:'md-v', sizes:['md-v','lg'],           level:'Intermediate', desc:'Upcoming macro events: CPI, Fed, GDP'             },
  { id:'earnings-calendar',  label:'Earnings Calendar',      defaultSize:'md-v', sizes:['md-v','lg'],           level:'Intermediate', desc:'Upcoming earnings dates for your holdings'         },
  { id:'market-heatmap',     label:'Market Heatmap',         defaultSize:'md-h', sizes:['md-h','lg'],           level:'Intermediate', desc:'Color-coded daily performance for your holdings'  },
  { id:'news-feed',          label:'News Feed',              defaultSize:'md-v', sizes:['md-v','lg','xl'],      level:'Beginner',     desc:'Latest headlines for your portfolio holdings'     },
  { id:'ai-news-digest',     label:'AI News Digest',         defaultSize:'md-h', sizes:['md-h','xl'],           level:'Beginner',     desc:'AI-written market summary for today'              },
  { id:'super-investors',    label:'Super Investors',        defaultSize:'md-v', sizes:['md-v','lg'],           level:'Expert',       desc:'What Buffett, Ackman & others are buying'        },
  { id:'stock-spotlight',    label:'Stock Spotlight',        defaultSize:'sm',   sizes:['sm','md-h'],           level:'Intermediate', desc:'Quick look at any ticker with grade & price'      },
  { id:'ai-risk-alert',      label:'AI Risk Alert',          defaultSize:'md-h', sizes:['md-h'],                level:'Expert',       desc:'AI-flagged top risks in your portfolio'           },
  { id:'fire-progress',      label:'FIRE Progress',          defaultSize:'sm',   sizes:['sm','md-h'],           level:'Beginner',     desc:'Progress toward your financial independence goal'  },
  { id:'net-worth',          label:'Net Worth',              defaultSize:'sm',   sizes:['sm'],                  level:'Beginner',     desc:'Total net worth: portfolio + cash'                 },
  { id:'savings-rate',       label:'Savings Rate',           defaultSize:'sm',   sizes:['sm','md-h'],           level:'Beginner',     desc:'Monthly savings rate — editable target'           },
  { id:'wealth-coach',       label:'Wealth Coach',           defaultSize:'md-h', sizes:['md-h'],                level:'Intermediate', desc:'Daily AI insight on your wealth journey'          },
  { id:'watchlist-compact',  label:'Watchlist',              defaultSize:'md-h', sizes:['md-h','lg'],           level:'Beginner',     desc:'Your watchlist with live prices and sparklines'   },
  // ── Radar widgets ───────────────────────────────────────────────────────────
  { id:'radar-top-pick',      label:'Radar Top Pick',         defaultSize:'md-h', sizes:['sm','md-h'],           level:'Intermediate', desc:"Today's #1 AI-scored stock from the Radar scan"   },
  { id:'radar-track-record',  label:'Radar Track Record',     defaultSize:'sm',   sizes:['sm','md-h'],           level:'Intermediate', desc:'Radar past performance vs S&P 500 benchmark'      },
  { id:'radar-insider-alert', label:'Radar Insider Alert',    defaultSize:'sm',   sizes:['sm','md-h'],           level:'Expert',       desc:'Latest insider buying signal surfaced by Radar'    },
  // ── Watchlist widgets ───────────────────────────────────────────────────────
  { id:'watchlist-best-worst',label:'Best & Worst Today',     defaultSize:'md-h', sizes:['md-h','lg'],           level:'Beginner',     desc:'Best and worst performers in your holdings today' },
  { id:'watchlist-heatmap',   label:'Holdings Heatmap',       defaultSize:'md-h', sizes:['md-h','lg'],           level:'Intermediate', desc:'Color-coded grid of all positions by daily return' },
  // ── Portfolio extras ────────────────────────────────────────────────────────
  { id:'portfolio-top-movers',label:'Top 3 Movers',           defaultSize:'sm',   sizes:['sm','md-v'],           level:'Beginner',     desc:'Biggest movers in your portfolio right now'       },
  { id:'portfolio-dividends', label:'Next Dividends',         defaultSize:'sm',   sizes:['sm','md-h'],           level:'Intermediate', desc:'Upcoming ex-dividend dates and projected income'  },
  // ── Research widgets ────────────────────────────────────────────────────────
  { id:'research-valuation',  label:'Valuation Score',        defaultSize:'md-h', sizes:['md-h','lg'],           level:'Intermediate', desc:'5-pillar valuation scorecard for your top holding' },
  { id:'research-dcf',        label:'DCF Quick View',         defaultSize:'sm',   sizes:['sm','md-h'],           level:'Expert',       desc:'DCF fair value vs current price + margin of safety'},
  { id:'research-insiders',   label:'Insider Transactions',   defaultSize:'md-v', sizes:['md-v','lg'],           level:'Expert',       desc:'Recent insider buys/sells across your holdings'   },
  // ── News extras ─────────────────────────────────────────────────────────────
  { id:'news-portfolio',      label:'Portfolio News',         defaultSize:'md-v', sizes:['md-v','lg','xl'],      level:'Beginner',     desc:'News filtered to stocks in your portfolio'         },
  // ── Market extras ───────────────────────────────────────────────────────────
  { id:'market-fear-greed',   label:'Fear & Greed',           defaultSize:'sm',   sizes:['sm','md-h'],           level:'Beginner',     desc:'CNN Fear & Greed Index gauge with trend arrow'    },
  { id:'market-sector-grid',  label:'Sector Grid',            defaultSize:'md-h', sizes:['md-h','lg'],           level:'Intermediate', desc:'All 11 S&P sectors as color tiles by performance' },
  // ── Planning extras ─────────────────────────────────────────────────────────
  { id:'wealth-goals',        label:'Wealth Goals',           defaultSize:'md-h', sizes:['md-h','lg'],           level:'Beginner',     desc:'Progress toward your savings and wealth goals'    },
  // ── Tools extras ────────────────────────────────────────────────────────────
  { id:'screener-top-picks',  label:'Screener Top Picks',     defaultSize:'md-v', sizes:['md-v','lg'],           level:'Intermediate', desc:'Top value stocks from the screener right now'     },
]
const WIDGET_META = Object.fromEntries(WIDGET_CATALOG.map(w => [w.id, w])) as Record<WidgetId, WidgetMeta>

// Category + difficulty maps (keeps WIDGET_CATALOG clean)
const WIDGET_CATEGORY: Record<WidgetId, string> = {
  'portfolio-value':'Portfolio',  'todays-gain':'Portfolio',    'total-return':'Portfolio',
  'total-return-pct':'Portfolio', 'positions':'Portfolio',      'cash':'Portfolio',
  'portfolio-chart':'Portfolio',  'portfolio-health':'Portfolio','sector-breakdown':'Portfolio',
  'dividend-income':'Portfolio',  'cost-basis':'Portfolio',     'unrealized-gain':'Portfolio',
  'allocation':'Portfolio',
  'beta':'Analysis',              'alpha':'Analysis',           'sharpe-ratio':'Analysis',
  'daily-winners':'Analysis',     'daily-losers':'Analysis',    'alltime-winners':'Analysis',
  'alltime-losers':'Analysis',    'ai-risk-alert':'Analysis',   'super-investors':'Analysis',
  'market-pulse':'Market',        'market-sectors':'Market',    'market-metrics':'Market',
  'economic-calendar':'Market',   'earnings-calendar':'Market', 'watchlist-compact':'Market',
  'market-heatmap':'Market',
  'news-feed':'News',             'ai-news-digest':'AI',        'ai-analysis':'AI',
  'wealth-coach':'AI',
  'fire-progress':'Planning',     'net-worth':'Planning',       'savings-rate':'Planning',
  'research-tools':'Tools',       'stock-spotlight':'Tools',
  // new
  'radar-top-pick':'Radar',       'radar-track-record':'Radar', 'radar-insider-alert':'Radar',
  'watchlist-best-worst':'Watchlist','watchlist-heatmap':'Watchlist',
  'portfolio-top-movers':'Portfolio','portfolio-dividends':'Portfolio',
  'research-valuation':'Research','research-dcf':'Research',   'research-insiders':'Research',
  'news-portfolio':'News',
  'market-fear-greed':'Market',   'market-sector-grid':'Market',
  'wealth-goals':'Planning',
  'screener-top-picks':'Tools',
}
const LIB_TABS = ['All','Portfolio','Radar','Watchlist','Market','Analysis','Research','AI','News','Planning','Tools'] as const
type LibTab = typeof LIB_TABS[number]

interface WidgetConfig { id: WidgetId; size: WidgetSize; key: string }

// unique key per instance (allows duplicate widget types)
let _kc = 0
const makeKey = (id: string) => `${id}-${++_kc}`

const DEFAULT_LAYOUT: WidgetConfig[] = [
  { id:'portfolio-value',  size:'sm',   key:'d-pv'  }, { id:'todays-gain',     size:'sm',   key:'d-tg'  },
  { id:'total-return',     size:'sm',   key:'d-tr'  }, { id:'total-return-pct',size:'sm',   key:'d-trp' },
  { id:'beta',             size:'sm',   key:'d-bt'  }, { id:'alpha',           size:'sm',   key:'d-al'  },
  { id:'positions',        size:'sm',   key:'d-ps'  }, { id:'cash',            size:'sm',   key:'d-ca'  },
  { id:'market-pulse',     size:'md-h', key:'d-mp'  }, { id:'allocation',      size:'sm',   key:'d-ac'  },
  { id:'research-tools',   size:'sm',   key:'d-rt'  },
  { id:'daily-winners',    size:'sm',   key:'d-dw'  }, { id:'daily-losers',    size:'sm',   key:'d-dl'  },
  { id:'alltime-winners',  size:'sm',   key:'d-aw'  }, { id:'alltime-losers',  size:'sm',   key:'d-alt' },
  { id:'ai-analysis',      size:'xl',   key:'d-ai'  },
]

// Row templates: combinations that add to exactly 4 columns
const ROW_TEMPLATES: { label: string; tip: string; pattern: [WidgetSize, WidgetSize?, WidgetSize?, WidgetSize?] }[] = [
  { label:'4 × Small',    tip:'1+1+1+1', pattern:['sm','sm','sm','sm']    },
  { label:'2 × Wide',     tip:'2+2',     pattern:['md-h','md-h']          },
  { label:'Wide + 2 Sm',  tip:'2+1+1',   pattern:['md-h','sm','sm']       },
  { label:'2 Sm + Wide',  tip:'1+1+2',   pattern:['sm','sm','md-h']       },
  { label:'Full Width',   tip:'4',       pattern:['xl']                   },
  { label:'Full XL',      tip:'4 tall',  pattern:['xl-lg']                },
]
type PresetKey = 'Beginner' | 'Intermediate' | 'Expert'
// Presets store ids+sizes only; keys are generated fresh on apply
const PRESET_DEFS: Record<PresetKey, { desc: string; layout: { id: WidgetId; size: WidgetSize }[] }> = {
  Beginner: {
    desc: 'Clean essentials — great for getting started',
    layout: [
      { id:'portfolio-value', size:'md-h' }, { id:'todays-gain',   size:'sm'   },
      { id:'total-return',    size:'sm'   }, { id:'positions',      size:'sm'   },
      { id:'cash',            size:'sm'   }, { id:'market-pulse',   size:'md-h' },
      { id:'allocation',      size:'sm'   }, { id:'research-tools', size:'md-v' },
      { id:'daily-winners',   size:'sm'   }, { id:'daily-losers',   size:'sm'   },
      { id:'ai-analysis',     size:'xl'   },
    ],
  },
  Intermediate: { desc: 'Full dashboard with all metrics', layout: DEFAULT_LAYOUT },
  Expert: {
    desc: 'Risk-focused and data-dense',
    layout: [
      { id:'portfolio-value',  size:'md-h' }, { id:'total-return-pct',size:'sm'   },
      { id:'beta',             size:'sm'   }, { id:'alpha',           size:'md-h' },
      { id:'cash',             size:'sm'   }, { id:'market-pulse',    size:'lg'   },
      { id:'allocation',       size:'md-v' }, { id:'daily-winners',   size:'md-v' },
      { id:'daily-losers',     size:'md-v' }, { id:'alltime-winners', size:'md-v' },
      { id:'alltime-losers',   size:'md-v' }, { id:'ai-analysis',     size:'xl-lg'},
    ],
  },
}

// ── Sub-components ─────────────────────────────────────────────────────────
const PencilIcon = () => (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 2l3 3L5 14H2v-3L11 2Z"/></svg>
)
const CheckIcon = () => (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 8l4 4 8-8"/></svg>
)
const GripIcon = () => (
  <svg width="12" height="12" viewBox="0 0 14 14" fill="currentColor">
    <circle cx="4" cy="3" r="1.2"/><circle cx="10" cy="3" r="1.2"/>
    <circle cx="4" cy="7" r="1.2"/><circle cx="10" cy="7" r="1.2"/>
    <circle cx="4" cy="11" r="1.2"/><circle cx="10" cy="11" r="1.2"/>
  </svg>
)

// Size thumbnail: scaled rectangle showing proportional shape
function SizeThumb({ size, active }: { size: WidgetSize; active: boolean }) {
  const shapes: Record<WidgetSize,[number,number]> = {
    'sm':[12,12], 'md-h':[24,12], 'md-v':[12,24], 'lg':[24,24], 'xl':[40,12], 'xl-lg':[40,24],
  }
  const [w,h] = shapes[size]
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display:'block', flexShrink:0 }}>
      <rect x="0.5" y="0.5" width={w-1} height={h-1} rx="2.5"
        fill={active ? 'var(--gold)' : 'transparent'}
        stroke={active ? 'var(--gold)' : 'var(--text-faint)'} strokeWidth="1.5" />
    </svg>
  )
}

function MoverRow({ sym, price, stat, statColor }: { sym:string; price:string; stat:string; statColor:string }) {
  return (
    <Link href={`/stock/${sym}`}
      className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-white/[0.03] transition-colors"
      style={{ borderBottom:'1px solid var(--border-dim)' }}>
      <StockLogo symbol={sym} size={24} rounded="rounded-md" />
      <span className="font-mono text-[12px] font-semibold flex-1" style={{ color:'var(--gold)' }}>{sym}</span>
      <span className="font-mono text-[12px]" style={{ color:'var(--text-dim)' }}>{price}</span>
      <span className="font-mono text-[12px] font-semibold" style={{ color:statColor }}>{stat}</span>
    </Link>
  )
}

// Mini sparkline for KPI cards — animated draw-on + pulsing endpoint
const UP_SPARK   = [{v:10},{v:12},{v:9},{v:14},{v:11},{v:16},{v:15}]
const DOWN_SPARK = [{v:15},{v:13},{v:16},{v:11},{v:14},{v:9},{v:10}]

interface DotProps { cx?: number; cy?: number; index?: number; dataLength?: number; color?: string }
function PulsingDot({ cx=0, cy=0, index=0, dataLength=0, color='#C9A84C' }: DotProps) {
  if (index !== dataLength - 1) return null
  return (
    <g>
      <circle cx={cx} cy={cy} r={3} fill={color} />
      <circle cx={cx} cy={cy} r={3} fill={color} className="spark-dot" style={{opacity:0.6}} />
    </g>
  )
}

function Sparkline({ positive }: { positive: boolean }) {
  const data  = positive ? UP_SPARK : DOWN_SPARK
  const color = positive ? '#C9A84C' : '#E8394D'
  return (
    <div className="sparkline-wrap">
      <ResponsiveContainer width="100%" height={36}>
        <LineChart data={data} margin={{top:4,right:4,left:0,bottom:4}}>
          <Line
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={1.5}
            isAnimationActive={true}
            animationDuration={800}
            animationEasing="ease-out"
            dot={(props: { cx: number; cy: number; index: number }) => (
              <PulsingDot key={props.index} cx={props.cx} cy={props.cy} index={props.index} dataLength={data.length} color={color}/>
            )}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function MoverRowCompact({ sym, stat, statColor }: { sym:string; stat:string; statColor:string }) {
  return (
    <Link href={`/stock/${sym}`}
      className="flex items-center gap-2 px-3 py-2 hover:bg-white/[0.03] transition-colors"
      style={{ borderBottom:'1px solid var(--border-dim)' }}>
      <StockLogo symbol={sym} size={20} rounded="rounded-md" />
      <span className="font-mono text-[11px] font-semibold flex-1" style={{ color:'var(--gold)' }}>{sym}</span>
      <span className="font-mono text-[11px] font-semibold" style={{ color:statColor }}>{stat}</span>
    </Link>
  )
}

// ── Mock / seed data (replaced by live API when keys are configured) ────────
const MOCK_QUOTES: Record<string,Quote> = {
  'AAPL':  { symbol:'AAPL',  price:191.24,  change:1.35,   changePercentage: 0.71  },
  'NVDA':  { symbol:'NVDA',  price:875.39,  change:12.48,  changePercentage: 1.45  },
  'MSFT':  { symbol:'MSFT',  price:378.85,  change:-2.14,  changePercentage:-0.56  },
  'TSLA':  { symbol:'TSLA',  price:177.82,  change:3.21,   changePercentage: 1.84  },
  'META':  { symbol:'META',  price:505.63,  change:6.72,   changePercentage: 1.35  },
  'AMZN':  { symbol:'AMZN',  price:184.92,  change:0.98,   changePercentage: 0.53  },
  'GOOGL': { symbol:'GOOGL', price:165.33,  change:-1.24,  changePercentage:-0.74  },
  'JPM':   { symbol:'JPM',   price:212.47,  change:1.83,   changePercentage: 0.87  },
  'SPY':   { symbol:'SPY',   price:524.85,  change:2.13,   changePercentage: 0.41  },
  '^GSPC': { symbol:'^GSPC', price:5248.49, change:21.43,  changePercentage: 0.41  },
  '^IXIC': { symbol:'^IXIC', price:16421.36,change:87.56,  changePercentage: 0.54  },
  '^DJI':  { symbol:'^DJI',  price:38671.69,change:125.72, changePercentage: 0.33  },
  '^TNX':  { symbol:'^TNX',  price:4.28,    change:-0.03,  changePercentage:-0.69  },
}
const MOCK_HIST: Record<string,Record<string,number>> = {
  'AAPL':  { '2020':130.96,'2021':177.57,'2022':129.93,'2023':192.53,'2024':185.92,'2025':191.24 },
  'NVDA':  { '2020':133.00,'2021':294.10,'2022':146.14,'2023':495.22,'2024':791.00,'2025':875.39 },
  'MSFT':  { '2020':222.42,'2021':336.32,'2022':239.82,'2023':374.51,'2024':374.00,'2025':378.85 },
  'TSLA':  { '2020':235.22,'2021':352.26,'2022':123.18,'2023':248.48,'2024':248.50,'2025':177.82 },
  'META':  { '2020':273.16,'2021':336.35,'2022':120.34,'2023':353.96,'2024':589.34,'2025':505.63 },
  'AMZN':  { '2020':163.52,'2021':170.40,'2022': 83.98,'2023':153.42,'2024':201.20,'2025':184.92 },
  'GOOGL': { '2020': 87.76,'2021':144.44,'2022': 88.23,'2023':140.93,'2024':175.16,'2025':165.33 },
  'JPM':   { '2020':127.07,'2021':166.67,'2022':134.10,'2023':196.20,'2024':195.28,'2025':212.47 },
  'SPY':   { '2020':373.88,'2021':478.44,'2022':382.44,'2023':474.46,'2024':523.94,'2025':524.85 },
}
const MOCK_SECTORS: SectorData[] = [
  { sector:'Technology',      changesPercentage:'1.23',  symbol:'XLK'  },
  { sector:'Financials',      changesPercentage:'-0.45', symbol:'XLF'  },
  { sector:'Healthcare',      changesPercentage:'0.67',  symbol:'XLV'  },
  { sector:'Energy',          changesPercentage:'2.14',  symbol:'XLE'  },
  { sector:'Consumer Disc.',  changesPercentage:'0.89',  symbol:'XLY'  },
  { sector:'Communication',   changesPercentage:'-0.23', symbol:'XLC'  },
  { sector:'Industrials',     changesPercentage:'0.45',  symbol:'XLI'  },
  { sector:'Materials',       changesPercentage:'1.02',  symbol:'XLB'  },
  { sector:'Real Estate',     changesPercentage:'-1.15', symbol:'XLRE' },
  { sector:'Utilities',       changesPercentage:'-0.78', symbol:'XLU'  },
  { sector:'Consumer Staples',changesPercentage:'0.31',  symbol:'XLP'  },
]
const MOCK_MARKET_METS: MarketMetrics = { pe:22.4, forwardPE:19.8, epsGrowthYoY:8.3, shillerPE:31.2 }
const MOCK_EARNINGS: EarningEvent[] = [
  { symbol:'AAPL',  date:'2025-05-01', estimate:1.52, yoyPct:8.2  },
  { symbol:'MSFT',  date:'2025-04-30', estimate:2.83, yoyPct:14.5 },
  { symbol:'GOOGL', date:'2025-04-28', estimate:2.01, yoyPct:11.3 },
  { symbol:'META',  date:'2025-04-23', estimate:5.25, yoyPct:21.7 },
  { symbol:'NVDA',  date:'2025-05-28', estimate:6.72, yoyPct:48.3 },
]
const MOCK_DIVIDENDS: Record<string,DivData> = {
  'AAPL': { annualDps:0.96, currentYield:0.50, frequency:'quarterly', nextExDate:'2025-05-09' },
  'MSFT': { annualDps:3.00, currentYield:0.79, frequency:'quarterly', nextExDate:'2025-05-15' },
  'JPM':  { annualDps:4.60, currentYield:2.17, frequency:'quarterly', nextExDate:'2025-04-04' },
  'AMZN': { annualDps:null, currentYield:null,  frequency:'none',      nextExDate:null         },
}
const MOCK_NEWS: NewsItem[] = [
  { id:'n1', title:'Fed signals rate-cut timeline amid cooling inflation data',      url:'#', source:'Reuters',   publishedAt:Date.now()-3600000,  sentiment:'positive' },
  { id:'n2', title:"NVIDIA beats Q4 earnings — data center revenue surges 145%",    url:'#', source:'Bloomberg', publishedAt:Date.now()-7200000,  sentiment:'positive' },
  { id:'n3', title:"Apple's AI push drives strong iPhone 16 demand across Asia",    url:'#', source:'FT',        publishedAt:Date.now()-10800000, sentiment:'positive' },
  { id:'n4', title:'Treasury yields rise as bond market prices in fewer 2025 cuts', url:'#', source:'WSJ',       publishedAt:Date.now()-14400000, sentiment:'negative' },
  { id:'n5', title:'Tesla Cybertruck recall expands to 46,000 units; shares slip',  url:'#', source:'CNBC',      publishedAt:Date.now()-18000000, sentiment:'negative' },
  { id:'n6', title:'Microsoft Azure growth re-accelerates, cloud margins improve',  url:'#', source:'Bloomberg', publishedAt:Date.now()-21600000, sentiment:'positive' },
  { id:'n7', title:'S&P 500 hits new all-time high as tech rally broadens',         url:'#', source:'Reuters',   publishedAt:Date.now()-25200000, sentiment:'positive' },
  { id:'n8', title:'JPMorgan raises dividend, announces $30B buyback program',      url:'#', source:'FT',        publishedAt:Date.now()-28800000, sentiment:'positive' },
]
const MOCK_SUPER_INVS: SuperInvestorHolding[] = [
  { investor:'Warren Buffett', fund:'Berkshire Hathaway', symbol:'AAPL', value:174_200_000_000, changeType:'reduced' },
  { investor:'Warren Buffett', fund:'Berkshire Hathaway', symbol:'BAC',  value: 33_900_000_000, changeType:'reduced' },
  { investor:'Warren Buffett', fund:'Berkshire Hathaway', symbol:'AXP',  value: 28_700_000_000, changeType:'added'   },
  { investor:'Bill Ackman',    fund:'Pershing Square',    symbol:'HLT',  value:  2_600_000_000, changeType:'added'   },
  { investor:'Bill Ackman',    fund:'Pershing Square',    symbol:'CMG',  value:  1_800_000_000, changeType:'new'     },
  { investor:'David Tepper',   fund:'Appaloosa Mgmt',     symbol:'NVDA', value:    890_000_000, changeType:'new'     },
  { investor:'David Tepper',   fund:'Appaloosa Mgmt',     symbol:'META', value:    760_000_000, changeType:'added'   },
  { investor:'David Tepper',   fund:'Appaloosa Mgmt',     symbol:'AMZN', value:    540_000_000, changeType:'added'   },
]
const MOCK_ECO_EVENTS: EcoEvent[] = [
  { label:'CPI (YoY)',         date:'2025-05-13', value:'3.2%', previous:'3.4%', unit:'%' },
  { label:'Fed Rate Decision', date:'2025-05-07', value:'5.25%',previous:'5.50%',unit:'%' },
  { label:'GDP Growth (QoQ)',  date:'2025-04-30', value:'2.8%', previous:'3.2%', unit:'%' },
  { label:'Jobs Report',       date:'2025-05-02', value:'275K', previous:'229K', unit:'K' },
  { label:'PPI (MoM)',         date:'2025-05-14', value:'0.2%', previous:'0.3%', unit:'%' },
  { label:'Retail Sales',      date:'2025-05-15', value:null,   previous:'0.6%', unit:'%' },
  { label:'PCE Deflator',      date:'2025-05-30', value:null,   previous:'2.4%', unit:'%' },
]
const MOCK_NEWS_DIGEST = "Markets opened higher today as cooling inflation data bolstered hopes for Fed rate cuts in H2. Tech led gains with NVIDIA surging on continued AI infrastructure demand. The S&P 500 is up 0.4%, with 9 of 11 sectors in the green. Treasury yields edged lower, supporting growth stocks. Watch: AAPL earnings on May 1 — consensus EPS $1.52, up 8% YoY."

// ── New widget mock data ────────────────────────────────────────────────────
const RADAR_PICK = { sym:'NVDA', name:'NVIDIA Corp', sector:'Technology', score:94, accel:92, value:71, quality:88, why:['AI chip demand re-accelerating','Data center revenue +145% YoY','Best-in-class 76% gross margin'] }
const RADAR_RECORD = { ret:73.4, spy:28.1, picks:8, wins:6, period:'2 Years' }
const RADAR_INSIDER_DATA = { sym:'FICO', name:'Fair Isaac', exec:'William Lansing', role:'CEO', action:'Purchase', shares:5000, value:4_200_000, date:'May 2, 2025' }
const INSIDER_FEED = [
  { sym:'FICO',  exec:'William Lansing', role:'CEO',     action:'Buy',  shares:5000, val:4_200_000, date:'May 2'  },
  { sym:'CRWD',  exec:'George Kurtz',    role:'CEO',     action:'Buy',  shares:2000, val:760_000,   date:'Apr 28' },
  { sym:'AXON',  exec:'Rick Smith',      role:'CEO',     action:'Buy',  shares:3500, val:1_120_000, date:'Apr 15' },
  { sym:'DUOL',  exec:'Luis von Ahn',    role:'Founder', action:'Sell', shares:8000, val:2_960_000, date:'Apr 10' },
  { sym:'TTD',   exec:'Jeff Green',      role:'CEO',     action:'Buy',  shares:4200, val:630_000,   date:'Apr 8'  },
]
const VALUATION_PILLARS = [
  { name:'Growth',       score:78 },
  { name:'Profitability',score:85 },
  { name:'Fin. Health',  score:82 },
  { name:'Momentum',     score:71 },
  { name:'Value',        score:65 },
]
const DCF_MOCK = { sym:'NVDA', price:875.39, fairValue:1050.00, marginOfSafety:16.6 }
const FEAR_GREED = { value:65, label:'Greed', prev:52 }
const GOALS_DATA = [
  { name:'Emergency Fund',     current:18000,  target:30000   },
  { name:'House Down Payment', current:42000,  target:80000   },
  { name:'Retirement 2045',    current:156000, target:1000000 },
]
const SCREENER_PICKS = [
  { sym:'GOOGL', name:'Alphabet',     sector:'Technology', pe:23.1, roic:32, score:88 },
  { sym:'JPM',   name:'JPMorgan',     sector:'Financials', pe:12.4, roic:18, score:82 },
  { sym:'UNH',   name:'UnitedHealth', sector:'Healthcare', pe:19.3, roic:28, score:79 },
  { sym:'MSCI',  name:'MSCI Inc',     sector:'Financials', pe:38.4, roic:55, score:76 },
  { sym:'IDXX',  name:'IDEXX Labs',   sector:'Healthcare', pe:41.2, roic:42, score:73 },
]

// ── Ripple hook ─────────────────────────────────────────────────────────────
function useRipple() {
  const trigger = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const el = e.currentTarget
    const rect = el.getBoundingClientRect()
    const size = Math.max(rect.width, rect.height) * 1.8
    const x = e.clientX - rect.left - size / 2
    const y = e.clientY - rect.top  - size / 2
    const wave = document.createElement('span')
    wave.className = 'ripple-wave'
    wave.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px`
    el.appendChild(wave)
    setTimeout(() => wave.remove(), 460)
  }, [])
  return trigger
}

// ── Main component ─────────────────────────────────────────────────────────
export default function DashboardPage() {
  const [quotes,       setQuotes]       = useState<Record<string,Quote>>(MOCK_QUOTES)
  const [profiles,     setProfiles]     = useState<Record<string,Profile>>({})
  const [histPrices,   setHistPrices]   = useState<Record<string,Record<string,number>>>(MOCK_HIST)
  const [loading,      setLoading]      = useState(false)
  const [cash,         setCash]         = useState(10000)
  const [editingCash,  setEditingCash]  = useState(false)
  const [cashInput,    setCashInput]    = useState('')
  const [alphaMode,    setAlphaMode]    = useState<'ytd'|'alltime'>('ytd')
  const [hoveredSlice, setHoveredSlice] = useState<{name:string;value:number;pct:number;color:string}|null>(null)
  const [analysis,     setAnalysis]     = useState('')
  const [analyzing,    setAnalyzing]    = useState(false)
  const [analysisOpen, setAnalysisOpen] = useState(true)
  // Widget system
  const ripple = useRipple()
  const [layout,      setLayout]      = useState<WidgetConfig[]>(DEFAULT_LAYOUT)
  const [isEditing,   setIsEditing]   = useState(false)
  const [draggingId,  setDraggingId]  = useState<string|null>(null)
  const [dragOverId,  setDragOverId]  = useState<string|null>(null)
  const dragSrc    = useRef<string|null>(null)
  const cashRef    = useRef<HTMLInputElement>(null)
  const analysisRef = useRef<HTMLDivElement>(null)
  const [sectors,       setSectors]       = useState<SectorData[]>(MOCK_SECTORS)
  const [marketMets,    setMarketMets]    = useState<MarketMetrics|null>(MOCK_MARKET_METS)
  const [earnings,      setEarnings]      = useState<EarningEvent[]>(MOCK_EARNINGS)
  const [dividends,     setDividends]     = useState<Record<string,DivData>>(MOCK_DIVIDENDS)
  const [newsItems,     setNewsItems]     = useState<NewsItem[]>(MOCK_NEWS)
  const [newsDigest,    setNewsDigest]    = useState(MOCK_NEWS_DIGEST)
  const [superInvs,     setSuperInvs]     = useState<SuperInvestorHolding[]>(MOCK_SUPER_INVS)
  const [ecoEvents,     setEcoEvents]     = useState<EcoEvent[]>(MOCK_ECO_EVENTS)
  const [spotlightSym,  setSpotlightSym]  = useState('NVDA')
  const [spotlightQ,    setSpotlightQ]    = useState<Quote|null>(MOCK_QUOTES['NVDA'])
  const [savingsRate,   setSavingsRate]   = useState(20)
  const [fireTarget,    setFireTarget]    = useState(1000000)
  const [monthlyIncome, setMonthlyIncome] = useState(5000)
  const [editingSR,     setEditingSR]     = useState(false)
  const [srInput,       setSrInput]       = useState('')
  // Widget library UI
  const [libTab,        setLibTab]        = useState<LibTab>('All')
  const [libDiff,       setLibDiff]       = useState<string>('All')
  // Custom named presets
  type SavedPreset = { name: string; layout: { id: WidgetId; size: WidgetSize }[] } | null
  const [customPresets, setCustomPresets] = useState<[SavedPreset,SavedPreset,SavedPreset]>([null,null,null])
  const [savingSlot,    setSavingSlot]    = useState<number|null>(null)
  const [slotNameInput, setSlotNameInput] = useState('')

  // ── Data loading ──────────────────────────────────────────────────────────
  useEffect(() => {
    const saved = localStorage.getItem('am_dashboard_cash')
    if (saved !== null) setCash(Number(saved))
  }, [])

  useEffect(() => {
    // clear any stale v1 data
    localStorage.removeItem('am_dashboard_layout')
    const raw = localStorage.getItem('am_dashboard_layout_v2')
    if (!raw) return
    try {
      const parsed = JSON.parse(raw) as WidgetConfig[]
      const valid = parsed
        .filter(c => WIDGET_META[c.id] && SIZE_CONFIG[c.size])
        .map((c, i) => ({
          ...c,
          key:  c.key ?? makeKey(c.id),
          size: WIDGET_META[c.id].sizes.includes(c.size) ? c.size : WIDGET_META[c.id].defaultSize,
        }))
      if (valid.length > 0) setLayout(valid)
    } catch { localStorage.removeItem('am_dashboard_layout_v2') }
  }, [])

  useEffect(() => {
    const syms    = DEMO_HOLDINGS.map(h => h.sym)
    const all     = [...new Set([...MARKET_STRIP.map(m => m.sym), 'SPY', ...syms])]
    fetch(`/api/quotes?symbols=${all.join(',')}`)
      .then(r => r.json())
      .then((data: Quote[]) => {
        if (!Array.isArray(data)) return
        const map: Record<string,Quote> = { ...MOCK_QUOTES }
        data.forEach(q => { if (q && q.symbol && q.price != null) map[q.symbol] = q })
        setQuotes(map)
      }).catch(() => {})
    fetch(`/api/profiles?symbols=${syms.join(',')}`)
      .then(r => r.json())
      .then((d: Record<string,Profile>) => {
        if (!d || typeof d !== 'object' || Array.isArray(d)) return
        setProfiles(prev => {
          const merged = { ...prev }
          Object.entries(d).forEach(([k,v]) => { if (v && typeof v === 'object') merged[k] = v as Profile })
          return merged
        })
      }).catch(() => {})
    Promise.all(['SPY',...syms].map(sym =>
      fetch(`/api/price-history?symbol=${sym}`).then(r => r.json())
        .then((d: {year:string;price:number}[]) => {
          const byYear: Record<string,number> = {}
          d.forEach(x => { byYear[x.year] = x.price })
          return { sym, byYear }
        }).catch(() => ({ sym, byYear:{} as Record<string,number> }))
    )).then(results => {
      const map: Record<string,Record<string,number>> = {}
      results.forEach(({sym,byYear}) => { map[sym] = byYear })
      setHistPrices(map)
    }).catch(() => {})
  }, [])

  useEffect(() => { if (editingCash) cashRef.current?.focus() }, [editingCash])

  // Sectors, market metrics
  useEffect(() => {
    fetch('/api/market/sectors').then(r=>r.json()).then((d:SectorData[])=>setSectors(d)).catch(()=>{})
    fetch('/api/market-metrics').then(r=>r.json()).then((d:MarketMetrics)=>setMarketMets(d)).catch(()=>{})
  }, [])

  // Earnings calendar for holdings
  useEffect(() => {
    const syms = DEMO_HOLDINGS.map(h=>h.sym).join(',')
    fetch(`/api/earnings?symbols=${syms}`)
      .then(r=>r.json())
      .then((d:{upcoming:EarningEvent[]})=>setEarnings(d.upcoming??[]))
      .catch(()=>{})
  }, [])

  // Dividend data — fetch for first 4 holdings to avoid rate limits
  useEffect(() => {
    Promise.all(DEMO_HOLDINGS.slice(0,4).map(h =>
      fetch(`/api/dividends?symbol=${h.sym}`)
        .then(r=>r.json())
        .then((d:DivData) => ({ sym:h.sym, data:d }))
        .catch(()=>null)
    )).then(results => {
      const map: Record<string,DivData> = {}
      results.forEach(r => { if(r) map[r.sym]=r.data })
      setDividends(map)
    })
  }, [])

  // Portfolio news — fetch for top 2 holdings
  useEffect(() => {
    fetch(`/api/news?symbol=SPY&name=market`)
      .then(r=>r.json())
      .then((d:NewsItem[])=>setNewsItems(d.slice(0,15)))
      .catch(()=>{})
  }, [])

  // Super investors
  useEffect(() => {
    fetch('/api/super-investors')
      .then(r=>r.json())
      .then((d: Record<string,unknown>) => {
        const holdings: SuperInvestorHolding[] = []
        if (Array.isArray(d)) {
          d.slice(0,3).forEach((inv: Record<string,unknown>) => {
            const name = String(inv.name ?? '')
            const fund = String(inv.fund ?? '')
            const tops = Array.isArray(inv.topHoldings) ? inv.topHoldings.slice(0,3) : []
            tops.forEach((h: Record<string,unknown>) => {
              holdings.push({
                investor: name, fund,
                symbol: String(h.symbol ?? h.ticker ?? ''),
                value: Number(h.value ?? h.marketValue ?? 0),
                changeType: (String(h.changeType ?? 'added')) as SuperInvestorHolding['changeType'],
              })
            })
          })
        }
        setSuperInvs(holdings.slice(0,9))
      })
      .catch(()=>{})
  }, [])

  // FIRE / savings + custom presets from localStorage
  useEffect(() => {
    const sr = localStorage.getItem('am_savings_rate')
    const ft = localStorage.getItem('am_fire_target')
    const mi = localStorage.getItem('am_monthly_income')
    if (sr) setSavingsRate(Number(sr))
    if (ft) setFireTarget(Number(ft))
    if (mi) setMonthlyIncome(Number(mi))
    try {
      const cp = localStorage.getItem('am_custom_presets')
      if (cp) setCustomPresets(JSON.parse(cp))
    } catch {}
  }, [])

  // Spotlight quote
  useEffect(() => {
    fetch(`/api/quotes?symbols=${spotlightSym}`)
      .then(r=>r.json())
      .then((d:Quote[]) => setSpotlightQ(d?.[0]??null))
      .catch(()=>{})
  }, [spotlightSym])

  // ── Portfolio computations ────────────────────────────────────────────────
  const rows = DEMO_HOLDINGS.map(h => {
    const q        = quotes[h.sym]
    const price    = q?.price  ?? h.avgCost
    const value    = price * h.shares
    const cost     = h.avgCost * h.shares
    const todayChg = (q?.change ?? 0) * h.shares
    return { ...h, price, value, cost, todayChg, dailyPct: q?.changePercentage ?? 0 }
  })
  const totalValue    = rows.reduce((s,r) => s + r.value, 0)
  const totalCost     = rows.reduce((s,r) => s + r.cost,  0)
  const totalGain     = totalValue - totalCost
  const totalGainPct  = totalCost > 0 ? (totalGain/totalCost)*100 : 0
  const todayGain     = rows.reduce((s,r) => s + r.todayChg, 0)
  const todayGainPct  = (totalValue-todayGain) > 0 ? todayGain/(totalValue-todayGain)*100 : 0
  const totalWithCash = totalValue + cash
  const portfolioBeta = totalValue > 0
    ? rows.reduce((s,r) => s + (profiles[r.sym]?.beta ?? FALLBACK_BETAS[r.sym] ?? 1)*r.value, 0) / totalValue
    : 1.0

  const prevYear     = String(new Date().getFullYear()-1)
  const spyNow       = quotes['SPY']?.price ?? null
  const portfolioYTD = totalValue > 0
    ? rows.reduce((s,r) => { const p = histPrices[r.sym]?.[prevYear]; return p ? s+((r.price-p)/p*100)*(r.value/totalValue) : s }, 0) : 0
  const spyYTDStart  = histPrices['SPY']?.[prevYear] ?? null
  const marketYTD    = spyNow && spyYTDStart ? (spyNow-spyYTDStart)/spyYTDStart*100 : null
  const ytdAlpha     = marketYTD != null ? portfolioYTD - portfolioBeta*marketYTD : null
  const spyATStart   = histPrices['SPY']?.['2022'] ?? null
  const marketAT     = spyNow && spyATStart ? (spyNow-spyATStart)/spyATStart*100 : null
  const allTimeAlpha = marketAT != null ? totalGainPct - portfolioBeta*marketAT : null
  const activeAlpha  = alphaMode === 'ytd' ? ytdAlpha : allTimeAlpha
  const alphaSub     = alphaMode === 'ytd' ? 'vs SPY YTD' : 'vs SPY (since 2022)'

  // Portfolio chart data — build yearly performance series vs SPY
  const chartYears = ['2020','2021','2022','2023','2024','2025']
  const portfolioChartData = chartYears.map(yr => {
    const portVal = totalValue > 0
      ? rows.reduce((s,r) => {
          const p = histPrices[r.sym]?.[yr]
          return p ? s + (((r.price - p) / p) * 100) * (r.value / totalValue) : s
        }, 0)
      : 0
    const spyStart = histPrices['SPY']?.[yr]
    const spyVal   = (spyStart && quotes['SPY']) ? ((quotes['SPY'].price - spyStart) / spyStart) * 100 : null
    return { year: yr, portfolio: parseFloat(portVal.toFixed(2)), spy: spyVal != null ? parseFloat(spyVal.toFixed(2)) : null }
  })

  // Portfolio health score
  const avgGrossMargin = totalValue > 0
    ? rows.reduce((s,r) => s + ((profiles[r.sym] as Record<string,number>|undefined)?.grossMargin ?? 0.35) * (r.value/totalValue), 0)
    : 0.35
  const avgROE2 = totalValue > 0
    ? rows.reduce((s,r) => s + ((profiles[r.sym] as Record<string,number>|undefined)?.roe ?? 0.15) * (r.value/totalValue), 0)
    : 0.15
  const portHealthScore = Math.round(
    Math.min(avgGrossMargin / 0.6 * 100, 100) * 0.35 +
    Math.min(Math.max(avgROE2, 0) / 0.25 * 100, 100) * 0.25 +
    Math.min(rows.length / 10 * 100, 100) * 0.20 +
    (portfolioBeta < 1.5 ? 80 : 40) * 0.20
  )
  const portGrade = portHealthScore >= 80 ? 'A' : portHealthScore >= 65 ? 'B' : portHealthScore >= 50 ? 'C' : 'D'
  const portGradeColor = portHealthScore >= 80 ? 'var(--green)' : portHealthScore >= 65 ? 'var(--gold)' : 'var(--red)'

  // Sector weights from holdings
  const SECTOR_MAP2: Record<string,string> = {
    AAPL:'Technology', MSFT:'Technology', GOOGL:'Technology', META:'Technology',
    NVDA:'Technology', TSLA:'Consumer Disc.', JPM:'Financials', AMZN:'Consumer Disc.',
  }
  const sectorWeights2 = rows.reduce((acc,r) => {
    const s = SECTOR_MAP2[r.sym] ?? 'Other'
    acc[s] = (acc[s] ?? 0) + (totalValue > 0 ? r.value / totalValue * 100 : 0)
    return acc
  }, {} as Record<string,number>)

  // Annual dividend income estimate
  const annualDivIncome = DEMO_HOLDINGS.reduce((s,h) => {
    const d = dividends[h.sym]
    return s + (d?.annualDps ?? 0) * h.shares
  }, 0)

  // Sharpe ratio approx: (portfolioYTD - riskFreeRate) / stdDev
  const riskFreeRate = 5.0 // ~current T-bill rate
  const portStdDev   = portfolioBeta * 15 // approx market std dev scaled by beta
  const sharpeRatio  = portStdDev > 0 ? ((portfolioYTD - riskFreeRate) / portStdDev) : 0

  // FIRE calc
  const annualExpenses  = monthlyIncome * 12
  const fireNumber      = fireTarget
  const currentNetWorth = totalWithCash
  const fireProgress    = Math.min((currentNetWorth / fireNumber) * 100, 100)
  const yearlyReturn    = 0.07
  const yearsToFire     = currentNetWorth >= fireNumber ? 0
    : Math.ceil(Math.log(fireNumber / currentNetWorth) / Math.log(1 + yearlyReturn))

  const donutData = [
    ...rows.map((r,i) => ({ name:r.sym, value:r.value, pct:totalWithCash>0?r.value/totalWithCash*100:0, color:SLICE_COLORS[i] })),
    { name:'Cash', value:cash, pct:totalWithCash>0?cash/totalWithCash*100:0, color:'#64748B' },
  ]
  const enriched  = rows.map(r => ({ ...r, allTimePct:((r.price-r.avgCost)/r.avgCost)*100, allTimeAmt:(r.price-r.avgCost)*r.shares }))
  const byDaily   = [...enriched].sort((a,b) => b.dailyPct   - a.dailyPct)
  const byAllTime = [...enriched].sort((a,b) => b.allTimePct - a.allTimePct)

  // ── Helpers ───────────────────────────────────────────────────────────────
  const fmt$  = (v:number) => v.toLocaleString('en-US', { maximumFractionDigits:0 })
  const sign  = (v:number) => v >= 0 ? '+' : ''
  const green = 'var(--green)', red = 'var(--red)'
  const col   = (v:number) => v >= 0 ? green : red

  function startEditCash() { setCashInput(cash.toLocaleString('en-US',{maximumFractionDigits:0})); setEditingCash(true) }
  function saveCash() {
    const v = parseFloat(cashInput.replace(/[^0-9.]/g,''))
    if (!isNaN(v) && v >= 0) { setCash(v); localStorage.setItem('am_dashboard_cash', String(v)) }
    setEditingCash(false)
  }

  // ── Layout handlers ───────────────────────────────────────────────────────
  function saveLayout(next: WidgetConfig[]) {
    setLayout(next)
    localStorage.setItem('am_dashboard_layout_v2', JSON.stringify(next))
  }
  function removeWidget(key: string)  { saveLayout(layout.filter(w => w.key !== key)) }
  function addWidget(id: WidgetId)    {
    if (layout.find(w => w.id === id)) return
    saveLayout([...layout, { id, size:WIDGET_META[id].defaultSize, key:makeKey(id) }])
  }
  function resizeWidget(key: string, size: WidgetSize) { saveLayout(layout.map(w => w.key===key ? {...w, size} : w)) }
  function applyPreset(pk: PresetKey) {
    saveLayout(PRESET_DEFS[pk].layout.map(w => ({ ...w, key:makeKey(w.id) })))
  }
  function addRowTemplate(pattern: WidgetSize[]) {
    const placed = new Set(layout.map(w => w.id))
    const pool = WIDGET_CATALOG.filter(w => !placed.has(w.id))
    const additions: WidgetConfig[] = []
    for (const size of pattern) {
      const pick = pool.find(w => w.sizes.includes(size) && w.defaultSize === size)
             ?? pool.find(w => w.sizes.includes(size))
      if (!pick) continue
      additions.push({ id: pick.id, size, key: makeKey(pick.id) })
      pool.splice(pool.indexOf(pick), 1)
    }
    if (additions.length) saveLayout([...layout, ...additions])
  }
  // Row completeness: compute col usage per visual row (sequential, ignoring dense reflow)
  function rowCompleteness(): { used: number; free: number }[] {
    const rows: { used: number; free: number }[] = []
    let cur = 0
    for (const w of layout) {
      const cols = SIZE_CONFIG[w.size]?.cols ?? 1
      if (cur + cols > 4) { rows.push({ used: cur, free: 4 - cur }); cur = cols }
      else cur += cols
    }
    if (cur > 0) rows.push({ used: cur, free: 4 - cur })
    return rows
  }
  function fillLastRow() {
    const rows = rowCompleteness()
    if (!rows.length) return
    const free = rows[rows.length - 1].free
    if (free === 0) return
    const fill = Array.from({ length: free }, () => ({
      id: 'portfolio-value' as WidgetId, size: 'sm' as WidgetSize, key: makeKey('portfolio-value'),
    }))
    saveLayout([...layout, ...fill])
  }

  function saveCustomPreset(slot: number, name: string) {
    const next = [...customPresets] as typeof customPresets
    next[slot] = { name, layout: layout.map(w => ({ id: w.id, size: w.size })) }
    setCustomPresets(next)
    localStorage.setItem('am_custom_presets', JSON.stringify(next))
    setSavingSlot(null); setSlotNameInput('')
  }
  function loadCustomPreset(slot: number) {
    const p = customPresets[slot]
    if (!p) return
    saveLayout(p.layout.map(w => ({ ...w, key: makeKey(w.id) })))
  }
  function deleteCustomPreset(slot: number) {
    const next = [...customPresets] as typeof customPresets
    next[slot] = null
    setCustomPresets(next)
    localStorage.setItem('am_custom_presets', JSON.stringify(next))
  }

  function handleDragStart(key: string) { dragSrc.current=key; setDraggingId(key) }
  function handleDragEnd()              { dragSrc.current=null; setDraggingId(null); setDragOverId(null) }
  function handleDragOver(e: React.DragEvent, key: string) { e.preventDefault(); if (dragSrc.current && dragSrc.current!==key) setDragOverId(key) }
  function handleDrop(targetKey: string) {
    const src = dragSrc.current
    if (!src || src===targetKey) { setDragOverId(null); return }
    const next = layout.filter(w => w.key!==src)
    next.splice(next.findIndex(w => w.key===targetKey), 0, layout.find(w => w.key===src)!)
    saveLayout(next)
    dragSrc.current=null; setDraggingId(null); setDragOverId(null)
  }

  // ── AI Analysis ───────────────────────────────────────────────────────────
  async function generateAnalysis() {
    setAnalyzing(true); setAnalysis('')
    setTimeout(() => analysisRef.current?.scrollIntoView({ behavior:'smooth', block:'start' }), 100)
    try {
      const res = await fetch('/api/portfolio-analysis', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({
          holdings: rows.map(r => ({ sym:r.sym, name:r.name, shares:r.shares, avgCost:r.avgCost, price:r.price, value:r.value, pct:totalValue>0?r.value/totalValue*100:0, gainPct:((r.price-r.avgCost)/r.avgCost)*100 })),
          metrics: { totalValue, cash, totalGainPct, beta:portfolioBeta, spyPct:quotes['^GSPC']?.changePercentage??0 },
        }),
      })
      if (!res.body) throw new Error()
      const reader=res.body.getReader(), decoder=new TextDecoder()
      let buf='', txt=''
      while (true) {
        const {done,value} = await reader.read()
        if (done) break
        buf += decoder.decode(value,{stream:true})
        const lines = buf.split('\n'); buf=lines.pop()??''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const p=line.slice(6); if (p==='[DONE]') break
          try { const d=JSON.parse(p); if (d.text){txt+=d.text;setAnalysis(txt)} } catch{/**/}
        }
      }
    } catch { setAnalysis('Unable to generate analysis at this time. Please try again.') }
    setAnalyzing(false)
  }

  function renderAnalysis(text: string) {
    return text.split('\n').map((line,i) => {
      if (!line.trim()||line.trim()==='---') return <div key={i} className="h-3"/>
      const b = (s:string) => s.replace(/\*\*(.+?)\*\*/g,'<strong style="color:var(--text)">$1</strong>')
      if (/^#{1,3}\s/.test(line)) return <div key={i} className="font-semibold text-[14px] mt-5 mb-1.5 pb-1" style={{color:'var(--gold)',borderBottom:'1px solid var(--border-dim)'}} dangerouslySetInnerHTML={{__html:b(line.replace(/^#{1,3}\s+/,''))}}/>
      if (/^\*\*[^*]+\*\*$/.test(line.trim())) return <div key={i} className="font-semibold text-[14px] mt-5 mb-1.5 pb-1" style={{color:'var(--gold)',borderBottom:'1px solid var(--border-dim)'}} dangerouslySetInnerHTML={{__html:b(line.trim().slice(2,-2))}}/>
      if (/^[-•]\s/.test(line)) return <div key={i} className="flex gap-2 text-[13px] leading-relaxed pl-1 mb-0.5" style={{color:'var(--text-dim)'}}><span className="flex-shrink-0 mt-1.5 w-1 h-1 rounded-full" style={{background:'var(--text-faint)'}}/><span dangerouslySetInnerHTML={{__html:b(line.replace(/^[-•]\s+/,''))}}/></div>
      return <p key={i} className="text-[13px] leading-relaxed" style={{color:'var(--text-dim)'}} dangerouslySetInnerHTML={{__html:b(line)}}/>
    })
  }

  // ── Widget renderer ───────────────────────────────────────────────────────
  function renderWidget({ id, size }: WidgetConfig): React.ReactNode {
    // ── Stat cards ─────────────────────────────────────────────────────────
    if (id === 'portfolio-value') {
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5">
            <div className="text-[10px] uppercase tracking-wide mb-2 label-xs">Portfolio Value</div>
            <div className="font-mono text-2xl font-semibold mb-0.5 glow-gold">
              $<CountUp value={totalValue} duration={1100}/>
            </div>
            <div className="text-[11px]" style={{color:'var(--text-faint)'}}>+ ${fmt$(cash)} cash · {rows.length} positions</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}} />
          <div className="flex-1 pl-5">
            <div className="text-[10px] uppercase tracking-wide mb-2 label-xs">Today's Change</div>
            <div className="font-mono text-2xl font-semibold mb-0.5" style={{color:col(todayGain),textShadow:todayGain>=0?'var(--glow-green)':'var(--glow-red)'}}>
              {sign(todayGain)}$<CountUp value={Math.abs(todayGain)} duration={1100}/>
            </div>
            <div className="font-mono text-[11px]" style={{color:col(todayGainPct)}}>{sign(todayGainPct)}{todayGainPct.toFixed(2)}%</div>
          </div>
        </div>
      )
      return <div className="card p-5 h-full flex flex-col"><div className="label-xs mb-2">Portfolio Value</div><div className="font-mono text-xl font-semibold mb-0.5 glow-gold">$<CountUp value={totalValue} duration={1100}/></div><div className="text-[11px]" style={{color:'var(--text-faint)'}}>+ ${fmt$(cash)} cash</div><div className="mt-auto"><Sparkline positive={true}/></div></div>
    }

    if (id === 'todays-gain') {
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5">
            <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Today's Gain</div>
            <div className="font-mono text-2xl font-semibold mb-0.5" style={{color:col(todayGain)}}>{sign(todayGain)}${fmt$(Math.abs(todayGain))}</div>
            <div className="font-mono text-[11px]" style={{color:col(todayGainPct)}}>{sign(todayGainPct)}{todayGainPct.toFixed(2)}%</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5">
            <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Top Mover Today</div>
            {byDaily[0] && <>
              <div className="flex items-center gap-2 mb-1"><StockLogo symbol={byDaily[0].sym} size={20} rounded="rounded-md"/><span className="font-mono text-[13px] font-bold" style={{color:'var(--gold)'}}>{byDaily[0].sym}</span></div>
              <div className="font-mono text-[11px]" style={{color:col(byDaily[0].dailyPct)}}>{sign(byDaily[0].dailyPct)}{byDaily[0].dailyPct.toFixed(2)}%</div>
            </>}
          </div>
        </div>
      )
      return <div className="card p-5 h-full flex flex-col"><div className="text-[10px] uppercase mb-2" style={{color:'var(--text-faint)',letterSpacing:'0.12em'}}>{"Today's Gain"}</div><div className="font-mono text-xl font-semibold mb-0.5" style={{color:col(todayGain)}}>{sign(todayGain)}${fmt$(Math.abs(todayGain))}</div><div className="font-mono text-[11px]" style={{color:col(todayGainPct)}}>{sign(todayGainPct)}{todayGainPct.toFixed(2)}%</div><div className="mt-auto"><Sparkline positive={todayGain>=0}/></div></div>
    }

    if (id === 'total-return')
      return <div className="card p-5 h-full flex flex-col"><div className="label-xs mb-2">Total Return</div><div className="font-mono text-xl font-semibold mb-0.5" style={{color:col(totalGain),textShadow:totalGain>=0?'var(--glow-green)':'var(--glow-red)'}}>{sign(totalGain)}$<CountUp value={Math.abs(totalGain)} duration={1100}/></div><div className="text-[11px]" style={{color:'var(--text-faint)'}}>all time</div><div className="mt-auto"><Sparkline positive={totalGain>=0}/></div></div>

    if (id === 'total-return-pct')
      return <div className="card p-5 h-full flex flex-col"><div className="label-xs mb-2">Total Return %</div><div className="font-mono text-xl font-semibold mb-0.5" style={{color:col(totalGainPct),textShadow:totalGainPct>=0?'var(--glow-green)':'var(--glow-red)'}}>{sign(totalGainPct)}<CountUp value={Math.abs(totalGainPct)} decimals={2} suffix="%"/></div><div className="text-[11px]" style={{color:'var(--text-faint)'}}>vs cost basis</div><div className="mt-auto"><Sparkline positive={totalGainPct>=0}/></div></div>

    if (id === 'beta')
      return <div className="card p-5 h-full"><div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Beta</div><div className="font-mono text-xl font-semibold mb-0.5" style={{color:'var(--gold)'}}>{portfolioBeta.toFixed(2)}</div><div className="text-[11px]" style={{color:'var(--text-faint)'}}>{portfolioBeta>1.3?'Aggressive':portfolioBeta<0.8?'Defensive':'Moderate'}</div></div>

    if (id === 'alpha') {
      const toggle = (
        <div className="flex rounded overflow-hidden" style={{border:'1px solid var(--border-dim)'}}>
          {(['ytd','alltime'] as const).map(m => (
            <button key={m} onClick={()=>setAlphaMode(m)} className="px-2 py-0.5 text-[9px] uppercase tracking-wide font-semibold transition-colors"
              style={{background:alphaMode===m?'var(--gold)':'transparent',color:alphaMode===m?'#000':'var(--text-faint)'}}>
              {m==='ytd'?'YTD':'All'}
            </button>
          ))}
        </div>
      )
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5">
            <div className="flex items-center justify-between mb-2"><div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Alpha</div>{toggle}</div>
            <div className="font-mono text-2xl font-semibold mb-0.5" style={{color:activeAlpha!=null?col(activeAlpha):'var(--text-faint)'}}>
              {activeAlpha!=null?`${sign(activeAlpha)}${activeAlpha.toFixed(2)}%`:'—'}
            </div>
            <div className="text-[11px]" style={{color:'var(--text-faint)'}}>{alphaSub}</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5">
            <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Portfolio YTD</div>
            <div className="font-mono text-2xl font-semibold mb-0.5" style={{color:col(portfolioYTD)}}>{sign(portfolioYTD)}{portfolioYTD.toFixed(2)}%</div>
            <div className="text-[11px]" style={{color:'var(--text-faint)'}}>SPY: {marketYTD!=null?`${sign(marketYTD)}${marketYTD.toFixed(2)}%`:'—'}</div>
          </div>
        </div>
      )
      return (
        <div className="card p-5 h-full">
          <div className="flex items-center justify-between mb-2"><div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Alpha</div>{toggle}</div>
          <div className="font-mono text-xl font-semibold mb-0.5" style={{color:activeAlpha!=null?col(activeAlpha):'var(--text-faint)'}}>
            {activeAlpha!=null?`${sign(activeAlpha)}${activeAlpha.toFixed(2)}%`:'—'}
          </div>
          <div className="text-[11px]" style={{color:'var(--text-faint)'}}>{alphaSub}</div>
        </div>
      )
    }

    if (id === 'positions')
      return <div className="card p-5 h-full"><div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Positions</div><div className="font-mono text-xl font-semibold mb-0.5">{DEMO_HOLDINGS.length}</div><div className="text-[11px]" style={{color:'var(--text-faint)'}}>open holdings</div></div>

    if (id === 'cash') {
      const cashWidget = (extra?: React.ReactNode) => (
        <div className="card p-5 h-full">
          <div className="flex items-center justify-between mb-2">
            <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Cash</div>
            {!editingCash
              ? <button onClick={startEditCash} className="flex items-center justify-center w-5 h-5" style={{color:'var(--text-faint)'}}><PencilIcon/></button>
              : <button onClick={saveCash}      className="flex items-center justify-center w-5 h-5" style={{color:green}}><CheckIcon/></button>}
          </div>
          {editingCash
            ? <input ref={cashRef} value={cashInput} onChange={e=>setCashInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')saveCash();if(e.key==='Escape')setEditingCash(false)}} onBlur={saveCash} className="w-full font-mono text-xl font-semibold bg-transparent outline-none border-b" style={{borderColor:'var(--gold)',color:'var(--text)',paddingBottom:2}} placeholder="0"/>
            : <div className="font-mono text-xl font-semibold mb-0.5">${fmt$(cash)}</div>}
          <div className="text-[11px] mt-0.5" style={{color:'var(--text-faint)'}}>{totalWithCash>0?((cash/totalWithCash)*100).toFixed(1):'0.0'}% of total</div>
          {extra}
        </div>
      )
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5">
            <div className="flex items-center justify-between mb-2">
              <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Cash</div>
              {!editingCash?<button onClick={startEditCash} className="flex items-center justify-center w-5 h-5" style={{color:'var(--text-faint)'}}><PencilIcon/></button>:<button onClick={saveCash} className="flex items-center justify-center w-5 h-5" style={{color:green}}><CheckIcon/></button>}
            </div>
            {editingCash
              ? <input ref={cashRef} value={cashInput} onChange={e=>setCashInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')saveCash();if(e.key==='Escape')setEditingCash(false)}} onBlur={saveCash} className="w-full font-mono text-2xl font-semibold bg-transparent outline-none border-b" style={{borderColor:'var(--gold)',color:'var(--text)',paddingBottom:2}} placeholder="0"/>
              : <div className="font-mono text-2xl font-semibold mb-0.5">${fmt$(cash)}</div>}
            <div className="text-[11px] mt-0.5" style={{color:'var(--text-faint)'}}>{totalWithCash>0?((cash/totalWithCash)*100).toFixed(1):'0.0'}% of total</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5">
            <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Invested</div>
            <div className="font-mono text-2xl font-semibold mb-0.5">${fmt$(totalValue)}</div>
            <div className="text-[11px]" style={{color:'var(--text-faint)'}}>{totalWithCash>0?((totalValue/totalWithCash)*100).toFixed(1):'0.0'}% of total</div>
          </div>
        </div>
      )
      return cashWidget()
    }

    // ── Market Pulse ────────────────────────────────────────────────────────
    if (id === 'market-pulse') {
      const isLg = size === 'lg'
      const rowCount = isLg ? WATCHLIST.length : 5
      return (
        <div className="h-full flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-[15px]">Market Pulse</h2>
            <Link href="/watchlist" className="text-[12px]" style={{color:'var(--gold)'}}>View all →</Link>
          </div>
          <div className="card overflow-hidden flex-1 flex flex-col">
            <div className="grid grid-cols-4 px-4 py-2.5 text-[9px] font-semibold uppercase tracking-wide flex-shrink-0"
              style={{borderBottom:'1px solid var(--border-dim)',color:'var(--text-faint)'}}>
              <span>Symbol</span><span className="text-right">Price</span>
              <span className="text-right">Change</span><span className="text-right">% Change</span>
            </div>
            <div className="overflow-y-auto flex-1">
              {loading
                ? Array.from({length:rowCount}).map((_,i)=>(
                  <div key={i} className="grid grid-cols-4 px-4 py-3 animate-pulse" style={{borderBottom:'1px solid var(--border-dim)'}}>
                    <div className="flex items-center gap-2.5"><div className="w-7 h-7 rounded-lg" style={{background:'var(--surface2)'}}/><div className="w-10 h-3 rounded" style={{background:'var(--surface2)'}}/></div>
                    <div className="flex justify-end"><div className="w-16 h-3 rounded" style={{background:'var(--surface2)'}}/></div>
                    <div className="flex justify-end"><div className="w-12 h-3 rounded" style={{background:'var(--surface2)'}}/></div>
                    <div className="flex justify-end"><div className="w-10 h-3 rounded" style={{background:'var(--surface2)'}}/></div>
                  </div>
                ))
                : WATCHLIST.slice(0,rowCount).map((sym,i)=>{
                  const q=quotes[sym]; const up=(q?.changePercentage??0)>=0
                  return (
                    <Link key={sym} href={`/stock/${sym}`}
                      className="grid grid-cols-4 px-4 items-center hover:bg-white/[0.03] transition-colors"
                      style={{borderBottom:i<rowCount-1?'1px solid var(--border-dim)':'none',paddingTop:isLg?12:8,paddingBottom:isLg?12:8}}>
                      <div className="flex items-center gap-2.5">
                        <StockLogo symbol={sym} size={isLg?28:22} rounded="rounded-lg"/>
                        <span className="font-mono text-[12px] font-semibold" style={{color:'#FFFFFF'}}>{sym}</span>
                      </div>
                      <div className="text-right font-mono text-[12px]" style={{color:'#E5E7EB',fontVariantNumeric:'tabular-nums'}}>{q?`$${q.price.toFixed(2)}`:'—'}</div>
                      <div className="text-right font-mono text-[11px]" style={{color:q?col(q.change):'var(--text-faint)',fontVariantNumeric:'tabular-nums'}}>
                        {q?`${sign(q.change)}${q.change.toFixed(2)}`:'—'}
                      </div>
                      <div className="text-right font-mono text-[11px]" style={{color:q?col(q.changePercentage):'var(--text-faint)',fontVariantNumeric:'tabular-nums'}}>
                        {q?`${up?'+':''}${q.changePercentage.toFixed(2)}%`:'—'}
                      </div>
                    </Link>
                  )
                })}
            </div>
          </div>
        </div>
      )
    }

    // ── Portfolio Allocation ────────────────────────────────────────────────
    if (id === 'allocation') {
      // sm: mini donut, centered
      if (size === 'sm') return (
        <div className="card p-4 h-full flex flex-col items-center justify-center gap-2">
          <div className="label-xs text-center">Allocation</div>
          <div className="relative donut-wrap">
            <ResponsiveContainer width={100} height={100}>
              <PieChart>
                <Pie data={donutData} cx="50%" cy="50%" innerRadius={30} outerRadius={46}
                  paddingAngle={2} dataKey="value" strokeWidth={1} stroke="rgba(255,255,255,0.06)"
                  onMouseEnter={(_,i)=>setHoveredSlice(donutData[i])} onMouseLeave={()=>setHoveredSlice(null)}>
                  {donutData.map((d,i)=><Cell key={i} fill={d.color} opacity={hoveredSlice&&hoveredSlice.name!==d.name?0.4:1} style={{cursor:'pointer',transition:'opacity 0.15s'}}/>)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center"><div className="font-mono text-[9px] font-bold" style={{color:'var(--gold)'}}>{rows.length}</div><div className="text-[7px] uppercase" style={{color:'var(--text-faint)'}}>pos</div></div>
            </div>
          </div>
          <div className="font-mono text-[11px] font-semibold">${fmt$(totalWithCash)}</div>
          {hoveredSlice && <div className="text-[9px] text-center" style={{color:hoveredSlice.color}}>{hoveredSlice.name} {hoveredSlice.pct.toFixed(1)}%</div>}
        </div>
      )
      // md-v or lg: full donut + legend
      return (
        <div className="h-full flex flex-col">
          <h2 className="font-semibold text-[15px] mb-4">Portfolio Allocation</h2>
          <div className="card p-4 flex-1 flex flex-col">
            <div className="flex items-start justify-end" style={{minHeight:28}}>
              {hoveredSlice&&<div className="text-right"><div className="font-mono text-[11px] font-semibold" style={{color:hoveredSlice.color}}>{hoveredSlice.name} — ${hoveredSlice.value.toLocaleString('en-US',{maximumFractionDigits:0})}</div><div className="text-[10px]" style={{color:'var(--text-faint)'}}>{hoveredSlice.pct.toFixed(1)}%</div></div>}
            </div>
            <div className="relative flex-1 flex items-center justify-center donut-wrap">
              <ResponsiveContainer width="100%" height={size==='lg'?200:170}>
                <PieChart>
                  <Pie data={donutData} cx="50%" cy="50%" innerRadius={size==='lg'?60:48} outerRadius={size==='lg'?88:72}
                    paddingAngle={2} dataKey="value" strokeWidth={1} stroke="rgba(255,255,255,0.07)"
                    onMouseEnter={(_,i)=>setHoveredSlice(donutData[i])} onMouseLeave={()=>setHoveredSlice(null)}>
                    {donutData.map((d,i)=><Cell key={i} fill={d.color} opacity={hoveredSlice&&hoveredSlice.name!==d.name?0.4:1} style={{cursor:'pointer',transition:'opacity 0.15s'}}/>)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="text-center"><div className="font-mono text-[12px] font-semibold">${fmt$(totalWithCash)}</div><div className="text-[9px] uppercase tracking-wide mt-0.5" style={{color:'var(--text-faint)'}}>Total</div></div>
              </div>
            </div>
            <div className={`grid ${size==='lg'?'grid-cols-3':'grid-cols-2'} gap-x-3 gap-y-1.5 mt-2`}>
              {donutData.map(d=>(
                <div key={d.name} className="flex items-center gap-1.5 min-w-0">
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{background:d.color}}/>
                  <span className="font-mono text-[10px] truncate" style={{color:'var(--text-dim)'}}>{d.name}</span>
                  <span className="font-mono text-[10px] ml-auto flex-shrink-0" style={{color:'var(--text-faint)'}}>{d.pct.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )
    }

    // ── Research Tools ──────────────────────────────────────────────────────
    if (id === 'research-tools') {
      const links = size === 'sm' ? QUICK_LINKS.slice(0,3) : QUICK_LINKS
      return (
        <div className="h-full flex flex-col">
          <h2 className="font-semibold text-[15px] mb-4">Research Tools</h2>
          <div className="flex flex-col gap-2 flex-1">
            {links.map(l=>(
              <Link key={l.href} href={l.href} className="card p-3.5 flex items-center gap-3 transition-all group flex-1" style={{borderLeft:'3px solid #C9A84C'}}>
                <span className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{background:'var(--surface2)',color:'var(--text-faint)'}}>{l.icon}</span>
                <span className="text-[12px] font-medium flex-1">{l.label}</span>
                <span className="text-[11px] font-semibold" style={{color:'#C9A84C'}}>→</span>
              </Link>
            ))}
          </div>
        </div>
      )
    }

    // ── Movers: daily-winners, daily-losers, alltime-winners, alltime-losers ─
    const moverConfigs: Record<string, { label:string; data:typeof byDaily; top:boolean; color:string; badge:string }> = {
      'daily-winners':   { label:'Daily Winners',   data:byDaily,   top:true,  color:green, badge:'▲ Today'    },
      'daily-losers':    { label:'Daily Losers',    data:byDaily,   top:false, color:red,   badge:'▼ Today'    },
      'alltime-winners': { label:'All-Time Winners',data:byAllTime, top:true,  color:green, badge:'▲ All Time' },
      'alltime-losers':  { label:'All-Time Losers', data:byAllTime, top:false, color:red,   badge:'▼ All Time' },
    }
    if (id in moverConfigs) {
      const { label, data, top, color, badge } = moverConfigs[id]
      const isDaily = id.startsWith('daily')
      const sliced  = top ? data.slice(0,size==='lg'?5:size==='md-v'?3:1) : data.slice(-(size==='lg'?5:size==='md-v'?3:1)).reverse()
      const getVal  = (r: typeof data[0]) => isDaily ? r.dailyPct : r.allTimePct
      const getAmt  = (r: typeof data[0]) => isDaily ? undefined  : r.allTimeAmt

      // sm: single hero card
      if (size === 'sm') {
        const hero = sliced[0]
        if (!hero) return <div className="card p-5 h-full"/>
        return (
          <div className="card p-4 h-full flex flex-col justify-between" style={{borderLeft:`3px solid ${color}`}}>
            <div className="text-[10px] uppercase tracking-wide font-semibold mb-3" style={{color}}>{badge} — {label.split(' ')[0]} {top?'Winner':'Loser'}</div>
            <div className="flex items-center gap-2.5">
              <StockLogo symbol={hero.sym} size={32} rounded="rounded-xl"/>
              <div className="flex-1 min-w-0">
                <div className="font-mono text-[12px] font-bold" style={{color:'var(--gold)'}}>{hero.sym}</div>
                <div className="text-[10px] truncate" style={{color:'var(--text-faint)'}}>{hero.name}</div>
              </div>
              <div className="text-right">
                <div className="font-mono text-[16px] font-bold" style={{color}}>{sign(getVal(hero))}{Math.abs(getVal(hero)).toFixed(2)}%</div>
                <div className="font-mono text-[10px]" style={{color:'var(--text-faint)'}}>${hero.price.toFixed(2)}</div>
              </div>
            </div>
          </div>
        )
      }
      // md-v or lg: list
      const count = sliced.length
      return (
        <div>
          <h2 className="font-semibold text-[15px] mb-4">{label}</h2>
          <div className="card overflow-hidden">
            <div className="px-4 py-2 text-[9px] uppercase tracking-wide font-semibold"
              style={{background:`${color.replace('var(--green)','rgba(34,200,122').replace('var(--red)','rgba(232,57,77')},0.06)`,borderBottom:'1px solid var(--border-dim)',color}}>
              {badge} — Top {count}
            </div>
            {sliced.map((r,i) => (
              size === 'lg'
                ? <Link key={r.sym} href={`/stock/${r.sym}`} className="flex items-center gap-3 px-4 py-3 hover:bg-white/[0.03] transition-colors" style={{borderBottom:i<count-1?'1px solid var(--border-dim)':'none'}}>
                    <StockLogo symbol={r.sym} size={28} rounded="rounded-lg"/>
                    <div className="flex-1 min-w-0"><div className="font-mono text-[12px] font-semibold" style={{color:'var(--gold)'}}>{r.sym}</div><div className="text-[10px] truncate" style={{color:'var(--text-faint)'}}>{r.name}</div></div>
                    <div className="text-right"><div className="font-mono text-[12px] font-semibold" style={{color}}>{sign(getVal(r))}{Math.abs(getVal(r)).toFixed(2)}%</div>{getAmt&&<div className="font-mono text-[10px]" style={{color:'var(--text-faint)'}}>{sign(getAmt(r)??0)}${fmt$(Math.abs(getAmt(r)??0))}</div>}</div>
                  </Link>
                : <MoverRowCompact key={r.sym} sym={r.sym} stat={`${sign(getVal(r))}${Math.abs(getVal(r)).toFixed(2)}%`} statColor={color}/>
            ))}
          </div>
        </div>
      )
    }

    // ── AI Analysis ─────────────────────────────────────────────────────────
    if (id === 'ai-analysis') {
      const header = (
        <div className="flex items-center justify-between px-6 py-4 flex-shrink-0"
          style={{borderBottom:'1px solid var(--border-dim)',background:'linear-gradient(90deg,rgba(217,178,106,0.07) 0%,transparent 60%)'}}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{background:'var(--ai)'}}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 1v3M8 12v3M1 8h3M12 8h3M3.05 3.05l2.12 2.12M10.83 10.83l2.12 2.12M10.83 5.17l2.12-2.12M3.05 12.95l2.12-2.12"/></svg>
            </div>
            <div>
              <div className="font-semibold text-[14px]">AI Portfolio Analysis</div>
              <div className="text-[10px]" style={{color:'var(--text-faint)'}}>Powered by Claude — not financial advice</div>
            </div>
          </div>
          <button onClick={generateAnalysis} disabled={analyzing} className="flex items-center gap-2 px-5 py-2 rounded-lg text-[13px] font-semibold transition-all"
            style={{background:analyzing?'var(--surface2)':'var(--gold)',color:analyzing?'var(--text-faint)':'#000',border:analyzing?'1px solid var(--border-dim)':'none',cursor:analyzing?'not-allowed':'pointer'}}>
            {analyzing?<><span className="flex gap-1">{[0,1,2].map(j=><span key={j} className="w-1.5 h-1.5 rounded-full animate-bounce inline-block" style={{background:'var(--text-faint)',animationDelay:`${j*0.15}s`}}/>)}</span>Analyzing…</>:analysis?'Regenerate →':'Generate Analysis →'}
          </button>
        </div>
      )
      // xl: compact banner (no content area)
      if (size === 'xl') return (
        <div ref={analysisRef} className="card overflow-hidden">{header}
          {!analysis&&!analyzing&&<div className="px-6 py-4 text-center"><div className="text-[12px]" style={{color:'var(--text-faint)'}}>Get a professional breakdown — risk, weighting, growth potential, sector exposure, and more.</div></div>}
          {(analysis||analyzing)&&(
            <div className="px-6 py-4 max-h-[180px] overflow-y-auto">
              {analyzing&&!analysis&&<div className="flex items-center gap-2 text-[13px]" style={{color:'var(--text-faint)'}}><span className="flex gap-1">{[0,1,2].map(j=><span key={j} className="w-1.5 h-1.5 rounded-full animate-bounce inline-block" style={{background:'var(--gold)',animationDelay:`${j*0.15}s`}}/>)}</span>Analyzing…</div>}
              <div className="space-y-0.5">{renderAnalysis(analysis)}{analyzing&&analysis&&<span className="inline-block w-0.5 h-4 ml-0.5 animate-pulse align-middle" style={{background:'var(--gold)'}}/>}</div>
            </div>
          )}
        </div>
      )
      // xl-lg: full content
      return (
        <div ref={analysisRef} className="card overflow-hidden flex flex-col">{header}
          {analysisOpen&&(
            <>
              {!analysis&&!analyzing&&<div className="px-6 py-12 text-center"><div className="text-[13px] mb-2" style={{color:'var(--text-faint)'}}>Get a detailed professional breakdown of your portfolio — weighting, risk, growth potential, sector exposure, and more.</div><div className="text-[11px]" style={{color:'var(--text-faint)',opacity:0.6}}>Analysis is generated fresh each time using live portfolio data.</div></div>}
              {(analysis||analyzing)&&(
                <div className="px-6 py-6 flex-1 overflow-y-auto">
                  {analyzing&&!analysis&&<div className="flex items-center gap-2 text-[13px]" style={{color:'var(--text-faint)'}}><span className="flex gap-1">{[0,1,2].map(j=><span key={j} className="w-1.5 h-1.5 rounded-full animate-bounce inline-block" style={{background:'var(--gold)',animationDelay:`${j*0.15}s`}}/>)}</span>Claude is analyzing your portfolio…</div>}
                  <div className="space-y-0.5">{renderAnalysis(analysis)}{analyzing&&analysis&&<span className="inline-block w-0.5 h-4 ml-0.5 animate-pulse align-middle" style={{background:'var(--gold)'}}/>}</div>
                </div>
              )}
            </>
          )}
          <button onClick={()=>setAnalysisOpen(o=>!o)} className="w-full flex items-center justify-center py-2 transition-colors hover:bg-white/[0.03] flex-shrink-0" style={{borderTop:'1px solid var(--border-dim)',color:'var(--text-faint)'}}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{transform:analysisOpen?'rotate(180deg)':'rotate(0deg)',transition:'transform 0.2s'}}><path d="M4 6l4 4 4-4"/></svg>
          </button>
        </div>
      )
    }
    // ── Portfolio Chart ─────────────────────────────────────────────────────
    if (id === 'portfolio-chart') {
      return (
        <div className="h-full flex flex-col p-5">
          <div className="flex items-center justify-between mb-3 flex-shrink-0">
            <div>
              <div className="text-[10px] uppercase tracking-wide mb-0.5" style={{color:'var(--text-faint)'}}>Portfolio vs SPY</div>
              <div className="font-mono text-[13px] font-semibold" style={{color:col(portfolioYTD)}}>{sign(portfolioYTD)}{portfolioYTD.toFixed(2)}%</div>
            </div>
            <div className="flex items-center gap-3 text-[10px]">
              <span className="flex items-center gap-1"><span className="w-3 h-0.5 rounded inline-block" style={{background:'var(--gold)'}}/> Portfolio</span>
              <span className="flex items-center gap-1" style={{color:'var(--text-faint)'}}><span className="w-3 h-0.5 rounded inline-block" style={{background:'var(--text-faint)'}}/> SPY</span>
            </div>
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={portfolioChartData} margin={{top:4,right:8,left:-28,bottom:0}}>
                <XAxis dataKey="year" tick={{fontSize:9,fill:'var(--text-faint)'}} axisLine={false} tickLine={false}/>
                <YAxis tick={{fontSize:9,fill:'var(--text-faint)'}} axisLine={false} tickLine={false} tickFormatter={v=>`${v}%`}/>
                <Tooltip
                  contentStyle={{background:'var(--surface)',border:'1px solid var(--border-dim)',borderRadius:8,fontSize:11}}
                  formatter={(v:number,n:string)=>[`${v?.toFixed(2)}%`, n==='portfolio'?'Portfolio':'SPY']}
                  labelStyle={{color:'var(--gold)',fontWeight:600,marginBottom:4}}/>
                <ReferenceLine y={0} stroke="var(--border-dim)" strokeDasharray="3 3"/>
                <Line type="monotone" dataKey="portfolio" stroke="var(--gold)" strokeWidth={2} dot={{fill:'var(--gold)',r:3}} activeDot={{r:5}}/>
                <Line type="monotone" dataKey="spy" stroke="var(--text-faint)" strokeWidth={1.5} strokeDasharray="4 2" dot={false}/>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )
    }

    // ── Portfolio Health ────────────────────────────────────────────────────
    if (id === 'portfolio-health') {
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5 flex flex-col items-center justify-center">
            <div className="text-[10px] uppercase tracking-wide mb-2 text-center" style={{color:'var(--text-faint)'}}>Health Grade</div>
            <div className="font-mono text-5xl font-bold" style={{color:portGradeColor}}>{portGrade}</div>
            <div className="font-mono text-[11px] mt-1" style={{color:'var(--text-faint)'}}>{portHealthScore}/100</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5 flex flex-col gap-2">
            {[['Gross Margin',(avgGrossMargin*100).toFixed(1)+'%'],['ROE',(avgROE2*100).toFixed(1)+'%'],['Positions',rows.length+' stocks']].map(([l,v])=>(
              <div key={l} className="flex justify-between text-[11px]">
                <span style={{color:'var(--text-faint)'}}>{l}</span>
                <span className="font-mono font-semibold">{v}</span>
              </div>
            ))}
          </div>
        </div>
      )
      return (
        <div className="card p-5 h-full flex flex-col items-center justify-center">
          <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Portfolio Health</div>
          <div className="font-mono text-4xl font-bold mb-1" style={{color:portGradeColor}}>{portGrade}</div>
          <div className="font-mono text-[11px]" style={{color:'var(--text-faint)'}}>{portHealthScore}/100</div>
        </div>
      )
    }

    // ── Sector Breakdown ────────────────────────────────────────────────────
    if (id === 'sector-breakdown') {
      const sectors2 = Object.entries(sectorWeights2).sort((a,b)=>b[1]-a[1])
      const SCOLS: Record<string,string> = { Technology:'#4F9EF0', Financials:'#C9A84C', 'Consumer Disc.':'#34D399', Other:'#8B7CF6' }
      return (
        <div className="h-full flex flex-col p-5">
          <div className="text-[10px] uppercase tracking-wide mb-3 flex-shrink-0" style={{color:'var(--text-faint)'}}>Sector Breakdown</div>
          <div className="flex flex-col gap-2 flex-1 justify-center">
            {sectors2.map(([s,pct])=>(
              <div key={s} className="flex items-center gap-2">
                <div className="text-[10px] w-24 flex-shrink-0 truncate" style={{color:'var(--text-dim)'}}>{s}</div>
                <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{background:'var(--surface2)'}}>
                  <div className="h-full rounded-full transition-all duration-500" style={{width:`${pct}%`,background:SCOLS[s]??'#8B7CF6'}}/>
                </div>
                <div className="font-mono text-[10px] w-8 text-right flex-shrink-0" style={{color:'var(--text-faint)'}}>{pct.toFixed(0)}%</div>
              </div>
            ))}
          </div>
        </div>
      )
    }

    // ── Dividend Income ─────────────────────────────────────────────────────
    if (id === 'dividend-income') {
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5">
            <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Annual Dividends</div>
            <div className="font-mono text-2xl font-semibold mb-0.5" style={{color:'var(--green)'}}>
              {annualDivIncome > 0 ? `$${fmt$(annualDivIncome)}` : '—'}
            </div>
            <div className="text-[11px]" style={{color:'var(--text-faint)'}}>projected income / yr</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5 flex flex-col gap-1.5">
            {DEMO_HOLDINGS.slice(0,3).map(h=>{
              const d = dividends[h.sym]
              return (
                <div key={h.sym} className="flex items-center justify-between">
                  <span className="font-mono text-[10px]" style={{color:'var(--gold)'}}>{h.sym}</span>
                  <span className="font-mono text-[10px]" style={{color:'var(--text-faint)'}}>{d?.currentYield != null ? `${d.currentYield.toFixed(2)}% yield` : 'No div.'}</span>
                </div>
              )
            })}
          </div>
        </div>
      )
      return (
        <div className="card p-5 h-full">
          <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Annual Dividends</div>
          <div className="font-mono text-xl font-semibold mb-0.5" style={{color:'var(--green)'}}>{annualDivIncome > 0 ? `$${fmt$(annualDivIncome)}` : '—'}</div>
          <div className="text-[11px]" style={{color:'var(--text-faint)'}}>projected / yr</div>
        </div>
      )
    }

    // ── Cost Basis ──────────────────────────────────────────────────────────
    if (id === 'cost-basis') {
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5">
            <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Cost Basis</div>
            <div className="font-mono text-2xl font-semibold mb-0.5">${fmt$(totalCost)}</div>
            <div className="text-[11px]" style={{color:'var(--text-faint)'}}>total invested</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5">
            <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Current Value</div>
            <div className="font-mono text-2xl font-semibold mb-0.5" style={{color:col(totalGain)}}>${fmt$(totalValue)}</div>
            <div className="font-mono text-[11px]" style={{color:col(totalGain)}}>{sign(totalGain)}${fmt$(Math.abs(totalGain))} ({sign(totalGainPct)}{totalGainPct.toFixed(2)}%)</div>
          </div>
        </div>
      )
      return (
        <div className="card p-5 h-full">
          <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Cost Basis</div>
          <div className="font-mono text-xl font-semibold mb-0.5">${fmt$(totalCost)}</div>
          <div className="text-[11px]" style={{color:'var(--text-faint)'}}>vs ${fmt$(totalValue)} now</div>
        </div>
      )
    }

    // ── Sharpe Ratio ────────────────────────────────────────────────────────
    if (id === 'sharpe-ratio') {
      const srColor = sharpeRatio > 1 ? green : sharpeRatio > 0 ? 'var(--gold)' : red
      const srLabel = sharpeRatio > 2 ? 'Excellent' : sharpeRatio > 1 ? 'Good' : sharpeRatio > 0 ? 'Moderate' : 'Poor'
      return (
        <div className="card p-5 h-full">
          <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Sharpe Ratio</div>
          <div className="font-mono text-xl font-semibold mb-0.5" style={{color:srColor}}>{sharpeRatio.toFixed(2)}</div>
          <div className="text-[11px]" style={{color:'var(--text-faint)'}}>{srLabel} risk-adj. return</div>
        </div>
      )
    }

    // ── Unrealized Gain ─────────────────────────────────────────────────────
    if (id === 'unrealized-gain') {
      return (
        <div className="card p-5 h-full">
          <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Unrealized Gain</div>
          <div className="font-mono text-xl font-semibold mb-0.5" style={{color:col(totalGain)}}>{sign(totalGain)}${fmt$(Math.abs(totalGain))}</div>
          <div className="font-mono text-[11px]" style={{color:col(totalGainPct)}}>{sign(totalGainPct)}{totalGainPct.toFixed(2)}%</div>
        </div>
      )
    }

    // ── Market Sectors ──────────────────────────────────────────────────────
    if (id === 'market-sectors') {
      const isLg2 = size === 'lg'
      const displaySectors = isLg2 ? sectors : sectors.slice(0,5)
      const MOCK_SECTORS: SectorData[] = [
        {sector:'Technology',changesPercentage:'1.24',symbol:'XLK'},
        {sector:'Financials',changesPercentage:'-0.38',symbol:'XLF'},
        {sector:'Health Care',changesPercentage:'0.72',symbol:'XLV'},
        {sector:'Energy',changesPercentage:'-1.15',symbol:'XLE'},
        {sector:'Industrials',changesPercentage:'0.43',symbol:'XLI'},
        {sector:'Consumer Disc.',changesPercentage:'0.89',symbol:'XLY'},
        {sector:'Utilities',changesPercentage:'-0.22',symbol:'XLU'},
        {sector:'Materials',changesPercentage:'0.56',symbol:'XLB'},
        {sector:'Real Estate',changesPercentage:'-0.67',symbol:'XLRE'},
        {sector:'Comm. Services',changesPercentage:'1.45',symbol:'XLC'},
        {sector:'Consumer Staples',changesPercentage:'0.18',symbol:'XLP'},
      ]
      const src = displaySectors.length ? displaySectors : (isLg2 ? MOCK_SECTORS : MOCK_SECTORS.slice(0,5))
      const sorted = [...src].sort((a,b)=>parseFloat(b.changesPercentage)-parseFloat(a.changesPercentage))
      const max = Math.max(...sorted.map(s=>Math.abs(parseFloat(s.changesPercentage))),0.01)
      return (
        <div className="h-full flex flex-col p-5">
          <div className="flex items-center justify-between mb-3 flex-shrink-0">
            <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Market Sectors</div>
            {sectors.length === 0 && <span className="text-[8px] px-1.5 py-0.5 rounded" style={{background:'var(--surface2)',color:'var(--text-faint)'}}>preview</span>}
          </div>
          <div className="flex flex-col gap-1.5 flex-1 justify-center">
            {sorted.map(s=>{
              const pct = parseFloat(s.changesPercentage)
              const c   = pct >= 0 ? green : red
              const barW = Math.min(Math.abs(pct)/max*100,100)
              return (
                <div key={s.sector} className="flex items-center gap-2">
                  <div className="text-[9px] truncate flex-shrink-0" style={{width:isLg2?100:80,color:'var(--text-dim)'}}>{s.sector}</div>
                  <div className="flex-1 flex items-center gap-1">
                    <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{background:'var(--surface2)'}}>
                      <div className="h-full rounded-full" style={{width:`${barW}%`,background:c,transition:'width 0.5s ease'}}/>
                    </div>
                  </div>
                  <div className="font-mono text-[9px] w-10 text-right flex-shrink-0" style={{color:c}}>
                    {pct>=0?'+':''}{pct.toFixed(2)}%
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )
    }

    // ── Market Metrics ──────────────────────────────────────────────────────
    if (id === 'market-metrics') {
      const mm = marketMets ?? { pe:27.89, forwardPE:23.9, epsGrowthYoY:16.87, shillerPE:36.2 }
      const peColor = (mm.shillerPE??0) > 30 ? red : (mm.shillerPE??0) > 20 ? 'var(--gold)' : green
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          {[['Shiller PE',mm.shillerPE?.toFixed(1)??'—',peColor],['Trailing PE',mm.pe?.toFixed(1)??'—','var(--text)'],['Forward PE',mm.forwardPE?.toFixed(1)??'—',green],['EPS Growth',(mm.epsGrowthYoY!=null?`${sign(mm.epsGrowthYoY)}${mm.epsGrowthYoY.toFixed(1)}%`:'—'),green]].map(([l,v,c],i,arr)=>(
            <div key={l} className={`flex-1 ${i<arr.length-1?'pr-4 border-r':'pl-4'}`} style={{borderColor:'var(--border-dim)'}}>
              <div className="text-[9px] uppercase tracking-wide mb-1" style={{color:'var(--text-faint)'}}>{l}</div>
              <div className="font-mono text-[15px] font-bold" style={{color:c as string}}>{v}</div>
            </div>
          ))}
        </div>
      )
      return (
        <div className="card p-5 h-full">
          <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Shiller PE</div>
          <div className="font-mono text-xl font-semibold mb-0.5" style={{color:peColor}}>{mm.shillerPE?.toFixed(1)??'—'}</div>
          <div className="text-[11px]" style={{color:'var(--text-faint)'}}>{(mm.shillerPE??0)>30?'Overvalued':(mm.shillerPE??0)>20?'Fair':'Undervalued'}</div>
        </div>
      )
    }

    // ── Economic Calendar ───────────────────────────────────────────────────
    if (id === 'economic-calendar') {
      const MOCK_ECO: EcoEvent[] = [
        { label:'Fed Rate Decision', date:'2025-05-07', value:null,     previous:'4.50%', unit:'%'   },
        { label:'CPI (YoY)',         date:'2025-05-14', value:null,     previous:'3.5%',  unit:'%'   },
        { label:'Jobs Report',       date:'2025-06-06', value:null,     previous:'175K',  unit:'K'   },
        { label:'GDP Growth (Q1)',   date:'2025-04-30', value:'2.3%',   previous:'3.1%',  unit:'%'   },
        { label:'Unemployment Rate', date:'2025-05-02', value:'3.9%',   previous:'3.8%',  unit:'%'   },
      ]
      const src = ecoEvents.length ? ecoEvents : MOCK_ECO
      const today2 = new Date().toISOString().slice(0,10)
      const isLg2 = size === 'lg'
      return (
        <div className="h-full flex flex-col">
          <div className="flex items-center justify-between mb-4 px-5 pt-5 flex-shrink-0">
            <h2 className="font-semibold text-[14px]">Economic Calendar</h2>
            {ecoEvents.length===0&&<span className="text-[8px] px-1.5 py-0.5 rounded" style={{background:'var(--surface2)',color:'var(--text-faint)'}}>preview</span>}
          </div>
          <div className="card mx-5 mb-5 overflow-hidden flex-1">
            {src.slice(0,isLg2?6:4).map((e,i,arr)=>{
              const isPast = e.date < today2
              return (
                <div key={e.label} className="flex items-center px-4 py-2.5" style={{borderBottom:i<arr.length-1?'1px solid var(--border-dim)':'none',opacity:isPast?0.5:1}}>
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-semibold truncate" style={{color:isPast?'var(--text-faint)':'var(--text)'}}>{e.label}</div>
                    <div className="text-[9px]" style={{color:'var(--text-faint)'}}>{e.date}</div>
                  </div>
                  <div className="text-right flex-shrink-0 ml-2">
                    {e.value
                      ? <div className="font-mono text-[11px] font-semibold" style={{color:'var(--gold)'}}>{e.value}</div>
                      : <div className="text-[9px] px-1.5 py-0.5 rounded" style={{background:'rgba(201,168,76,0.1)',color:'var(--gold)'}}>upcoming</div>}
                    <div className="text-[9px]" style={{color:'var(--text-faint)'}}>prev: {e.previous}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )
    }

    // ── Earnings Calendar ───────────────────────────────────────────────────
    if (id === 'earnings-calendar') {
      const MOCK_EARN: EarningEvent[] = [
        { symbol:'AAPL',  date:'2025-05-01', estimate:1.58, yoyPct:8.2  },
        { symbol:'NVDA',  date:'2025-05-28', estimate:0.89, yoyPct:42.1 },
        { symbol:'MSFT',  date:'2025-04-30', estimate:3.22, yoyPct:11.5 },
        { symbol:'META',  date:'2025-04-30', estimate:5.28, yoyPct:19.3 },
        { symbol:'AMZN',  date:'2025-05-01', estimate:1.37, yoyPct:28.7 },
      ]
      const src = earnings.length ? earnings : MOCK_EARN
      const isLg2 = size === 'lg'
      return (
        <div className="h-full flex flex-col">
          <div className="flex items-center justify-between mb-4 px-5 pt-5 flex-shrink-0">
            <h2 className="font-semibold text-[14px]">Earnings Calendar</h2>
            {earnings.length===0&&<span className="text-[8px] px-1.5 py-0.5 rounded" style={{background:'var(--surface2)',color:'var(--text-faint)'}}>preview</span>}
          </div>
          <div className="card mx-5 mb-5 overflow-hidden flex-1">
            {src.slice(0,isLg2?5:3).map((e,i,arr)=>(
              <div key={e.symbol+e.date} className="flex items-center gap-3 px-4 py-2.5" style={{borderBottom:i<arr.length-1?'1px solid var(--border-dim)':'none'}}>
                <StockLogo symbol={e.symbol} size={24} rounded="rounded-lg"/>
                <div className="flex-1 min-w-0">
                  <div className="font-mono text-[11px] font-bold" style={{color:'var(--gold)'}}>{e.symbol}</div>
                  <div className="text-[9px]" style={{color:'var(--text-faint)'}}>{e.date}</div>
                </div>
                <div className="text-right">
                  {e.estimate!=null&&<div className="font-mono text-[11px]">est. ${e.estimate.toFixed(2)} EPS</div>}
                  {e.yoyPct!=null&&<div className="font-mono text-[9px]" style={{color:e.yoyPct>=0?green:red}}>{sign(e.yoyPct)}{e.yoyPct.toFixed(1)}% YoY</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )
    }

    // ── Market Heatmap ──────────────────────────────────────────────────────
    if (id === 'market-heatmap') {
      const isLg2 = size === 'lg'
      const cells = rows.map(r => ({ sym:r.sym, pct:r.dailyPct, value:r.value }))
      const maxAbs = Math.max(...cells.map(c=>Math.abs(c.pct)), 0.01)
      return (
        <div className="h-full flex flex-col p-5">
          <div className="text-[10px] uppercase tracking-wide mb-3 flex-shrink-0" style={{color:'var(--text-faint)'}}>Today's Heatmap</div>
          <div className={`grid gap-1.5 flex-1`} style={{gridTemplateColumns:`repeat(${isLg2?4:4},1fr)`,gridAutoRows:'1fr'}}>
            {cells.map(c=>{
              const intensity = Math.min(Math.abs(c.pct)/maxAbs,1)
              const bg = c.pct >= 0
                ? `rgba(29,185,106,${0.15 + intensity*0.5})`
                : `rgba(232,57,77,${0.15 + intensity*0.5})`
              return (
                <Link key={c.sym} href={`/stock/${c.sym}`}
                  className="rounded-lg flex flex-col items-center justify-center transition-all hover:scale-105"
                  style={{background:bg,minHeight:isLg2?60:40}}>
                  <div className="font-mono text-[10px] font-bold">{c.sym}</div>
                  <div className="font-mono text-[9px]" style={{color:c.pct>=0?green:red}}>{sign(c.pct)}{Math.abs(c.pct).toFixed(2)}%</div>
                </Link>
              )
            })}
          </div>
        </div>
      )
    }

    // ── News Feed ───────────────────────────────────────────────────────────
    if (id === 'news-feed') {
      const MOCK_NEWS: NewsItem[] = [
        {id:'1',title:'Fed signals potential rate cut as inflation eases toward 2% target',url:'#',source:'Reuters',publishedAt:Date.now()/1000-3600,sentiment:'positive'},
        {id:'2',title:'NVIDIA surpasses $3T market cap on AI chip demand surge',url:'#',source:'Bloomberg',publishedAt:Date.now()/1000-7200,sentiment:'positive'},
        {id:'3',title:'Apple eyes record services revenue quarter as hardware slows',url:'#',source:'WSJ',publishedAt:Date.now()/1000-10800,sentiment:'neutral'},
        {id:'4',title:'Treasury yields rise as strong jobs data complicates Fed outlook',url:'#',source:'CNBC',publishedAt:Date.now()/1000-18000,sentiment:'negative'},
        {id:'5',title:'Microsoft Azure growth beats estimates, shares climb after hours',url:'#',source:'Bloomberg',publishedAt:Date.now()/1000-21600,sentiment:'positive'},
        {id:'6',title:'Tesla deliveries disappoint Q1 expectations amid EV price war',url:'#',source:'Reuters',publishedAt:Date.now()/1000-28800,sentiment:'negative'},
      ]
      const src = newsItems.length ? newsItems : MOCK_NEWS
      const count = size==='xl'?8:size==='lg'?6:4
      const SCOL = {positive:green,negative:red,neutral:'var(--text-faint)'}
      const ago = (ts:number) => {
        const d = (Date.now()/1000-ts)/3600
        return d < 1 ? `${Math.round(d*60)}m ago` : d < 24 ? `${Math.round(d)}h ago` : `${Math.round(d/24)}d ago`
      }
      return (
        <div className="h-full flex flex-col">
          <div className="flex items-center justify-between mb-4 px-5 pt-5 flex-shrink-0">
            <h2 className="font-semibold text-[14px]">News Feed</h2>
            {newsItems.length===0&&<span className="text-[8px] px-1.5 py-0.5 rounded" style={{background:'var(--surface2)',color:'var(--text-faint)'}}>preview</span>}
          </div>
          <div className="flex flex-col flex-1 overflow-hidden mx-5 mb-5 rounded-xl" style={{border:'1px solid var(--border-dim)',background:'var(--surface)'}}>
            {src.slice(0,count).map((n,i,arr)=>(
              <a key={n.id} href={n.url} target="_blank" rel="noreferrer"
                className="px-4 py-3 flex items-start gap-2.5 hover:bg-white/[0.03] transition-colors"
                style={{borderBottom:i<arr.length-1?'1px solid var(--border-dim)':'none'}}>
                <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{background:SCOL[n.sentiment??'neutral']}}/>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] leading-snug line-clamp-2" style={{color:'var(--text)'}}>{n.title}</div>
                  <div className="text-[9px] mt-0.5" style={{color:'var(--text-faint)'}}>{n.source} · {ago(n.publishedAt)}</div>
                </div>
              </a>
            ))}
          </div>
        </div>
      )
    }

    // ── AI News Digest ──────────────────────────────────────────────────────
    if (id === 'ai-news-digest') {
      const MOCK_DIGEST = "Markets are navigating mixed signals today — tech strength led by NVIDIA and Microsoft is offsetting weakness in energy and consumer discretionary. The Fed's cautious tone continues to anchor long-duration bonds. Watch CPI data due Thursday for the next catalyst."
      const displayDigest = newsDigest || MOCK_DIGEST
      return (
        <div className="h-full flex flex-col p-5">
          <div className="flex items-center gap-2 mb-3 flex-shrink-0">
            <div className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0" style={{background:'var(--ai)'}}>
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 1v3M8 12v3M1 8h3M12 8h3M3.05 3.05l2.12 2.12M10.83 10.83l2.12 2.12M10.83 5.17l2.12-2.12M3.05 12.95l2.12-2.12"/></svg>
            </div>
            <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>AI Market Digest</div>
            {!newsDigest&&<span className="text-[8px] px-1.5 py-0.5 rounded ml-auto" style={{background:'var(--surface2)',color:'var(--text-faint)'}}>preview</span>}
          </div>
          <p className="text-[12px] leading-relaxed flex-1 overflow-hidden" style={{color:'var(--text-dim)'}}>{displayDigest}</p>
          <div className="text-[9px] mt-2 flex-shrink-0" style={{color:'var(--text-faint)'}}>Updated daily · Not financial advice</div>
        </div>
      )
    }

    // ── Super Investors ─────────────────────────────────────────────────────
    if (id === 'super-investors') {
      const MOCK_SI: SuperInvestorHolding[] = [
        {investor:'Warren Buffett',    fund:'Berkshire',        symbol:'AAPL', value:174200000000, changeType:'reduced' },
        {investor:'Bill Ackman',       fund:'Pershing Square',  symbol:'GOOGL',value:2100000000,   changeType:'added'   },
        {investor:'Michael Burry',     fund:'Scion Asset',      symbol:'JD',   value:49000000,     changeType:'new'     },
        {investor:'Stan Druckenmiller',fund:'Duquesne',         symbol:'NVDA', value:290000000,    changeType:'added'   },
        {investor:'Carl Icahn',        fund:'Icahn Capital',    symbol:'CVX',  value:1900000000,   changeType:'reduced' },
        {investor:'Chase Coleman',     fund:'Tiger Global',     symbol:'MSFT', value:890000000,    changeType:'added'   },
      ]
      const src = superInvs.length ? superInvs : MOCK_SI
      const isLg2 = size === 'lg'
      const CTY_COL: Record<string,string> = { new:green, added:green, reduced:'var(--gold)', sold:red }
      const CTY_LBL: Record<string,string> = { new:'NEW', added:'▲ Added', reduced:'▼ Reduced', sold:'SOLD' }
      return (
        <div className="h-full flex flex-col">
          <div className="flex items-center justify-between mb-4 px-5 pt-5 flex-shrink-0">
            <h2 className="font-semibold text-[14px]">Super Investors</h2>
            {superInvs.length===0&&<span className="text-[8px] px-1.5 py-0.5 rounded" style={{background:'var(--surface2)',color:'var(--text-faint)'}}>preview</span>}
          </div>
          <div className="card mx-5 mb-5 overflow-hidden flex-1">
            {src.slice(0,isLg2?6:3).map((h,i,arr)=>(
              <div key={h.investor+h.symbol} className="flex items-center gap-3 px-4 py-2.5" style={{borderBottom:i<arr.length-1?'1px solid var(--border-dim)':'none'}}>
                <StockLogo symbol={h.symbol} size={24} rounded="rounded-lg"/>
                <div className="flex-1 min-w-0">
                  <div className="font-mono text-[11px] font-bold" style={{color:'var(--gold)'}}>{h.symbol}</div>
                  <div className="text-[9px] truncate" style={{color:'var(--text-faint)'}}>{h.investor}</div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="text-[9px] font-semibold px-1.5 py-0.5 rounded" style={{background:`${CTY_COL[h.changeType]}22`,color:CTY_COL[h.changeType]}}>{CTY_LBL[h.changeType]}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )
    }

    // ── Stock Spotlight ─────────────────────────────────────────────────────
    if (id === 'stock-spotlight') {
      const sq = spotlightQ ?? { symbol:spotlightSym, price:875.39, change:12.45, changePercentage:1.44 } as Quote
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5">
            <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Stock Spotlight</div>
            <div className="flex items-center gap-2 mb-1">
              <StockLogo symbol={spotlightSym} size={28} rounded="rounded-lg"/>
              <div>
                <div className="font-mono text-[13px] font-bold" style={{color:'var(--gold)'}}>{spotlightSym}</div>
                <div className="font-mono text-[11px]" style={{color:col(sq.changePercentage)}}>{sign(sq.changePercentage)}{sq.changePercentage.toFixed(2)}%</div>
              </div>
            </div>
            <div className="font-mono text-2xl font-semibold">${sq.price.toFixed(2)}</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5">
            <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Quick Switch</div>
            <div className="flex flex-wrap gap-1">
              {['AAPL','NVDA','MSFT','TSLA','META'].map(s=>(
                <button key={s} onClick={()=>setSpotlightSym(s)}
                  className="font-mono text-[9px] px-1.5 py-0.5 rounded transition-all"
                  style={{background:s===spotlightSym?'rgba(201,168,76,0.2)':'var(--surface2)',color:s===spotlightSym?'var(--gold)':'var(--text-faint)',border:s===spotlightSym?'1px solid rgba(201,168,76,0.4)':'1px solid transparent'}}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      )
      return (
        <div className="card p-4 h-full">
          <div className="flex items-center gap-2 mb-2">
            <StockLogo symbol={spotlightSym} size={24} rounded="rounded-lg"/>
            <span className="font-mono text-[12px] font-bold" style={{color:'var(--gold)'}}>{spotlightSym}</span>
          </div>
          <div className="font-mono text-lg font-semibold mb-0.5">${sq.price.toFixed(2)}</div>
          <div className="font-mono text-[11px]" style={{color:col(sq.changePercentage)}}>{sign(sq.changePercentage)}{sq.changePercentage.toFixed(2)}%</div>
        </div>
      )
    }

    // ── AI Risk Alert ───────────────────────────────────────────────────────
    if (id === 'ai-risk-alert') {
      const risks = [
        { label:'Concentration Risk', detail:`${Math.round((rows[0]?.value/totalValue||0)*100)}% in ${rows[0]?.sym??'AAPL'} — consider trimming`, severity:'high' as const },
        { label:'Sector Exposure',    detail:'67% technology weighting exceeds broad market by 2.3×', severity:'medium' as const },
      ]
      const SEV = { high:red, medium:'var(--gold)', low:green }
      return (
        <div className="card p-5 h-full flex flex-col">
          <div className="flex items-center gap-2 mb-3 flex-shrink-0">
            <div className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0" style={{background:'rgba(232,57,77,0.15)'}}>
              <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="var(--red)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3L14.5 14H1.5L8 3Z"/><path d="M8 7v3M8 12v.5"/></svg>
            </div>
            <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>AI Risk Alert</div>
          </div>
          <div className="flex flex-col gap-3 flex-1 justify-center">
            {risks.map(r=>(
              <div key={r.label} className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{background:SEV[r.severity]}}/>
                <div>
                  <div className="text-[11px] font-semibold mb-0.5">{r.label}</div>
                  <div className="text-[10px] leading-snug" style={{color:'var(--text-faint)'}}>{r.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )
    }

    // ── FIRE Progress ───────────────────────────────────────────────────────
    if (id === 'fire-progress') {
      const pct = Math.min(fireProgress, 100)
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5">
            <div className="label-xs mb-2">FIRE Progress</div>
            <div className="font-mono text-2xl font-semibold mb-1 glow-gold" style={{color:'var(--gold)'}}>
              <CountUp value={pct} decimals={1} suffix="%"/>
            </div>
            <div className="w-full h-1.5 rounded-full overflow-hidden" style={{background:'var(--surface2)'}}>
              <div className="h-full rounded-full transition-all duration-700" style={{width:`${pct}%`,background:'var(--gold)',boxShadow:'0 0 8px rgba(201,168,76,0.5)'}}/>
            </div>
            <div className="text-[10px] mt-1" style={{color:'var(--text-faint)'}}>${fmt$(currentNetWorth)} / ${fmt$(fireNumber)}</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5">
            <div className="label-xs mb-1">Est. Years</div>
            <div className="font-mono text-3xl font-bold glow-gold" style={{color:'var(--gold)'}}>{yearsToFire === 0 ? '🎉' : yearsToFire}</div>
            <div className="text-[10px]" style={{color:'var(--text-faint)'}}>{yearsToFire === 0 ? 'You are FIRE!' : 'to financial independence'}</div>
          </div>
        </div>
      )
      return (
        <div className="card p-5 h-full">
          <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>FIRE Progress</div>
          <div className="font-mono text-xl font-semibold mb-1.5" style={{color:'var(--gold)'}}>{pct.toFixed(1)}%</div>
          <div className="w-full h-1.5 rounded-full overflow-hidden" style={{background:'var(--surface2)'}}>
            <div className="h-full rounded-full" style={{width:`${pct}%`,background:'var(--gold)'}}/>
          </div>
          <div className="text-[10px] mt-1.5" style={{color:'var(--text-faint)'}}>{yearsToFire === 0 ? 'FIRE achieved!' : `~${yearsToFire} yrs to go`}</div>
        </div>
      )
    }

    // ── Net Worth ───────────────────────────────────────────────────────────
    if (id === 'net-worth') {
      return (
        <div className="card p-5 h-full">
          <div className="label-xs mb-2">Net Worth</div>
          <div className="font-mono text-xl font-semibold mb-0.5 glow-gold">
            $<CountUp value={totalWithCash} duration={1200}/>
          </div>
          <div className="text-[11px]" style={{color:'var(--text-faint)'}}>portfolio + cash</div>
        </div>
      )
    }

    // ── Savings Rate ────────────────────────────────────────────────────────
    if (id === 'savings-rate') {
      const srColor = savingsRate >= 30 ? green : savingsRate >= 20 ? 'var(--gold)' : red
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5">
            <div className="flex items-center justify-between mb-2">
              <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Savings Rate</div>
              {!editingSR
                ? <button onClick={()=>{setSrInput(String(savingsRate));setEditingSR(true)}} style={{color:'var(--text-faint)'}}><PencilIcon/></button>
                : <button onClick={()=>{const v=parseInt(srInput);if(!isNaN(v)&&v>=0&&v<=100){setSavingsRate(v);localStorage.setItem('am_savings_rate',String(v))};setEditingSR(false)}} style={{color:green}}><CheckIcon/></button>}
            </div>
            {editingSR
              ? <input autoFocus value={srInput} onChange={e=>setSrInput(e.target.value)} className="w-full font-mono text-2xl font-semibold bg-transparent outline-none border-b" style={{borderColor:'var(--gold)',color:'var(--text)'}} placeholder="20"/>
              : <div className="font-mono text-2xl font-semibold" style={{color:srColor}}>{savingsRate}%</div>}
            <div className="text-[11px] mt-1" style={{color:'var(--text-faint)'}}>{savingsRate>=30?'Excellent':'Keep growing it'}</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5 flex items-center justify-center">
            <div className="relative w-16 h-16">
              <svg viewBox="0 0 36 36" className="w-16 h-16 -rotate-90">
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--surface2)" strokeWidth="3"/>
                <circle cx="18" cy="18" r="15.9" fill="none" stroke={srColor} strokeWidth="3"
                  strokeDasharray={`${savingsRate} ${100-savingsRate}`} strokeLinecap="round"
                  style={{transition:'stroke-dasharray 0.5s ease'}}/>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-mono text-[10px] font-bold" style={{color:srColor}}>{savingsRate}%</span>
              </div>
            </div>
          </div>
        </div>
      )
      return (
        <div className="card p-5 h-full">
          <div className="flex items-center justify-between mb-2">
            <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Savings Rate</div>
            {!editingSR
              ? <button onClick={()=>{setSrInput(String(savingsRate));setEditingSR(true)}} style={{color:'var(--text-faint)'}}><PencilIcon/></button>
              : <button onClick={()=>{const v=parseInt(srInput);if(!isNaN(v)&&v>=0&&v<=100){setSavingsRate(v);localStorage.setItem('am_savings_rate',String(v))};setEditingSR(false)}} style={{color:green}}><CheckIcon/></button>}
          </div>
          {editingSR
            ? <input autoFocus value={srInput} onChange={e=>setSrInput(e.target.value)} className="w-full font-mono text-xl font-semibold bg-transparent outline-none border-b" style={{borderColor:'var(--gold)',color:'var(--text)'}} placeholder="20"/>
            : <div className="font-mono text-xl font-semibold mb-0.5" style={{color:srColor}}>{savingsRate}%</div>}
          <div className="text-[11px] mt-0.5" style={{color:'var(--text-faint)'}}>{savingsRate>=30?'On track':'Aim for 30%+'}</div>
        </div>
      )
    }

    // ── Wealth Coach ────────────────────────────────────────────────────────
    if (id === 'wealth-coach') {
      const MOCK_TIP = "Your portfolio's 67% tech concentration is generating strong returns, but consider rebalancing into financials or healthcare to reduce sector-specific risk as rates stabilize."
      return (
        <div className="card p-5 h-full flex flex-col">
          <div className="flex items-center gap-2 mb-3 flex-shrink-0">
            <div className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0" style={{background:'var(--ai)'}}>
              <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="6"/><path d="M8 5v4M8 11v.5"/></svg>
            </div>
            <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Wealth Coach</div>
            <span className="text-[8px] px-1.5 py-0.5 rounded ml-auto" style={{background:'var(--surface2)',color:'var(--text-faint)'}}>daily tip</span>
          </div>
          <p className="text-[12px] leading-relaxed flex-1" style={{color:'var(--text-dim)'}}>{MOCK_TIP}</p>
          <div className="text-[9px] mt-2 flex-shrink-0" style={{color:'var(--text-faint)'}}>Powered by Claude · Not financial advice</div>
        </div>
      )
    }

    // ── Watchlist Compact ───────────────────────────────────────────────────
    if (id === 'watchlist-compact') {
      const isLg2 = size === 'lg'
      const wlist = isLg2 ? WATCHLIST : WATCHLIST.slice(0,4)
      return (
        <div className="h-full flex flex-col p-5">
          <div className="flex items-center justify-between mb-3 flex-shrink-0">
            <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Watchlist</div>
            <Link href="/watchlist" className="text-[10px]" style={{color:'var(--gold)'}}>View all →</Link>
          </div>
          <div className="flex flex-col gap-1.5 flex-1 justify-center">
            {wlist.map(sym=>{
              const q=quotes[sym]
              const up=(q?.changePercentage??0)>=0
              return (
                <Link key={sym} href={`/stock/${sym}`}
                  className="flex items-center gap-2.5 py-1.5 hover:bg-white/[0.03] rounded-lg px-1 transition-colors">
                  <StockLogo symbol={sym} size={20} rounded="rounded-md"/>
                  <span className="font-mono text-[11px] font-semibold flex-1" style={{color:'var(--gold)'}}>{sym}</span>
                  <span className="font-mono text-[11px]">{q?`$${q.price.toFixed(2)}`:'—'}</span>
                  <span className="font-mono text-[10px] w-14 text-right" style={{color:q?col(q.changePercentage):'var(--text-faint)'}}>
                    {q?`${up?'+':''}${q.changePercentage.toFixed(2)}%`:'—'}
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      )
    }

    // ── Radar Top Pick ──────────────────────────────────────────────────────
    if (id === 'radar-top-pick') {
      const p = RADAR_PICK
      const sc = p.score >= 80 ? 'var(--green)' : p.score >= 60 ? 'var(--gold)' : 'var(--text-dim)'
      const AiBadge = () => <span className="text-[8px] uppercase tracking-wide px-1.5 py-0.5 rounded font-bold" style={{background:'var(--ai)',color:'#fff'}}>AI RADAR</span>
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5">
            <div className="flex items-center gap-2 mb-2"><AiBadge/><span className="text-[9px]" style={{color:'var(--text-faint)'}}>Top Pick Today</span></div>
            <div className="flex items-center gap-2.5 mb-2">
              <StockLogo symbol={p.sym} size={28} rounded="rounded-lg"/>
              <div><div className="font-mono text-[14px] font-bold" style={{color:'var(--gold)'}}>{p.sym}</div><div className="text-[10px]" style={{color:'var(--text-faint)'}}>{p.sector}</div></div>
            </div>
            <Link href="/radar" className="text-[10px] font-semibold" style={{color:'var(--gold)'}}>View full scan →</Link>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5">
            <div className="text-[9px] uppercase tracking-wide mb-1" style={{color:'var(--text-faint)'}}>Radar Score</div>
            <div className="font-mono text-4xl font-bold mb-2" style={{color:sc}}>{p.score}</div>
            <div className="space-y-1">
              {p.why.slice(0,2).map((w,i) => <div key={i} className="flex items-start gap-1.5"><span className="text-[7px] mt-1 flex-shrink-0" style={{color:'var(--gold)'}}>◆</span><span className="text-[9px] leading-tight" style={{color:'var(--text-faint)'}}>{w}</span></div>)}
            </div>
          </div>
        </div>
      )
      return (
        <div className="card p-4 h-full flex flex-col" style={{borderTop:'2px solid var(--ai)'}}>
          <div className="flex items-center gap-1.5 mb-2"><AiBadge/><span className="text-[9px]" style={{color:'var(--text-faint)'}}>Pick</span></div>
          <div className="flex items-center gap-2 mb-1"><StockLogo symbol={p.sym} size={22} rounded="rounded-md"/><span className="font-mono text-[13px] font-bold" style={{color:'var(--gold)'}}>{p.sym}</span></div>
          <div className="font-mono text-2xl font-bold" style={{color:sc}}>{p.score}</div>
          <div className="text-[9px] mt-auto" style={{color:'var(--text-faint)'}}>Radar Score · <Link href="/radar" style={{color:'var(--gold)'}}>Scan →</Link></div>
        </div>
      )
    }

    // ── Radar Track Record ──────────────────────────────────────────────────
    if (id === 'radar-track-record') {
      const r = RADAR_RECORD
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5">
            <div className="text-[9px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Radar Track Record · {r.period}</div>
            <div className="font-mono text-2xl font-bold mb-0.5" style={{color:'var(--green)'}}>+{r.ret}%</div>
            <div className="text-[10px]" style={{color:'var(--text-faint)'}}>vs SPY +{r.spy}% same period</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5">
            <div className="text-[9px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Win Rate</div>
            <div className="font-mono text-2xl font-bold mb-0.5" style={{color:'var(--gold)'}}>{r.wins}/{r.picks}</div>
            <div className="text-[10px]" style={{color:'var(--text-faint)'}}>{((r.wins/r.picks)*100).toFixed(0)}% picks profitable</div>
          </div>
        </div>
      )
      return (
        <div className="card p-4 h-full flex flex-col">
          <div className="text-[9px] uppercase tracking-wide mb-1" style={{color:'var(--text-faint)'}}>Radar Return</div>
          <div className="font-mono text-xl font-bold" style={{color:'var(--green)'}}>+{r.ret}%</div>
          <div className="text-[10px] mt-0.5" style={{color:'var(--text-faint)'}}>vs SPY +{r.spy}%</div>
          <div className="text-[10px] mt-auto" style={{color:'var(--text-faint)'}}>{r.wins}/{r.picks} wins · {r.period}</div>
        </div>
      )
    }

    // ── Radar Insider Alert ─────────────────────────────────────────────────
    if (id === 'radar-insider-alert') {
      const ins = RADAR_INSIDER_DATA
      const fmtVal = (v:number) => v >= 1e6 ? `$${(v/1e6).toFixed(1)}M` : `$${(v/1e3).toFixed(0)}K`
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[12px]">👤</span>
              <div className="text-[9px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Insider Signal</div>
            </div>
            <div className="flex items-center gap-2 mb-1">
              <StockLogo symbol={ins.sym} size={24} rounded="rounded-lg"/>
              <div><div className="font-mono text-[13px] font-bold" style={{color:'var(--gold)'}}>{ins.sym}</div><div className="text-[9px]" style={{color:'var(--text-faint)'}}>{ins.name}</div></div>
            </div>
            <div className="text-[10px] font-semibold" style={{color:'var(--green)'}}>{ins.action} — {fmtVal(ins.value)}</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5">
            <div className="text-[9px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Executive</div>
            <div className="text-[11px] font-semibold mb-0.5">{ins.exec}</div>
            <div className="text-[10px]" style={{color:'var(--text-faint)'}}>{ins.role}</div>
            <div className="text-[9px] mt-2" style={{color:'var(--text-faint)'}}>{ins.shares.toLocaleString()} shares · {ins.date}</div>
          </div>
        </div>
      )
      return (
        <div className="card p-4 h-full flex flex-col" style={{borderLeft:'3px solid var(--green)'}}>
          <div className="flex items-center gap-1.5 mb-1.5"><span className="text-[12px]">👤</span><div className="text-[9px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Insider Buy</div></div>
          <div className="font-mono text-[13px] font-bold" style={{color:'var(--gold)'}}>{ins.sym}</div>
          <div className="font-mono text-[12px] font-semibold" style={{color:'var(--green)'}}>{fmtVal(ins.value)}</div>
          <div className="text-[9px] mt-auto" style={{color:'var(--text-faint)'}}>{ins.exec} · {ins.date}</div>
        </div>
      )
    }

    // ── Watchlist Best & Worst ──────────────────────────────────────────────
    if (id === 'watchlist-best-worst') {
      const sorted = [...enriched].sort((a,b) => b.dailyPct - a.dailyPct)
      const best = sorted[0], worst = sorted[sorted.length-1]
      const isLg2 = size === 'lg'
      const HalfCard = ({ item, label, c }: { item: typeof best; label: string; c: string }) => (
        <div className="flex-1">
          <div className="text-[9px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>{label}</div>
          <div className="flex items-center gap-2 mb-1.5">
            <StockLogo symbol={item.sym} size={isLg2?28:24} rounded="rounded-lg"/>
            <div><div className="font-mono text-[13px] font-bold" style={{color:'var(--gold)'}}>{item.sym}</div><div className="text-[9px] truncate" style={{color:'var(--text-faint)'}}>{item.name}</div></div>
          </div>
          <div className="font-mono text-xl font-bold" style={{color:c}}>{sign(item.dailyPct)}{Math.abs(item.dailyPct).toFixed(2)}%</div>
          <div className="font-mono text-[11px] mt-0.5" style={{color:'var(--text-faint)'}}>{sign(item.todayChg)}${fmt$(Math.abs(item.todayChg))}</div>
        </div>
      )
      if (!best || !worst) return <div className="card p-5 h-full"/>
      return (
        <div className="card p-5 h-full flex items-center gap-0">
          <HalfCard item={best} label="Best Today" c={green}/>
          <div className="w-px self-stretch mx-4" style={{background:'var(--border-dim)'}}/>
          <HalfCard item={worst} label="Worst Today" c={red}/>
        </div>
      )
    }

    // ── Holdings Heatmap ────────────────────────────────────────────────────
    if (id === 'watchlist-heatmap') {
      const isLg2 = size === 'lg'
      const cells = enriched.map(r => ({ sym:r.sym, pct:r.dailyPct, value:r.value }))
      const maxAbs = Math.max(...cells.map(c=>Math.abs(c.pct)), 0.01)
      return (
        <div className="h-full flex flex-col p-5">
          <div className="flex items-center justify-between mb-3 flex-shrink-0">
            <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Holdings Heatmap</div>
            <div className="text-[9px]" style={{color:'var(--text-faint)'}}>Today %</div>
          </div>
          <div className="grid gap-1.5 flex-1" style={{gridTemplateColumns:'repeat(4,1fr)',gridAutoRows:'1fr'}}>
            {cells.map(c=>{
              const intensity = Math.min(Math.abs(c.pct)/maxAbs,1)
              const bg = c.pct>=0 ? `rgba(29,185,106,${0.15+intensity*0.55})` : `rgba(232,57,77,${0.15+intensity*0.55})`
              return (
                <Link key={c.sym} href={`/stock/${c.sym}`} className="rounded-lg flex flex-col items-center justify-center transition-all hover:scale-105" style={{background:bg,minHeight:isLg2?60:40}}>
                  <div className="font-mono text-[10px] font-bold">{c.sym}</div>
                  <div className="font-mono text-[9px]" style={{color:c.pct>=0?green:red}}>{sign(c.pct)}{Math.abs(c.pct).toFixed(1)}%</div>
                </Link>
              )
            })}
          </div>
        </div>
      )
    }

    // ── Portfolio Top 3 Movers ──────────────────────────────────────────────
    if (id === 'portfolio-top-movers') {
      const movers = [...enriched].sort((a,b)=>Math.abs(b.dailyPct)-Math.abs(a.dailyPct))
      if (size === 'sm') {
        const hero = movers[0]
        if (!hero) return <div className="card p-5 h-full"/>
        const c = hero.dailyPct>=0?green:red
        return (
          <div className="card p-4 h-full flex flex-col justify-between" style={{borderLeft:`3px solid ${c}`}}>
            <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Top Mover</div>
            <div className="flex items-center gap-2 my-2"><StockLogo symbol={hero.sym} size={28} rounded="rounded-xl"/><div className="flex-1"><div className="font-mono text-[12px] font-bold" style={{color:'var(--gold)'}}>{hero.sym}</div><div className="text-[10px] truncate" style={{color:'var(--text-faint)'}}>{hero.name}</div></div></div>
            <div className="font-mono text-[16px] font-bold" style={{color:c}}>{sign(hero.dailyPct)}{Math.abs(hero.dailyPct).toFixed(2)}%</div>
          </div>
        )
      }
      return (
        <div className="h-full flex flex-col">
          <div className="font-semibold text-[14px] mb-3">Top 3 Movers</div>
          <div className="card overflow-hidden flex-1">
            {movers.slice(0,3).map((r,i,arr)=>{
              const c = r.dailyPct>=0?green:red
              return (
                <Link key={r.sym} href={`/stock/${r.sym}`} className="flex items-center gap-3 px-4 py-3 hover:bg-white/[0.03] transition-colors" style={{borderBottom:i<arr.length-1?'1px solid var(--border-dim)':'none'}}>
                  <StockLogo symbol={r.sym} size={26} rounded="rounded-lg"/>
                  <div className="flex-1 min-w-0"><div className="font-mono text-[12px] font-semibold" style={{color:'var(--gold)'}}>{r.sym}</div><div className="text-[10px] truncate" style={{color:'var(--text-faint)'}}>{r.name}</div></div>
                  <div className="text-right"><div className="font-mono text-[12px] font-semibold" style={{color:c}}>{sign(r.dailyPct)}{Math.abs(r.dailyPct).toFixed(2)}%</div><div className="font-mono text-[10px]" style={{color:'var(--text-faint)'}}>{sign(r.todayChg)}${fmt$(Math.abs(r.todayChg))}</div></div>
                </Link>
              )
            })}
          </div>
        </div>
      )
    }

    // ── Portfolio Dividends ─────────────────────────────────────────────────
    if (id === 'portfolio-dividends') {
      const nextDiv = DEMO_HOLDINGS.map(h=>dividends[h.sym]).filter(Boolean).filter(d=>d.nextExDate)[0]
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5">
            <div className="text-[9px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Annual Div. Income</div>
            <div className="font-mono text-2xl font-semibold mb-0.5" style={{color:'var(--green)'}}>{annualDivIncome>0?`$${fmt$(annualDivIncome)}`:'—'}</div>
            <div className="text-[10px]" style={{color:'var(--text-faint)'}}>projected per year</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5">
            <div className="text-[9px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Next Ex-Date</div>
            {nextDiv ? <>
              <div className="font-mono text-[13px] font-semibold mb-0.5" style={{color:'var(--gold)'}}>{nextDiv.nextExDate}</div>
              <div className="text-[10px]" style={{color:'var(--text-faint)'}}>{nextDiv.frequency} · {nextDiv.currentYield?.toFixed(2)}% yield</div>
            </> : <div className="text-[11px]" style={{color:'var(--text-faint)'}}>No upcoming dates</div>}
          </div>
        </div>
      )
      return (
        <div className="card p-5 h-full">
          <div className="text-[9px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Dividends</div>
          <div className="font-mono text-xl font-semibold mb-0.5" style={{color:'var(--green)'}}>{annualDivIncome>0?`$${fmt$(annualDivIncome)}`:'—'}</div>
          <div className="text-[10px]" style={{color:'var(--text-faint)'}}>projected / yr</div>
        </div>
      )
    }

    // ── Research: Valuation Score ───────────────────────────────────────────
    if (id === 'research-valuation') {
      const pillars = VALUATION_PILLARS
      const overall = Math.round(pillars.reduce((s,p)=>s+p.score,0)/pillars.length)
      const verdict = overall>=80?'Undervalued':'Fairly Valued'
      const vColor = overall>=80?green:overall>=65?'var(--gold)':red
      const isLg2 = size==='lg'
      return (
        <div className="card p-5 h-full flex flex-col">
          <div className="flex items-center justify-between mb-3 flex-shrink-0">
            <div>
              <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Valuation Score — NVDA</div>
              <div className="font-mono text-[13px] font-semibold mt-0.5" style={{color:vColor}}>{verdict}</div>
            </div>
            <div className="font-mono text-3xl font-bold" style={{color:vColor}}>{overall}</div>
          </div>
          <div className="flex flex-col gap-2 flex-1 justify-center">
            {pillars.map(p=>{
              const c = p.score>=80?green:p.score>=65?'var(--gold)':red
              return (
                <div key={p.name} className="flex items-center gap-2">
                  <div className="text-[10px] flex-shrink-0" style={{width:isLg2?100:80,color:'var(--text-dim)'}}>{p.name}</div>
                  <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{background:'var(--surface2)'}}>
                    <div className="h-full rounded-full transition-all" style={{width:`${p.score}%`,background:c}}/>
                  </div>
                  <div className="font-mono text-[10px] w-8 text-right flex-shrink-0" style={{color:c}}>{p.score}</div>
                </div>
              )
            })}
          </div>
          <Link href="/stock/NVDA/valuation" className="text-[10px] mt-2 flex-shrink-0" style={{color:'var(--gold)'}}>Full report →</Link>
        </div>
      )
    }

    // ── Research: DCF Quick View ────────────────────────────────────────────
    if (id === 'research-dcf') {
      const d = DCF_MOCK
      const upside = ((d.fairValue-d.price)/d.price*100)
      const mosColor = d.marginOfSafety>20?green:d.marginOfSafety>0?'var(--gold)':red
      if (size === 'md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5">
            <div className="text-[9px] uppercase tracking-wide mb-1" style={{color:'var(--text-faint)'}}>DCF Fair Value — {d.sym}</div>
            <div className="font-mono text-2xl font-bold mb-0.5" style={{color:'var(--gold)'}}>${d.fairValue.toFixed(2)}</div>
            <div className="text-[10px]" style={{color:upside>=0?green:red}}>vs ${d.price.toFixed(2)} now · {sign(upside)}{Math.abs(upside).toFixed(1)}% upside</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5">
            <div className="text-[9px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Margin of Safety</div>
            <div className="font-mono text-2xl font-bold mb-1" style={{color:mosColor}}>{d.marginOfSafety.toFixed(1)}%</div>
            <div className="w-full h-1.5 rounded-full overflow-hidden" style={{background:'var(--surface2)'}}>
              <div className="h-full rounded-full" style={{width:`${Math.min(d.marginOfSafety*2,100)}%`,background:mosColor}}/>
            </div>
          </div>
        </div>
      )
      return (
        <div className="card p-5 h-full">
          <div className="text-[9px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>DCF — {d.sym}</div>
          <div className="font-mono text-xl font-semibold mb-0.5" style={{color:'var(--gold)'}}>${d.fairValue.toFixed(2)}</div>
          <div className="text-[10px] mb-1" style={{color:'var(--text-faint)'}}>fair value</div>
          <div className="font-mono text-[11px] font-semibold" style={{color:mosColor}}>{d.marginOfSafety.toFixed(1)}% MoS</div>
        </div>
      )
    }

    // ── Research: Insider Transactions ──────────────────────────────────────
    if (id === 'research-insiders') {
      const isLg2 = size==='lg'
      const feed = INSIDER_FEED
      return (
        <div className="h-full flex flex-col">
          <div className="flex items-center justify-between mb-3 px-5 pt-5 flex-shrink-0">
            <h2 className="font-semibold text-[14px]">Insider Transactions</h2>
            <span className="text-[8px] px-1.5 py-0.5 rounded" style={{background:'var(--surface2)',color:'var(--text-faint)'}}>13-F proxy</span>
          </div>
          <div className="card mx-5 mb-5 overflow-hidden flex-1">
            {feed.slice(0,isLg2?5:3).map((ins,i,arr)=>{
              const c = ins.action==='Buy'?green:red
              const fv = ins.val>=1e6?`$${(ins.val/1e6).toFixed(1)}M`:`$${(ins.val/1e3).toFixed(0)}K`
              return (
                <div key={ins.sym+i} className="flex items-center gap-3 px-4 py-2.5" style={{borderBottom:i<arr.length-1?'1px solid var(--border-dim)':'none'}}>
                  <StockLogo symbol={ins.sym} size={24} rounded="rounded-lg"/>
                  <div className="flex-1 min-w-0">
                    <div className="font-mono text-[11px] font-bold" style={{color:'var(--gold)'}}>{ins.sym}</div>
                    <div className="text-[9px] truncate" style={{color:'var(--text-faint)'}}>{ins.exec} · {ins.role}</div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-[10px] font-semibold px-1.5 py-0.5 rounded" style={{background:`${c}22`,color:c}}>{ins.action}</div>
                    <div className="font-mono text-[9px] mt-0.5" style={{color:'var(--text-faint)'}}>{fv} · {ins.date}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )
    }

    // ── Portfolio News ──────────────────────────────────────────────────────
    if (id === 'news-portfolio') {
      const holdingSyms = new Set(DEMO_HOLDINGS.map(h=>h.sym.toLowerCase()))
      const src = (newsItems.length ? newsItems : MOCK_NEWS).filter(n =>
        DEMO_HOLDINGS.some(h => n.title.toLowerCase().includes(h.sym.toLowerCase()) || n.title.toLowerCase().includes(h.name.toLowerCase()))
      )
      const display = src.length ? src : (newsItems.length?newsItems:MOCK_NEWS).slice(0,4)
      const count = size==='xl'?8:size==='lg'?5:4
      const SCOL = {positive:green,negative:red,neutral:'var(--text-faint)'}
      const ago2 = (ts:number)=>{ const d=(Date.now()/1000-ts)/3600; return d<1?`${Math.round(d*60)}m ago`:d<24?`${Math.round(d)}h ago`:`${Math.round(d/24)}d ago` }
      return (
        <div className="h-full flex flex-col">
          <div className="flex items-center justify-between mb-4 px-5 pt-5 flex-shrink-0">
            <h2 className="font-semibold text-[14px]">Portfolio News</h2>
            <div className="text-[9px] px-1.5 py-0.5 rounded" style={{background:'rgba(201,168,76,0.1)',color:'var(--gold)'}}>Holdings only</div>
          </div>
          <div className="flex flex-col flex-1 overflow-hidden mx-5 mb-5 rounded-xl" style={{border:'1px solid var(--border-dim)',background:'var(--surface)'}}>
            {display.slice(0,count).map((n,i,arr)=>(
              <a key={n.id} href={n.url} target="_blank" rel="noreferrer" className="px-4 py-3 flex items-start gap-2.5 hover:bg-white/[0.03] transition-colors" style={{borderBottom:i<arr.length-1?'1px solid var(--border-dim)':'none'}}>
                <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{background:SCOL[n.sentiment??'neutral']}}/>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] leading-snug line-clamp-2" style={{color:'var(--text)'}}>{n.title}</div>
                  <div className="text-[9px] mt-0.5" style={{color:'var(--text-faint)'}}>{n.source} · {ago2(n.publishedAt)}</div>
                </div>
              </a>
            ))}
          </div>
        </div>
      )
    }

    // ── Market Fear & Greed ─────────────────────────────────────────────────
    if (id === 'market-fear-greed') {
      const fg = FEAR_GREED
      const fgColor = fg.value>=76?red:fg.value>=56?'var(--gold)':fg.value>=46?'var(--text-dim)':fg.value>=26?'#60A5FA':red
      const fgBg = fg.value>=56?'rgba(201,168,76,0.08)':'rgba(96,165,250,0.08)'
      const trend = fg.value - fg.prev
      if (size==='md-h') return (
        <div className="card p-5 h-full flex items-center gap-0">
          <div className="flex-1 pr-5 flex flex-col items-center">
            <div className="text-[9px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Fear & Greed Index</div>
            <div className="relative w-20 h-20 mb-2">
              <svg viewBox="0 0 80 80" className="w-20 h-20 -rotate-90">
                <circle cx="40" cy="40" r="30" fill="none" stroke="var(--surface2)" strokeWidth="8"/>
                <circle cx="40" cy="40" r="30" fill="none" stroke={fgColor} strokeWidth="8"
                  strokeDasharray={`${fg.value*1.885} ${188.5}`} strokeLinecap="round" style={{transition:'stroke-dasharray 0.8s ease'}}/>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <div className="font-mono text-lg font-bold" style={{color:fgColor}}>{fg.value}</div>
              </div>
            </div>
            <div className="font-semibold text-[12px]" style={{color:fgColor}}>{fg.label}</div>
          </div>
          <div className="w-px self-stretch mx-2" style={{background:'var(--border-dim)'}}/>
          <div className="flex-1 pl-5">
            <div className="text-[9px] uppercase tracking-wide mb-3" style={{color:'var(--text-faint)'}}>Scale</div>
            {[['Extreme Fear','0–25','#60A5FA'],['Fear','26–45','#93C5FD'],['Neutral','46–55','var(--text-dim)'],['Greed','56–75','var(--gold)'],['Extreme Greed','76–100','var(--green)']].map(([l,r,c])=>(
              <div key={l} className="flex items-center gap-1.5 mb-1">
                <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{background:c as string}}/>
                <div className="text-[9px] flex-1" style={{color:'var(--text-faint)'}}>{l}</div>
                <div className="font-mono text-[8px]" style={{color:'var(--text-faint)'}}>{r}</div>
              </div>
            ))}
            <div className="text-[9px] mt-2" style={{color:trend>=0?green:red}}>{trend>=0?'▲':'▼'} {Math.abs(trend)} from last week</div>
          </div>
        </div>
      )
      return (
        <div className="card p-4 h-full flex flex-col items-center justify-center" style={{background:fgBg}}>
          <div className="text-[9px] uppercase tracking-wide mb-1" style={{color:'var(--text-faint)'}}>Fear & Greed</div>
          <div className="font-mono text-3xl font-bold mb-0.5" style={{color:fgColor}}>{fg.value}</div>
          <div className="font-semibold text-[11px] mb-1" style={{color:fgColor}}>{fg.label}</div>
          <div className="text-[9px]" style={{color:trend>=0?green:red}}>{trend>=0?'▲':'▼'}{Math.abs(trend)} vs last week</div>
        </div>
      )
    }

    // ── Market Sector Grid ──────────────────────────────────────────────────
    if (id === 'market-sector-grid') {
      const MOCK_SG = [
        {s:'Tech',pct:1.23},{s:'Fin',pct:-0.45},{s:'Health',pct:0.67},{s:'Energy',pct:2.14},
        {s:'Cons D',pct:0.89},{s:'Comm',pct:-0.23},{s:'Indus',pct:0.45},{s:'Matls',pct:1.02},
        {s:'RE',pct:-1.15},{s:'Util',pct:-0.78},{s:'Staples',pct:0.31},
      ]
      const src2 = sectors.length ? sectors.map(s=>({s:s.sector.replace('Consumer ','Cons ').replace('Communication Services','Comm').replace('Industrials','Indus').replace('Materials','Matls').replace('Real Estate','RE').replace('Utilities','Util'),pct:parseFloat(s.changesPercentage)})) : MOCK_SG
      const maxAbs2 = Math.max(...src2.map(x=>Math.abs(x.pct)),0.01)
      const isLg2 = size==='lg'
      return (
        <div className="h-full flex flex-col p-5">
          <div className="flex items-center justify-between mb-3 flex-shrink-0">
            <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>11 Sectors Today</div>
            <Link href="/market" className="text-[9px]" style={{color:'var(--gold)'}}>Details →</Link>
          </div>
          <div className="grid gap-1 flex-1" style={{gridTemplateColumns:'repeat(4,1fr)',gridAutoRows:'1fr'}}>
            {src2.map(x=>{
              const intensity=Math.min(Math.abs(x.pct)/maxAbs2,1)
              const bg=x.pct>=0?`rgba(29,185,106,${0.12+intensity*0.5})`:`rgba(232,57,77,${0.12+intensity*0.5})`
              const c=x.pct>=0?green:red
              return (
                <div key={x.s} className="rounded-md flex flex-col items-center justify-center px-1" style={{background:bg,minHeight:isLg2?44:32}}>
                  <div className="font-mono text-[8px] font-bold text-center leading-tight">{x.s}</div>
                  <div className="font-mono text-[9px] font-semibold" style={{color:c}}>{x.pct>=0?'+':''}{x.pct.toFixed(1)}%</div>
                </div>
              )
            })}
          </div>
        </div>
      )
    }

    // ── Wealth Goals ────────────────────────────────────────────────────────
    if (id === 'wealth-goals') {
      const goals = GOALS_DATA
      const isLg2 = size==='lg'
      return (
        <div className="card p-5 h-full flex flex-col">
          <div className="flex items-center justify-between mb-3 flex-shrink-0">
            <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Wealth Goals</div>
            <Link href="/wealth" className="text-[9px]" style={{color:'var(--gold)'}}>Manage →</Link>
          </div>
          <div className="flex flex-col gap-3 flex-1 justify-center">
            {goals.slice(0,isLg2?3:2).map(g=>{
              const pct=Math.min((g.current/g.target)*100,100)
              const c=pct>=80?green:pct>=50?'var(--gold)':red
              return (
                <div key={g.name}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="text-[11px] font-medium truncate">{g.name}</div>
                    <div className="font-mono text-[10px] flex-shrink-0 ml-2" style={{color:c}}>{pct.toFixed(0)}%</div>
                  </div>
                  <div className="w-full h-1.5 rounded-full overflow-hidden" style={{background:'var(--surface2)'}}>
                    <div className="h-full rounded-full transition-all" style={{width:`${pct}%`,background:c}}/>
                  </div>
                  <div className="flex items-center justify-between mt-0.5">
                    <div className="font-mono text-[9px]" style={{color:'var(--text-faint)'}}>${(g.current/1000).toFixed(0)}K</div>
                    <div className="font-mono text-[9px]" style={{color:'var(--text-faint)'}}>${(g.target/1000).toFixed(0)}K</div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )
    }

    // ── Screener Top Picks ──────────────────────────────────────────────────
    if (id === 'screener-top-picks') {
      const isLg2 = size==='lg'
      const picks = SCREENER_PICKS
      const SCOL2: Record<string,string> = { Technology:'#4F9EF0', Financials:'#C9A84C', Healthcare:'#34D399' }
      return (
        <div className="h-full flex flex-col">
          <div className="flex items-center justify-between mb-3 px-5 pt-5 flex-shrink-0">
            <h2 className="font-semibold text-[14px]">Screener Top Picks</h2>
            <Link href="/screener" className="text-[9px]" style={{color:'var(--gold)'}}>Full screener →</Link>
          </div>
          <div className="card mx-5 mb-5 overflow-hidden flex-1">
            {picks.slice(0,isLg2?5:3).map((p,i,arr)=>{
              const sc2 = p.score>=80?green:p.score>=70?'var(--gold)':'var(--text-dim)'
              return (
                <Link key={p.sym} href={`/stock/${p.sym}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/[0.03] transition-colors" style={{borderBottom:i<arr.length-1?'1px solid var(--border-dim)':'none'}}>
                  <StockLogo symbol={p.sym} size={24} rounded="rounded-lg"/>
                  <div className="flex-1 min-w-0">
                    <div className="font-mono text-[11px] font-bold" style={{color:'var(--gold)'}}>{p.sym}</div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[8px] px-1 py-0.5 rounded" style={{background:'var(--surface2)',color:SCOL2[p.sector]??'var(--text-faint)'}}>{p.sector}</span>
                      <span className="text-[9px]" style={{color:'var(--text-faint)'}}>PE {p.pe}</span>
                      <span className="text-[9px]" style={{color:'var(--text-faint)'}}>ROIC {p.roic}%</span>
                    </div>
                  </div>
                  <div className="font-mono text-[13px] font-bold flex-shrink-0" style={{color:sc2}}>{p.score}</div>
                </Link>
              )
            })}
          </div>
        </div>
      )
    }

    return null
  }

  const rowStats        = rowCompleteness()
  const availableWidgets = WIDGET_CATALOG.filter(w => !layout.find(c => c.id === w.id))

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <AppShell>
      <div className="w-full">

        {/* ── Market strip ─────────────────────────────────────────────────── */}
        <div className="grid grid-cols-4 mb-6 rounded-xl overflow-hidden"
          style={{border:'1px solid var(--border-dim)',background:'var(--surface2)'}}>
          {MARKET_STRIP.map((m,i)=>{
            const q=quotes[m.sym]; const up=(q?.changePercentage??0)>=0; const clr=q?(up?green:red):'var(--text-faint)'
            return (
              <div key={m.sym} className="px-5 py-3.5" style={{borderRight:i<3?'1px solid var(--border-dim)':'none'}}>
                <div className="text-[9px] uppercase tracking-[1.5px] mb-1.5" style={{color:'var(--text-faint)'}}>{m.label}</div>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-[15px] font-semibold">{q?(m.bond?`${q.price.toFixed(2)}%`:`$${q.price.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}`):'—'}</span>
                  {q&&<span className="font-mono text-[11px] font-semibold" style={{color:clr}}>{m.bond?`${up?'+':''}${q.change.toFixed(3)}`:`${sign(q.changePercentage)}${q.changePercentage.toFixed(2)}%`}</span>}
                </div>
              </div>
            )
          })}
        </div>

        {/* ── Header ───────────────────────────────────────────────────────── */}
        <div className="flex items-end justify-between mb-6">
          <div>
            <div className="text-[9px] uppercase tracking-[2px] mb-1 transition-colors" style={{color:isEditing?'var(--red)':'var(--gold)'}}>
              {isEditing?'Editing Layout':'Overview'}
            </div>
            <h1 className="font-serif text-3xl font-bold">Dashboard</h1>
          </div>
          <div className="flex items-center gap-2">
            {isEditing&&(
              <>
                <span className="text-[10px] mr-1" style={{color:'var(--text-faint)'}}>Presets:</span>
                {(Object.keys(PRESET_DEFS) as PresetKey[]).map(k=>(
                  <button key={k} onClick={()=>applyPreset(k)} className="px-3 py-1.5 rounded-lg text-[11px] font-medium"
                    style={{background:'var(--surface)',border:'1px solid var(--border-dim)',color:'var(--text-dim)'}}>{k}</button>
                ))}
                <button onClick={()=>saveLayout(DEFAULT_LAYOUT)} className="px-3 py-1.5 rounded-lg text-[11px]"
                  style={{background:'var(--surface)',border:'1px solid var(--border-dim)',color:'var(--text-faint)'}}>Reset</button>
              </>
            )}
            <button onClick={()=>setIsEditing(e=>!e)} className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-[12px] font-semibold transition-all"
              style={{background:isEditing?'var(--green)':'transparent',border:isEditing?'none':'1px solid rgba(212,175,55,0.4)',color:isEditing?'#000':'#C9A84C'}}
              onMouseEnter={e=>{if(!isEditing)(e.currentTarget as HTMLElement).style.background='rgba(212,175,55,0.08)'}}
              onMouseLeave={e=>{if(!isEditing)(e.currentTarget as HTMLElement).style.background='transparent'}}>
              {isEditing?<><CheckIcon/> Done</>:<><svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 2l3 3L5 14H2v-3L11 2Z"/></svg> Customize</>}
            </button>
          </div>
        </div>

        {/* ── Widget grid ───────────────────────────────────────────────────── */}
        <div className="grid grid-cols-4 gap-4" style={{gridAutoFlow:'dense', gridAutoRows:'160px'}}>
          {layout.filter(cfg => WIDGET_META[cfg.id] && SIZE_CONFIG[cfg.size]).map(cfg=>{
            const {id,size,key} = cfg
            const sc        = SIZE_CONFIG[size] ?? SIZE_CONFIG['sm']
            const meta      = WIDGET_META[id]
            const isDragging  = draggingId===key
            const isDropZone  = dragOverId===key && !isDragging
            return (
              <div key={key} style={{
                gridColumn:`span ${sc.cols}`, gridRow:`span ${sc.rows}`,
                position:'relative',
                opacity: isDragging ? 0.3 : 1,
                transform: isDragging ? 'scale(0.97)' : isDropZone ? 'scale(1.015)' : 'scale(1)',
                outline: isDropZone ? '2px solid var(--gold)' : isEditing ? '1px solid var(--border-dim)' : 'none',
                outlineOffset: isDropZone ? 4 : 2,
                borderRadius: 14,
                transition: 'opacity 0.2s ease, transform 0.2s ease, outline 0.15s ease',
                zIndex: isDragging ? 10 : isDropZone ? 5 : 1,
              }}
                onDragOver={e=>handleDragOver(e,key)}
                onDragLeave={()=>setDragOverId(null)}
                onDrop={()=>handleDrop(key)}>

                {/* Drag overlay — covers content in edit mode so any part of the widget is draggable */}
                {isEditing && (
                  <div
                    className="absolute inset-0 z-[8] rounded-xl"
                    style={{cursor:'grab'}}
                    draggable={true}
                    onDragStart={e=>{e.stopPropagation();handleDragStart(key)}}
                    onDragEnd={e=>{e.stopPropagation();handleDragEnd()}}
                  />
                )}

                {/* Grip indicator + remove button */}
                {isEditing&&(
                  <>
                    <div className="absolute top-2 left-2 z-20 w-6 h-6 flex items-center justify-center rounded-md pointer-events-none"
                      style={{background:'var(--surface)',border:'1px solid var(--border-dim)',color:'var(--text-faint)',transition:'opacity 0.2s'}}>
                      <GripIcon/>
                    </div>
                    <button onClick={e=>{e.stopPropagation();removeWidget(key)}}
                      className="absolute top-2 right-2 z-20 w-5 h-5 flex items-center justify-center rounded-full text-[13px] font-bold leading-none transition-transform hover:scale-110 active:scale-95"
                      style={{background:'var(--red)',color:'#fff',boxShadow:'0 2px 8px rgba(0,0,0,0.3)'}}>×</button>
                  </>
                )}

                {/* Content — clipped to cell so no overflow gaps between rows */}
                <div style={{height:'100%', overflow:'hidden', borderRadius:12}}
                  className="widget-hover-shell">
                  {renderWidget(cfg)}
                </div>

                {/* Size picker pill — only if widget has multiple sizes, shown when editing */}
                {isEditing && meta?.sizes && meta.sizes.length > 1 && (
                  <div className="absolute left-0 right-0 z-30 flex justify-center"
                    style={{bottom:0, transform:'translateY(calc(100% + 6px))'}}>
                    <div className="flex items-center gap-1 px-2 py-1.5 rounded-xl"
                      style={{background:'var(--surface)',border:'1px solid var(--border-dim)',boxShadow:'0 8px 28px rgba(0,0,0,0.5)',whiteSpace:'nowrap'}}>
                      {meta.sizes.map(s=>(
                        <button key={s} onClick={e=>{e.stopPropagation();resizeWidget(key,s)}}
                          title={SIZE_CONFIG[s].tip}
                          className="flex flex-col items-center gap-1 px-2 py-1.5 rounded-lg transition-all"
                          style={{background:size===s?'rgba(201,168,76,0.12)':'transparent'}}>
                          <SizeThumb size={s} active={size===s}/>
                          <span className="text-[8px] font-mono uppercase tracking-wide leading-none"
                            style={{color:size===s?'var(--gold)':'var(--text-faint)'}}>
                            {SIZE_CONFIG[s].label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* ── Row completeness bar (edit mode) ─────────────────────────────── */}
        {isEditing && rowStats.length > 0 && (
          <div className="mt-4 mb-2 flex items-center gap-2 flex-wrap">
            <span className="text-[9px] uppercase tracking-widest" style={{color:'var(--text-faint)'}}>Row fill</span>
            {rowStats.map((r, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="flex gap-0.5">
                  {Array.from({length: 4}).map((_, ci) => (
                    <div key={ci} className="w-4 h-2 rounded-sm" style={{
                      background: ci < r.used
                        ? (r.free === 0 ? 'var(--green)' : r.free === 1 ? 'var(--gold)' : 'var(--red)')
                        : 'var(--surface2)',
                    }}/>
                  ))}
                </div>
                {r.free > 0 && <span className="text-[8px] font-mono" style={{color:'var(--text-faint)'}}>{r.free} open</span>}
              </div>
            ))}
            {rowStats[rowStats.length-1]?.free > 0 && (
              <button onClick={fillLastRow} className="text-[9px] px-2 py-0.5 rounded" style={{background:'rgba(201,168,76,0.12)',color:'var(--gold)',border:'1px solid rgba(201,168,76,0.25)'}}>
                Fill row →
              </button>
            )}
          </div>
        )}

        {/* ── Widget library (edit mode) ────────────────────────────────────── */}
        {isEditing&&(
          <div className="mt-6 rounded-2xl" style={{border:'1px solid var(--border-dim)',background:'var(--surface2)',overflow:'hidden'}}>

            {/* ── Top bar: presets + row templates ─────────────────────────── */}
            <div className="px-6 pt-5 pb-4" style={{borderBottom:'1px solid var(--border-dim)'}}>
              <div className="flex items-start justify-between gap-6 mb-4">
                <div>
                  <div className="text-[9px] uppercase tracking-[2px] mb-0.5" style={{color:'var(--gold)'}}>Widget Library</div>
                  <div className="text-[12px]" style={{color:'var(--text-faint)'}}>
                    {availableWidgets.length} available · click to add to dashboard
                  </div>
                </div>
                {/* System presets */}
                <div className="flex items-start gap-2 flex-shrink-0">
                  <span className="text-[9px] uppercase tracking-wide mt-1.5 mr-1" style={{color:'var(--text-faint)'}}>Presets</span>
                  {(Object.keys(PRESET_DEFS) as PresetKey[]).map(k=>(
                    <button key={k} onClick={()=>applyPreset(k)}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all hover:opacity-80"
                      style={{background:'var(--surface)',border:'1px solid var(--border-dim)',color:'var(--gold)'}}>
                      {k}
                    </button>
                  ))}
                  <button onClick={()=>saveLayout(DEFAULT_LAYOUT)}
                    className="px-3 py-1.5 rounded-lg text-[11px] transition-all hover:opacity-80"
                    style={{background:'var(--surface)',border:'1px solid var(--border-dim)',color:'var(--text-faint)'}}>
                    Reset
                  </button>
                </div>
              </div>

              {/* Custom named preset slots */}
              <div className="flex items-center gap-3">
                <span className="text-[9px] uppercase tracking-wide flex-shrink-0" style={{color:'var(--text-faint)'}}>My Presets</span>
                {([0,1,2] as const).map(slot => {
                  const p = customPresets[slot]
                  const isSaving = savingSlot === slot
                  return (
                    <div key={slot} className="flex items-center gap-1.5">
                      {isSaving ? (
                        <div className="flex items-center gap-1.5 rounded-lg px-2 py-1" style={{background:'var(--surface)',border:'1px solid var(--gold)'}}>
                          <input autoFocus value={slotNameInput} onChange={e=>setSlotNameInput(e.target.value)}
                            onKeyDown={e=>{if(e.key==='Enter'&&slotNameInput.trim())saveCustomPreset(slot,slotNameInput.trim());if(e.key==='Escape'){setSavingSlot(null);setSlotNameInput('')}}}
                            className="bg-transparent outline-none font-mono text-[11px] w-24" style={{color:'var(--gold)'}}
                            placeholder="Name this preset…"/>
                          <button onClick={()=>slotNameInput.trim()&&saveCustomPreset(slot,slotNameInput.trim())}
                            className="text-[11px] font-bold" style={{color:'var(--green)'}}>✓</button>
                          <button onClick={()=>{setSavingSlot(null);setSlotNameInput('')}}
                            className="text-[11px]" style={{color:'var(--text-faint)'}}>✕</button>
                        </div>
                      ) : p ? (
                        <div className="flex items-center gap-1 rounded-lg px-2 py-1 group" style={{background:'var(--surface)',border:'1px solid var(--border-dim)'}}>
                          <button onClick={()=>loadCustomPreset(slot)} className="font-mono text-[11px] font-semibold transition-colors hover:text-white" style={{color:'var(--gold)'}}>{p.name}</button>
                          <span className="text-[9px] mx-0.5" style={{color:'var(--border-dim)'}}>·</span>
                          <button onClick={()=>{setSavingSlot(slot);setSlotNameInput(p.name)}} className="text-[9px] transition-opacity opacity-0 group-hover:opacity-100" style={{color:'var(--text-faint)'}}>edit</button>
                          <button onClick={()=>deleteCustomPreset(slot)} className="text-[10px] transition-opacity opacity-0 group-hover:opacity-100 ml-0.5" style={{color:'var(--red)'}}>✕</button>
                        </div>
                      ) : (
                        <button onClick={()=>{setSavingSlot(slot);setSlotNameInput('')}}
                          className="flex items-center gap-1 rounded-lg px-2.5 py-1 transition-all hover:border-white/20"
                          style={{background:'transparent',border:'1px dashed var(--border-dim)',color:'var(--text-faint)'}}>
                          <span className="text-[13px] leading-none">+</span>
                          <span className="text-[10px]">Save current</span>
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* ── Row templates ──────────────────────────────────────────────── */}
            <div className="px-6 py-4" style={{borderBottom:'1px solid var(--border-dim)',background:'rgba(0,0,0,0.15)'}}>
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-[9px] uppercase tracking-wide flex-shrink-0" style={{color:'var(--text-faint)'}}>Row Templates</span>
                {ROW_TEMPLATES.map(t=>(
                  <button key={t.label} onClick={()=>addRowTemplate(t.pattern.filter(Boolean) as WidgetSize[])}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all hover:border-white/20"
                    style={{background:'var(--surface)',border:'1px solid var(--border-dim)'}}>
                    <div className="flex items-center gap-0.5">
                      {(t.pattern.filter(Boolean) as WidgetSize[]).map((s,i)=>(
                        <SizeThumb key={i} size={s} active={false}/>
                      ))}
                    </div>
                    <span className="text-[10px] font-medium">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* ── Category tabs + difficulty filter ──────────────────────────── */}
            <div className="flex items-center justify-between px-6 pt-4 pb-3" style={{borderBottom:'1px solid var(--border-dim)'}}>
              {/* Category tabs */}
              <div className="flex items-center gap-1 flex-wrap">
                {LIB_TABS.map(tab=>{
                  const count = tab==='All'
                    ? availableWidgets.length
                    : availableWidgets.filter(w=>WIDGET_CATEGORY[w.id]===tab).length
                  const active = libTab===tab
                  return (
                    <button key={tab} onClick={()=>setLibTab(tab)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all"
                      style={{
                        background: active ? 'var(--gold)' : 'transparent',
                        color: active ? '#000' : 'var(--text-faint)',
                        border: active ? 'none' : '1px solid transparent',
                      }}>
                      {tab}
                      {count > 0 && (
                        <span className="text-[9px] font-mono rounded-full px-1.5 py-0.5 leading-none"
                          style={{background: active ? 'rgba(0,0,0,0.2)' : 'var(--surface2)', color: active ? '#000' : 'var(--text-faint)'}}>
                          {count}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
              {/* Difficulty filter */}
              <div className="flex items-center gap-1">
                {['All','Beginner','Intermediate','Expert'].map(d=>(
                  <button key={d} onClick={()=>setLibDiff(d)}
                    className="px-2.5 py-1 rounded-md text-[10px] font-medium transition-all"
                    style={{
                      background: libDiff===d ? 'var(--surface)' : 'transparent',
                      color: libDiff===d ? 'var(--text)' : 'var(--text-faint)',
                      border: libDiff===d ? '1px solid var(--border-dim)' : '1px solid transparent',
                    }}>
                    {d}
                  </button>
                ))}
              </div>
            </div>

            {/* ── Widget grid ─────────────────────────────────────────────────── */}
            <div className="p-5">
              {(()=>{
                const filtered = availableWidgets.filter(w =>
                  (libTab==='All' || WIDGET_CATEGORY[w.id]===libTab) &&
                  (libDiff==='All' || w.level===libDiff)
                )
                const LEVEL_COLOR: Record<string,string> = { Beginner:'var(--green)', Intermediate:'var(--gold)', Expert:'var(--red)' }
                if (!filtered.length) return (
                  <div className="text-center py-12">
                    <div className="text-2xl mb-2 opacity-30">◎</div>
                    <div className="text-[13px] font-semibold mb-1">
                      {availableWidgets.length===0 ? 'Dashboard complete' : 'No widgets match this filter'}
                    </div>
                    <div className="text-[11px]" style={{color:'var(--text-faint)'}}>
                      {availableWidgets.length===0 ? 'Remove a widget to make room.' : 'Try a different category or difficulty.'}
                    </div>
                  </div>
                )
                return (
                  <div className="grid grid-cols-4 gap-3">
                    {filtered.map(w=>(
                      <button key={w.id} onClick={()=>addWidget(w.id)}
                        className="card p-4 text-left group relative overflow-hidden"
                        style={{transition:'transform 0.15s ease, box-shadow 0.15s ease', animation:'fadeSlideIn 0.2s ease both'}}
                        onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.transform='translateY(-2px)';(e.currentTarget as HTMLElement).style.boxShadow='0 8px 24px rgba(0,0,0,0.35)'}}
                        onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.transform='';(e.currentTarget as HTMLElement).style.boxShadow=''}}>
                        {/* Category stripe */}
                        <div className="absolute top-0 left-0 right-0 h-0.5 opacity-60" style={{background:LEVEL_COLOR[w.level]}}/>
                        <div className="flex items-start justify-between mb-1.5">
                          <div className="text-[12px] font-semibold pr-2 leading-snug">{w.label}</div>
                          <div className="w-5 h-5 rounded-full flex items-center justify-center text-[14px] font-bold flex-shrink-0 transition-transform group-hover:scale-125"
                            style={{background:'rgba(29,185,106,0.12)',color:green}}>+</div>
                        </div>
                        <div className="text-[10px] leading-relaxed mb-2.5" style={{color:'var(--text-faint)'}}>{w.desc}</div>
                        <div className="flex items-center gap-1.5 flex-wrap mb-2">
                          {w.sizes.map(s=>(
                            <div key={s} title={SIZE_CONFIG[s].tip}>
                              <SizeThumb size={s} active={s===w.defaultSize}/>
                            </div>
                          ))}
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] px-1.5 py-0.5 rounded-md font-mono"
                            style={{background:'var(--surface2)',color:LEVEL_COLOR[w.level]}}>{w.level}</span>
                          <span className="text-[9px]" style={{color:'var(--text-faint)'}}>{WIDGET_CATEGORY[w.id]}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )
              })()}
            </div>
          </div>
        )}

      </div>
    </AppShell>
  )
}

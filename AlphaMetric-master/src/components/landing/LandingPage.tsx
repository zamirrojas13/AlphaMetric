'use client'
import Link from 'next/link'
import { useState, useEffect } from 'react'

const TICKER_SYMBOLS = ['AAPL','NVDA','MSFT','TSLA','AMZN','GOOGL','META','JPM','V','NFLX','AMD','PLTR']
type TickerItem = { symbol: string; price: string; pct: string; up: boolean }
const FALLBACK_TICKERS: TickerItem[] = [
  { symbol: 'AAPL',  price: '213.49', pct: '+0.58%', up: true  },
  { symbol: 'NVDA',  price: '924.79', pct: '+2.02%', up: true  },
  { symbol: 'MSFT',  price: '415.32', pct: '+0.94%', up: true  },
  { symbol: 'TSLA',  price: '177.82', pct: '-2.27%', up: false },
  { symbol: 'AMZN',  price: '189.55', pct: '+1.28%', up: true  },
  { symbol: 'GOOGL', price: '174.91', pct: '+0.60%', up: true  },
  { symbol: 'META',  price: '512.34', pct: '+1.43%', up: true  },
  { symbol: 'JPM',   price: '201.87', pct: '-0.66%', up: false },
  { symbol: 'V',     price: '279.40', pct: '+0.33%', up: true  },
  { symbol: 'NFLX',  price: '638.12', pct: '+1.87%', up: true  },
  { symbol: 'AMD',   price: '162.55', pct: '-1.94%', up: false },
  { symbol: 'PLTR',  price: '24.87',  pct: '+2.60%', up: true  },
]

type FeatureId = 'dashboard' | 'portfolio' | 'watchlist' | 'wealth' | 'compare' | 'market' | 'screener' | 'dcf' | 'ai'

// shared palette
const G = '#D9B26A', GR = '#4ade80', RD = '#f87171'
const FA = 'rgba(255,255,255,0.28)', DM = 'rgba(255,255,255,0.55)'
const BD = 'rgba(255,255,255,0.08)', S2 = 'rgba(255,255,255,0.05)'
const CB = 'rgba(255,255,255,0.04)'

const Logo = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 268 64" fill="none" style={{ height: 40, width: 'auto' }}>
    <path d="M10 54 L30 10 L34 10 L54 54 L46 54 L42.6 46 L21.4 46 L18 54 Z M24.6 39 L39.4 39 L32 22 Z" fill="#FBFAF6"/>
    <rect x="25.5" y="36" width="3.6" height="6" fill="#D9B26A"/>
    <rect x="30.2" y="32" width="3.6" height="10" fill="#D9B26A"/>
    <rect x="34.9" y="27" width="3.6" height="15" fill="#D9B26A"/>
    <path d="M22 31 L31 26 L40 22 L50 16" stroke="#D9B26A" strokeWidth="2.4" strokeLinecap="round" fill="none"/>
    <path d="M46 14 L51 15.5 L49.5 20.5" stroke="#D9B26A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    <text x="74" y="42" fontFamily="Inter Tight, Inter, sans-serif" fontSize="28" fontWeight="700" fill="#FBFAF6" letterSpacing="-0.5">
      Alpha<tspan fontWeight="400" fill="#D9B26A">Metric</tspan>
    </text>
  </svg>
)

function LB({ sym }: { sym: string }) {
  return (
    <div style={{ width: 24, height: 24, borderRadius: 5, background: 'rgba(217,178,106,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <span style={{ fontFamily: 'monospace', fontSize: 7, fontWeight: 700, color: G }}>{sym.slice(0, 3)}</span>
    </div>
  )
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
function PreviewDashboard() {
  return (
    <div className="space-y-2 text-white text-[11px]">
      {/* Market strip */}
      <div className="grid grid-cols-4 rounded-xl overflow-hidden" style={{ border: `1px solid ${BD}`, background: S2 }}>
        {[
          { l: 'S&P 500',  v: '$5,234.18',  p: '+0.82%', up: true  },
          { l: 'NASDAQ',   v: '$16,429.32', p: '+1.12%', up: true  },
          { l: 'DJIA',     v: '$38,892.80', p: '-0.24%', up: false },
          { l: '10Y Bond', v: '4.52%',      p: '+0.012', up: true  },
        ].map((m, i) => (
          <div key={m.l} className="px-3 py-2.5" style={{ borderRight: i < 3 ? `1px solid ${BD}` : 'none' }}>
            <div className="text-[7px] uppercase tracking-widest mb-1" style={{ color: FA }}>{m.l}</div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-[12px] font-semibold">{m.v}</span>
              <span className="font-mono text-[10px] font-semibold" style={{ color: m.up ? GR : RD }}>{m.p}</span>
            </div>
          </div>
        ))}
      </div>
      {/* Header */}
      <div className="pt-1">
        <div className="text-[7px] uppercase tracking-[2px] mb-0.5" style={{ color: G }}>Overview</div>
        <div className="font-serif text-[20px] font-bold">Dashboard</div>
      </div>
      {/* Stats row 1 */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { l: 'Portfolio Value', v: '$84,320',  s: '+ $10,000 cash', c: 'white' },
          { l: "Today's Gain",   v: '+$1,243',  s: '+1.50%',          c: GR },
          { l: 'Total Return',   v: '+$12,840', s: 'all time',        c: GR },
          { l: 'Total Return %', v: '+17.96%',  s: 'vs cost basis',   c: GR },
        ].map(s => (
          <div key={s.l} className="rounded-xl p-3" style={{ background: CB, border: `1px solid ${BD}` }}>
            <div className="text-[7px] uppercase tracking-wide mb-1.5" style={{ color: FA }}>{s.l}</div>
            <div className="font-mono text-[14px] font-semibold mb-0.5" style={{ color: s.c }}>{s.v}</div>
            <div className="text-[9px]" style={{ color: FA }}>{s.s}</div>
          </div>
        ))}
      </div>
      {/* Stats row 2 */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { l: 'Beta',      v: '1.24',    s: 'portfolio weighted', c: G     },
          { l: 'Alpha YTD', v: '+3.2%',   s: 'vs SPY YTD',        c: GR    },
          { l: 'Positions', v: '8',       s: 'open holdings',     c: 'white' },
          { l: 'Cash',      v: '$10,000', s: '10.6% of total',    c: 'white' },
        ].map(s => (
          <div key={s.l} className="rounded-xl p-3" style={{ background: CB, border: `1px solid ${BD}` }}>
            <div className="text-[7px] uppercase tracking-wide mb-1.5" style={{ color: FA }}>{s.l}</div>
            <div className="font-mono text-[14px] font-semibold mb-0.5" style={{ color: s.c }}>{s.v}</div>
            <div className="text-[9px]" style={{ color: FA }}>{s.s}</div>
          </div>
        ))}
      </div>
      {/* Main 4-col grid */}
      <div className="grid grid-cols-4 gap-2">
        {/* Market Pulse 2-col */}
        <div className="col-span-2 rounded-xl overflow-hidden" style={{ background: CB, border: `1px solid ${BD}` }}>
          <div className="flex items-center justify-between px-3 py-2" style={{ borderBottom: `1px solid ${BD}` }}>
            <span className="font-semibold">Market Pulse</span>
            <span style={{ color: G }}>View all →</span>
          </div>
          <div className="grid grid-cols-4 px-3 py-1.5 text-[7px] uppercase tracking-wide font-semibold" style={{ background: S2, color: FA, borderBottom: `1px solid ${BD}` }}>
            <span>Symbol</span><span className="text-right">Price</span><span className="text-right">Change</span><span className="text-right">% Chg</span>
          </div>
          {[
            { s: 'AAPL',  p: '$213.49', c: '+$1.23',  pc: '+0.58%', up: true  },
            { s: 'NVDA',  p: '$924.79', c: '+$18.35', pc: '+2.02%', up: true  },
            { s: 'MSFT',  p: '$415.32', c: '+$3.88',  pc: '+0.94%', up: true  },
            { s: 'TSLA',  p: '$177.82', c: '-$4.12',  pc: '-2.27%', up: false },
            { s: 'META',  p: '$512.34', c: '+$7.22',  pc: '+1.43%', up: true  },
            { s: 'AMZN',  p: '$189.55', c: '+$2.40',  pc: '+1.28%', up: true  },
            { s: 'GOOGL', p: '$174.91', c: '+$1.05',  pc: '+0.60%', up: true  },
            { s: 'JPM',   p: '$201.87', c: '-$1.34',  pc: '-0.66%', up: false },
          ].map((r, i, a) => (
            <div key={r.s} className="grid grid-cols-4 px-3 py-2 items-center" style={{ borderBottom: i < a.length - 1 ? `1px solid ${BD}` : 'none' }}>
              <div className="flex items-center gap-1.5">
                <LB sym={r.s} />
                <span className="font-mono text-[10px] font-semibold" style={{ color: G }}>{r.s}</span>
              </div>
              <span className="text-right font-mono text-[10px]">{r.p}</span>
              <span className="text-right font-mono text-[10px]" style={{ color: r.up ? GR : RD }}>{r.c}</span>
              <span className="text-right font-mono text-[10px] font-semibold" style={{ color: r.up ? GR : RD }}>{r.pc}</span>
            </div>
          ))}
        </div>
        {/* Donut */}
        <div className="rounded-xl p-3" style={{ background: CB, border: `1px solid ${BD}` }}>
          <div className="font-semibold mb-2">Portfolio Allocation</div>
          <div className="flex justify-center mb-2">
            <svg viewBox="0 0 100 100" width="88" height="88">
              <circle cx="50" cy="50" r="36" fill="none" stroke={G}        strokeWidth="14" strokeDasharray="57 169" strokeDashoffset="0"/>
              <circle cx="50" cy="50" r="36" fill="none" stroke="#60a5fa"   strokeWidth="14" strokeDasharray="34 192" strokeDashoffset="-57"/>
              <circle cx="50" cy="50" r="36" fill="none" stroke={GR}        strokeWidth="14" strokeDasharray="31 195" strokeDashoffset="-91"/>
              <circle cx="50" cy="50" r="36" fill="none" stroke={RD}        strokeWidth="14" strokeDasharray="25 201" strokeDashoffset="-122"/>
              <circle cx="50" cy="50" r="36" fill="none" stroke="#a78bfa"   strokeWidth="14" strokeDasharray="24 202" strokeDashoffset="-147"/>
              <text x="50" y="53" textAnchor="middle" fill="white" fontSize="9" fontWeight="700">$94.3K</text>
            </svg>
          </div>
          <div className="grid grid-cols-2 gap-1">
            {[{ n:'AAPL',c:G},{n:'NVDA',c:'#60a5fa'},{n:'MSFT',c:GR},{n:'TSLA',c:RD},{n:'META',c:'#a78bfa'},{n:'Cash',c:'#64748b'}].map((d,i)=>['22.6%','19.6%','17.6%','9.4%','10.9%','10.6%'].map((pct,j)=>i===j?(
              <div key={d.n} className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: d.c }}/>
                <span className="font-mono text-[9px]" style={{ color: DM }}>{d.n}</span>
                <span className="font-mono text-[9px] ml-auto" style={{ color: FA }}>{pct}</span>
              </div>
            ):null))}
          </div>
        </div>
        {/* Research Tools */}
        <div className="rounded-xl overflow-hidden" style={{ background: CB, border: `1px solid ${BD}` }}>
          <div className="px-3 py-2 font-semibold" style={{ borderBottom: `1px solid ${BD}` }}>Research Tools</div>
          {['Stock Screener','AI Reports','DCF Calculator','Wealth Planner','Market Overview'].map(t => (
            <div key={t} className="flex items-center gap-2 px-3 py-2.5" style={{ borderBottom: `1px solid ${BD}` }}>
              <div className="w-6 h-6 rounded-md flex-shrink-0" style={{ background: S2 }}/>
              <span style={{ color: DM }}>{t}</span>
              <span className="ml-auto" style={{ color: G }}>→</span>
            </div>
          ))}
        </div>
      </div>
      {/* Movers */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { title: 'Daily Winners',    clr: GR, bg: 'rgba(74,222,128,0.06)',  lbl: '▲ Top 3 Today',     rows:[{s:'NVDA',p:'$924.79',v:'+2.02%'},{s:'META',p:'$512.34',v:'+1.43%'},{s:'AMZN',p:'$189.55',v:'+1.28%'}] },
          { title: 'Daily Losers',     clr: RD, bg: 'rgba(248,113,113,0.06)', lbl: '▼ Bottom 3 Today',  rows:[{s:'TSLA',p:'$177.82',v:'-2.27%'},{s:'AMD', p:'$162.55',v:'-1.94%'},{s:'JPM', p:'$201.87',v:'-0.66%'}] },
          { title: 'All-Time Winners', clr: GR, bg: 'rgba(74,222,128,0.06)',  lbl: '▲ Top 3 All Time',  rows:[{s:'NVDA',p:'+$8,626',v:'+87.4%'},{s:'AAPL',p:'+$5,427',v:'+34.2%'},{s:'MSFT',p:'+$3,085',v:'+22.7%'}] },
          { title: 'All-Time Losers',  clr: RD, bg: 'rgba(248,113,113,0.06)', lbl: '▼ Bottom 3 All',   rows:[{s:'TSLA',p:'-$1,982',v:'-18.3%'},{s:'JPM', p:'+$913',  v:'+14.8%'},{s:'AMZN',p:'+$919',  v:'+19.3%'}] },
        ].map(sec => (
          <div key={sec.title} className="rounded-xl overflow-hidden" style={{ background: CB, border: `1px solid ${BD}` }}>
            <div className="px-3 py-2 font-semibold">{sec.title}</div>
            <div className="px-3 py-1 text-[7px] uppercase tracking-wide font-semibold" style={{ background: sec.bg, borderTop: `1px solid ${BD}`, borderBottom: `1px solid ${BD}`, color: sec.clr }}>{sec.lbl}</div>
            {sec.rows.map((r, i) => (
              <div key={r.s} className="flex items-center gap-2 px-3 py-2" style={{ borderBottom: i < 2 ? `1px solid ${BD}` : 'none' }}>
                <LB sym={r.s} />
                <span className="font-mono text-[10px] font-semibold flex-1" style={{ color: G }}>{r.s}</span>
                <span className="font-mono text-[9px]" style={{ color: DM }}>{r.p}</span>
                <span className="font-mono text-[10px] font-semibold" style={{ color: sec.clr }}>{r.v}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      {/* AI Analysis card */}
      <div className="rounded-xl overflow-hidden" style={{ background: CB, border: `1px solid ${BD}` }}>
        <div className="flex items-center justify-between px-4 py-3" style={{ background: 'linear-gradient(90deg,rgba(217,178,106,0.07) 0%,transparent 60%)', borderBottom: `1px solid ${BD}` }}>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'rgba(217,178,106,0.2)' }}>
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke={G} strokeWidth="2" strokeLinecap="round"><path d="M8 1v3M8 12v3M1 8h3M12 8h3M3.05 3.05l2.12 2.12M10.83 10.83l2.12 2.12M10.83 5.17l2.12-2.12M3.05 12.95l2.12-2.12"/></svg>
            </div>
            <div>
              <div className="font-semibold text-[12px]">AI Portfolio Analysis</div>
              <div className="text-[9px]" style={{ color: FA }}>Powered by Claude · not financial advice</div>
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-lg text-[11px] font-semibold" style={{ background: G, color: '#000' }}>Generate Analysis →</div>
        </div>
        <div className="px-4 py-5 text-center text-[11px]" style={{ color: FA }}>Get a detailed professional breakdown — weighting, risk, growth potential, sector exposure, and more.</div>
      </div>
    </div>
  )
}

// ─── PORTFOLIO ────────────────────────────────────────────────────────────────
function PreviewPortfolio() {
  const rows = [
    { s:'AAPL', n:'Apple Inc.',     sh:100, avg:159.22, p:213.49, val:21349, gain: 5427, gp: 34.2, dp:  0.58, pct:25.3 },
    { s:'NVDA', n:'NVIDIA Corp.',   sh:20,  avg:493.50, p:924.79, val:18496, gain: 8626, gp: 87.4, dp:  2.02, pct:21.9 },
    { s:'MSFT', n:'Microsoft',      sh:40,  avg:338.11, p:415.32, val:16613, gain: 3085, gp: 22.7, dp:  0.94, pct:19.7 },
    { s:'TSLA', n:'Tesla Inc.',     sh:50,  avg:217.45, p:177.82, val: 8891, gain:-1982, gp:-18.3, dp: -2.27, pct:10.5 },
    { s:'META', n:'Meta Platforms', sh:20,  avg:315.30, p:512.34, val:10247, gain: 3941, gp: 62.5, dp:  1.43, pct:12.1 },
    { s:'AMZN', n:'Amazon',         sh:30,  avg:158.90, p:189.55, val: 5687, gain:  919, gp: 19.3, dp:  1.28, pct: 6.7 },
    { s:'GOOGL',n:'Alphabet',       sh:60,  avg:142.00, p:174.91, val:10495, gain: 1975, gp: 23.2, dp:  0.60, pct:12.4 },
    { s:'JPM',  n:'JPMorgan',       sh:35,  avg:175.80, p:201.87, val: 7065, gain:  913, gp: 14.8, dp: -0.66, pct: 8.4 },
  ]
  return (
    <div className="space-y-2 text-white text-[11px]">
      <div className="flex items-end justify-between">
        <div>
          <div className="text-[7px] uppercase tracking-[2px] mb-0.5" style={{ color: G }}>Investments</div>
          <div className="font-serif text-[20px] font-bold">My Portfolio</div>
        </div>
        <div className="flex rounded-xl overflow-hidden" style={{ border: `1px solid ${BD}`, background: S2 }}>
          {['Demo','Link Brokerage','Manual Entry'].map((m,i)=>(
            <div key={m} className="px-3 py-1.5 text-[10px] font-medium" style={{ background: i===0?G:'transparent', color: i===0?'#000':DM }}>{m}</div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[
          { l:'Portfolio Value',v:'$84,320', s:'8 positions',c:'white'},
          { l:"Today's Gain",  v:'+$1,243', s:'+1.50%',     c:GR    },
          { l:'Total Return',  v:'+$22,904',s:'all time',   c:GR    },
          { l:'Return %',      v:'+21.33%', s:'vs cost',    c:GR    },
        ].map(s=>(
          <div key={s.l} className="rounded-xl p-3" style={{ background: CB, border:`1px solid ${BD}` }}>
            <div className="text-[7px] uppercase tracking-wide mb-1.5" style={{ color: FA }}>{s.l}</div>
            <div className="font-mono text-[14px] font-semibold mb-0.5" style={{ color: s.c }}>{s.v}</div>
            <div className="text-[9px]" style={{ color: s.c!=='white'?s.c:FA }}>{s.s}</div>
          </div>
        ))}
      </div>
      <div className="rounded-xl overflow-hidden" style={{ background: CB, border:`1px solid ${BD}` }}>
        <div className="flex items-center justify-between px-3 py-2" style={{ borderBottom:`1px solid ${BD}` }}>
          <div className="font-semibold">Holdings <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded" style={{ background:'rgba(217,178,106,0.12)',color:G }}>Demo</span></div>
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg" style={{ background:S2, border:`1px solid ${BD}`, color:DM }}>
            <svg width="9" height="9" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><rect x="1" y="3" width="14" height="2" rx="1"/><rect x="1" y="7" width="14" height="2" rx="1"/><rect x="1" y="11" width="14" height="2" rx="1"/></svg>
            <span className="text-[9px]">Columns</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr style={{ background:S2, borderBottom:`1px solid ${BD}` }}>
                {['Position','Shares','Avg Price','Cur Price','% Portfolio','USD Value','Day Chg','Gain/Loss $','Gain/Loss %'].map((h,i)=>(
                  <th key={h} className={`px-2 py-2 text-[7px] uppercase tracking-wide font-semibold whitespace-nowrap ${i>0?'text-right':'text-left'}`} style={{ color:i===7?G:FA }}>{h}{i===7?' ↓':''}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r,i)=>(
                <tr key={r.s} style={{ borderBottom:i<rows.length-1?`1px solid ${BD}`:'none', background:i%2?'rgba(255,255,255,0.01)':'transparent' }}>
                  <td className="px-2 py-2.5 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <LB sym={r.s}/>
                      <div>
                        <div className="font-mono text-[10px] font-semibold" style={{ color:G }}>{r.s}</div>
                        <div className="text-[8px]" style={{ color:FA }}>{r.n}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono text-[10px]">{r.sh}</td>
                  <td className="px-2 py-2.5 text-right font-mono text-[10px]">${r.avg.toFixed(2)}</td>
                  <td className="px-2 py-2.5 text-right font-mono text-[10px]">${r.p.toFixed(2)}</td>
                  <td className="px-2 py-2.5 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      <div className="w-8 h-1 rounded-full overflow-hidden" style={{ background:S2 }}>
                        <div className="h-full rounded-full" style={{ width:`${Math.min(r.pct/30*100,100)}%`, background:G }}/>
                      </div>
                      <span className="font-mono text-[10px]">{r.pct}%</span>
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono text-[10px] font-semibold">${r.val.toLocaleString()}</td>
                  <td className="px-2 py-2.5 text-right">
                    <div className="font-mono text-[9px] font-semibold" style={{ color:r.dp>=0?GR:RD }}>{r.dp>=0?'+':''}{r.dp.toFixed(2)}%</div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono text-[10px] font-semibold" style={{ color:r.gain>=0?GR:RD }}>{r.gain>=0?'+':'-'}${Math.abs(r.gain).toLocaleString()}</td>
                  <td className="px-2 py-2.5 text-right font-mono text-[10px] font-semibold" style={{ color:r.gp>=0?GR:RD }}>{r.gp>=0?'+':''}{r.gp.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ─── WATCHLIST ────────────────────────────────────────────────────────────────
function PreviewWatchlist() {
  const rows = [
    { s:'AAPL', n:'Apple Inc.',     p:213.49, pct: 0.58, chg: 1.23, pe:28.4, cap:'$3.31T', planned:5000,  target:200.00, dist: 6.7  },
    { s:'NVDA', n:'NVIDIA Corp.',   p:924.79, pct: 2.02, chg:18.35, pe:65.2, cap:'$2.27T', planned:2500,  target:850.00, dist:-8.8  },
    { s:'MSFT', n:'Microsoft',      p:415.32, pct: 0.94, chg: 3.88, pe:32.1, cap:'$3.08T', planned:3000,  target:null,   dist:null  },
    { s:'TSLA', n:'Tesla Inc.',     p:177.82, pct:-2.27, chg:-4.12, pe:52.8, cap:'$568B',  planned:null,  target:160.00, dist:11.1  },
    { s:'META', n:'Meta Platforms', p:512.34, pct: 1.43, chg: 7.22, pe:24.8, cap:'$1.31T', planned:1500,  target:null,   dist:null  },
    { s:'AMD',  n:'AMD Inc.',       p:162.55, pct:-1.94, chg:-3.21, pe:48.3, cap:'$263B',  planned:2000,  target:150.00, dist: 8.4  },
  ]
  return (
    <div className="space-y-2 text-white text-[11px]">
      <div className="flex items-end justify-between">
        <div>
          <div className="text-[7px] uppercase tracking-[2px] mb-0.5" style={{ color:G }}>Research</div>
          <div className="font-serif text-[20px] font-bold">Watchlist</div>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold" style={{ background:G, color:'#000' }}>
          <span>+</span> Add Stock
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[
          { l:'Watching',       v:'6 stocks', s:'in your list',       c:'white' },
          { l:'Total Planned $',v:'$14,000',  s:'planned investment',  c:G       },
          { l:"Today's Movers", v:'4↑ / 2↓',  s:'gainers / losers',    c:GR      },
          { l:'At Buy Target',  v:'1 stock',  s:'at or below target',  c:GR      },
        ].map(s=>(
          <div key={s.l} className="rounded-xl p-3" style={{ background:CB, border:`1px solid ${BD}` }}>
            <div className="text-[7px] uppercase tracking-wide mb-1.5" style={{ color:FA }}>{s.l}</div>
            <div className="font-mono text-[14px] font-semibold mb-0.5" style={{ color:s.c }}>{s.v}</div>
            <div className="text-[9px]" style={{ color:FA }}>{s.s}</div>
          </div>
        ))}
      </div>
      <div className="rounded-xl overflow-hidden" style={{ background:CB, border:`1px solid ${BD}` }}>
        <div className="flex items-center justify-between px-3 py-2" style={{ borderBottom:`1px solid ${BD}` }}>
          <span className="font-semibold">Holdings Watch <span className="font-normal text-[9px]" style={{ color:FA }}>6 stocks</span></span>
          <div className="px-2 py-1 rounded-lg text-[9px]" style={{ background:S2, border:`1px solid ${BD}`, color:DM }}>Columns</div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr style={{ background:S2, borderBottom:`1px solid ${BD}` }}>
                {['Stock','Price','Day %','P/E','Mkt Cap','Planned $','Shares If Bought','Buy Target',''].map((h,i)=>(
                  <th key={i} className={`px-2 py-2 text-[7px] uppercase tracking-wide font-semibold whitespace-nowrap ${i>0?'text-right':'text-left'}`} style={{ color:FA }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r,i)=>(
                <tr key={r.s} style={{ borderBottom:i<rows.length-1?`1px solid ${BD}`:'none', background:i%2?'rgba(255,255,255,0.01)':'transparent' }}>
                  <td className="px-2 py-2.5 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <LB sym={r.s}/>
                      <div>
                        <div className="font-mono text-[10px] font-semibold" style={{ color:G }}>{r.s}</div>
                        <div className="text-[8px]" style={{ color:FA }}>{r.n}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono text-[10px]">${r.p.toFixed(2)}</td>
                  <td className="px-2 py-2.5 text-right">
                    <div className="font-mono text-[10px] font-semibold" style={{ color:r.pct>=0?GR:RD }}>{r.pct>=0?'+':''}{r.pct.toFixed(2)}%</div>
                    <div className="font-mono text-[9px]" style={{ color:r.chg>=0?GR:RD }}>{r.chg>=0?'+':''}{r.chg.toFixed(2)}</div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono text-[10px]">{r.pe}</td>
                  <td className="px-2 py-2.5 text-right font-mono text-[10px]">{r.cap}</td>
                  <td className="px-2 py-2.5 text-right">
                    {r.planned ? <span className="font-mono text-[10px] font-semibold" style={{ color:G }}>${r.planned.toLocaleString()}</span>
                      : <span className="text-[9px] px-1.5 py-0.5 rounded" style={{ border:`1px dashed ${BD}`, color:FA }}>+ Set plan</span>}
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono text-[10px]">
                    {r.planned ? `${(r.planned/r.p).toFixed(2)} sh` : '—'}
                  </td>
                  <td className="px-2 py-2.5 text-right">
                    {r.target == null ? <span style={{ color:FA }}>—</span>
                      : r.dist != null && r.dist <= 0
                        ? <div><div className="text-[8px] font-bold uppercase" style={{ color:GR }}>Buy Zone</div><div className="font-mono text-[9px]" style={{ color:GR }}>${r.target}</div></div>
                        : <div><div className="font-mono text-[9px]" style={{ color:r.dist!=null&&r.dist<=5?G:DM }}>${r.target}</div><div className="text-[8px]" style={{ color:r.dist!=null&&r.dist<=5?G:FA }}>{r.dist?.toFixed(1)}% away</div></div>
                    }
                  </td>
                  <td className="px-2 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-1" style={{ color:FA }}>
                      <svg width="9" height="9" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 2a1.5 1.5 0 0 1 3 3L5 14l-4 1 1-4L11 2z"/></svg>
                      <svg width="9" height="9" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M2 2l12 12M14 2L2 14"/></svg>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ─── WEALTH PLANNER ───────────────────────────────────────────────────────────
function PreviewWealth() {
  return (
    <div className="space-y-2 text-white text-[11px]">
      <div>
        <div className="text-[7px] uppercase tracking-[2px] mb-0.5" style={{ color:G }}>AI-Powered</div>
        <div className="font-serif text-[20px] font-bold">Wealth Planner</div>
        <div className="text-[11px] mt-0.5" style={{ color:DM }}>Your personal financial coach — remembers your history and grows with you.</div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[
          { l:'Health Score',v:'74',    s:'Good',            c:G  },
          { l:'Net Worth',   v:'$142K', s:'+$8.2K this year',c:GR },
          { l:'FIRE Number', v:'$1.8M', s:'At 4% rule',      c:'#60a5fa' },
          { l:'Savings Rate',v:'18.7%', s:'Target: 25%',     c:G  },
        ].map(s=>(
          <div key={s.l} className="rounded-xl p-3" style={{ background:CB, border:`1px solid ${BD}` }}>
            <div className="text-[7px] uppercase tracking-wide mb-1.5" style={{ color:FA }}>{s.l}</div>
            <div className="font-mono text-[14px] font-semibold mb-0.5" style={{ color:s.c }}>{s.v}</div>
            <div className="text-[9px]" style={{ color:FA }}>{s.s}</div>
          </div>
        ))}
      </div>
      {/* Chat area */}
      <div className="rounded-xl overflow-hidden" style={{ background:CB, border:`1px solid ${BD}` }}>
        <div className="px-4 py-3 font-semibold flex items-center gap-2" style={{ borderBottom:`1px solid ${BD}`, background:'linear-gradient(90deg,rgba(217,178,106,0.07) 0%,transparent 60%)' }}>
          <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background:'rgba(217,178,106,0.2)' }}>
            <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke={G} strokeWidth="2" strokeLinecap="round"><path d="M8 1v3M8 12v3M1 8h3M12 8h3M3.05 3.05l2.12 2.12M10.83 10.83l2.12 2.12M10.83 5.17l2.12-2.12M3.05 12.95l2.12-2.12"/></svg>
          </div>
          AI Wealth Coach
        </div>
        {/* Starter prompts */}
        <div className="px-4 pt-4 pb-2">
          <div className="text-[9px] mb-2" style={{ color:FA }}>Try asking:</div>
          <div className="flex flex-wrap gap-2">
            {['How much do I need to retire at 50?','Calculate my FIRE number with $5K/month expenses','Am I saving enough for retirement?','How can I increase my savings rate?'].map(q=>(
              <div key={q} className="px-2.5 py-1.5 rounded-xl text-[10px] cursor-pointer" style={{ background:S2, border:`1px solid ${BD}`, color:DM }}>{q}</div>
            ))}
          </div>
        </div>
        {/* Sample conversation */}
        <div className="px-4 py-3 space-y-3">
          <div className="flex justify-end">
            <div className="max-w-[75%] px-3 py-2 rounded-2xl rounded-tr-sm text-[11px]" style={{ background:'rgba(217,178,106,0.15)', border:`1px solid rgba(217,178,106,0.3)` }}>
              Calculate my FIRE number with $5,000/month expenses
            </div>
          </div>
          <div className="flex justify-start gap-2">
            <div className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background:'rgba(217,178,106,0.2)' }}>
              <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke={G} strokeWidth="2" strokeLinecap="round"><path d="M8 1v3M8 12v3M1 8h3M12 8h3M3.05 3.05l2.12 2.12M10.83 10.83l2.12 2.12M10.83 5.17l2.12-2.12M3.05 12.95l2.12-2.12"/></svg>
            </div>
            <div className="max-w-[80%] px-3 py-2 rounded-2xl rounded-tl-sm text-[11px] space-y-1.5" style={{ background:S2, border:`1px solid ${BD}` }}>
              <div style={{ color:DM }}>Based on the <strong style={{ color:'white' }}>4% Safe Withdrawal Rate</strong>, your FIRE number is:</div>
              <div className="font-mono text-[18px] font-bold" style={{ color:G }}>$1,500,000</div>
              <div style={{ color:DM }}>Here&apos;s how I got there: <strong style={{ color:'white' }}>$5,000/month × 12 = $60,000/year</strong> in expenses. Dividing by 4% gives you $1.5M.</div>
              <div style={{ color:DM }}>At your current savings rate of <strong style={{ color:'white' }}>$4,200/month</strong> with a 7% annual return, you&apos;ll reach FIRE in approximately <strong style={{ color:GR }}>4.2 years</strong>.</div>
            </div>
          </div>
        </div>
        {/* Input bar */}
        <div className="px-4 pb-4">
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background:S2, border:`1px solid ${BD}` }}>
            <span className="flex-1 text-[11px]" style={{ color:FA }}>Ask about retirement, savings, net worth…</span>
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background:G }}>
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="#000" strokeWidth="2.5" strokeLinecap="round"><path d="M3 8h10M9 4l4 4-4 4"/></svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── STOCK COMPARISON ─────────────────────────────────────────────────────────
function PreviewCompare() {
  return (
    <div className="space-y-2 text-white text-[11px]">
      <div>
        <div className="text-[7px] uppercase tracking-[2px] mb-0.5" style={{ color:G }}>Research</div>
        <div className="font-serif text-[20px] font-bold">Stock Comparison</div>
      </div>
      {/* Pickers */}
      <div className="rounded-xl p-4" style={{ background:CB, border:`1px solid ${BD}` }}>
        <div className="grid grid-cols-2 gap-4">
          {[{l:'Stock A',s:'AAPL'},{l:'Stock B',s:'MSFT'}].map(({l,s})=>(
            <div key={l}>
              <div className="text-[8px] uppercase tracking-wide mb-1.5" style={{ color:FA }}>{l}</div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg font-mono text-[13px] font-semibold" style={{ background:'rgba(8,12,20,0.6)', border:`1px solid ${BD}` }}>
                <LB sym={s}/> <span style={{ color:G }}>{s}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 px-4 py-2 rounded-lg text-center font-semibold text-[12px]" style={{ background:G, color:'#000' }}>Compare →</div>
      </div>
      {/* Comparison table — mirrors actual StatRow layout */}
      <div className="rounded-xl overflow-hidden" style={{ background:CB, border:`1px solid ${BD}` }}>
        {/* Headers */}
        <div className="grid grid-cols-3 px-4 py-3" style={{ borderBottom:`1px solid ${BD}`, background:S2 }}>
          <div className="text-center">
            <div className="flex items-center justify-center gap-1.5 mb-1"><LB sym="AAPL"/><span className="font-mono font-bold" style={{ color:G }}>AAPL</span></div>
            <div className="font-mono text-[10px]" style={{ color:FA }}>$213.49</div>
          </div>
          <div className="text-center text-[9px] uppercase tracking-wide self-center" style={{ color:FA }}>Metric</div>
          <div className="text-center">
            <div className="flex items-center justify-center gap-1.5 mb-1"><LB sym="MSFT"/><span className="font-mono font-bold" style={{ color:G }}>MSFT</span></div>
            <div className="font-mono text-[10px]" style={{ color:FA }}>$415.32</div>
          </div>
        </div>
        {[
          { l:'Market Cap',    a:'$3.31T',  b:'$3.08T',  aWin:true  },
          { l:'P/E Ratio',     a:'28.4',    b:'32.1',    aWin:true  },
          { l:'EPS',           a:'$6.42',   b:'$11.45',  aWin:false },
          { l:'Revenue Growth',a:'+8.1%',   b:'+15.3%',  aWin:false },
          { l:'Gross Margin',  a:'44.5%',   b:'68.9%',   aWin:false },
          { l:'Net Margin',    a:'25.3%',   b:'35.8%',   aWin:false },
          { l:'ROE',           a:'147%',    b:'38%',     aWin:true  },
          { l:'Day Change',    a:'+0.58%',  b:'+0.94%',  aWin:false },
          { l:'52W High',      a:'$237.23', b:'$467.56', aWin:false },
          { l:'Dividend Yield',a:'0.55%',   b:'0.72%',   aWin:false },
          { l:'Beta',          a:'1.24',    b:'0.90',    aWin:false },
        ].map((row,i)=>(
          <div key={row.l} className="flex items-center px-4 py-2.5" style={{ borderBottom:`1px solid ${BD}`, background:i%2?'rgba(255,255,255,0.01)':'transparent' }}>
            <span className="flex-1 text-center font-mono text-[11px] font-semibold" style={{ color:row.aWin?GR:'white' }}>{row.a}</span>
            <span className="w-28 text-center text-[9px]" style={{ color:FA }}>{row.l}</span>
            <span className="flex-1 text-center font-mono text-[11px] font-semibold" style={{ color:!row.aWin?GR:'white' }}>{row.b}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── MARKET OVERVIEW ──────────────────────────────────────────────────────────
function PreviewMarket() {
  return (
    <div className="space-y-2 text-white text-[11px]">
      <div>
        <div className="text-[7px] uppercase tracking-[2px] mb-0.5" style={{ color:G }}>Market Intelligence</div>
        <div className="font-serif text-[20px] font-bold">Market Overview</div>
      </div>
      {/* Index ETFs */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { s:'SPY', l:'S&P 500',    p:'$523.42', pct:'+0.82%', up:true  },
          { s:'QQQ', l:'NASDAQ',     p:'$449.18', pct:'+1.12%', up:true  },
          { s:'DIA', l:'Dow Jones',  p:'$388.93', pct:'-0.24%', up:false },
          { s:'IWM', l:'Russell 2000',p:'$204.56', pct:'+0.55%', up:true  },
        ].map(idx=>(
          <div key={idx.s} className="rounded-xl p-3" style={{ background:CB, border:`1px solid ${BD}` }}>
            <div className="flex items-center gap-1.5 mb-2"><LB sym={idx.s}/><span className="font-mono font-bold" style={{ color:G }}>{idx.s}</span></div>
            <div className="text-[7px] uppercase tracking-wide mb-1" style={{ color:FA }}>{idx.l}</div>
            <div className="font-mono text-[14px] font-semibold">{idx.p}</div>
            <div className="font-mono text-[11px] font-semibold" style={{ color:idx.up?GR:RD }}>{idx.pct}</div>
          </div>
        ))}
      </div>
      {/* Sectors */}
      <div className="rounded-xl p-3" style={{ background:CB, border:`1px solid ${BD}` }}>
        <div className="font-semibold mb-2.5">Sector Performance</div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
          {[
            { l:'Technology',        s:'XLK', pct: 2.4,  up:true  },
            { l:'Financials',        s:'XLF', pct: 0.6,  up:true  },
            { l:'Healthcare',        s:'XLV', pct: 0.8,  up:true  },
            { l:'Energy',            s:'XLE', pct: 1.6,  up:true  },
            { l:'Consumer Discr.',   s:'XLY', pct:-1.1,  up:false },
            { l:'Consumer Staples',  s:'XLP', pct: 0.3,  up:true  },
            { l:'Industrials',       s:'XLI', pct: 0.4,  up:true  },
            { l:'Real Estate',       s:'XLRE',pct:-0.8,  up:false },
            { l:'Materials',         s:'XLB', pct: 0.2,  up:true  },
            { l:'Utilities',         s:'XLU', pct:-0.4,  up:false },
            { l:'Comm. Services',    s:'XLC', pct: 1.2,  up:true  },
          ].map(sec=>(
            <div key={sec.s} className="flex items-center gap-2">
              <span className="text-[9px] w-28 flex-shrink-0" style={{ color:DM }}>{sec.l}</span>
              <div className="flex-1 h-1.5 rounded-full" style={{ background:S2 }}>
                <div className="h-full rounded-full" style={{ width:`${Math.min(Math.abs(sec.pct)/3*100,100)}%`, background:sec.up?GR:RD }}/>
              </div>
              <span className="font-mono text-[9px] w-10 text-right" style={{ color:sec.up?GR:RD }}>{sec.up?'+':''}{sec.pct}%</span>
            </div>
          ))}
        </div>
      </div>
      {/* Top Stocks */}
      <div className="rounded-xl overflow-hidden" style={{ background:CB, border:`1px solid ${BD}` }}>
        <div className="px-3 py-2 font-semibold" style={{ borderBottom:`1px solid ${BD}` }}>Top Stocks</div>
        <div className="grid grid-cols-5 px-3 py-1.5 text-[7px] uppercase tracking-wide font-semibold" style={{ background:S2, color:FA, borderBottom:`1px solid ${BD}` }}>
          <span>Symbol</span><span className="text-right">Price</span><span className="text-right">Day %</span><span className="text-right">Mkt Cap</span><span className="text-right">Volume</span>
        </div>
        {[
          { s:'AAPL', p:'$213.49', pct:'+0.58%', up:true,  cap:'$3.31T', vol:'62.4M' },
          { s:'NVDA', p:'$924.79', pct:'+2.02%', up:true,  cap:'$2.27T', vol:'48.1M' },
          { s:'MSFT', p:'$415.32', pct:'+0.94%', up:true,  cap:'$3.08T', vol:'22.8M' },
          { s:'GOOGL',p:'$174.91', pct:'+0.60%', up:true,  cap:'$2.18T', vol:'30.5M' },
          { s:'AMZN', p:'$189.55', pct:'+1.28%', up:true,  cap:'$2.00T', vol:'41.2M' },
          { s:'META', p:'$512.34', pct:'+1.43%', up:true,  cap:'$1.31T', vol:'18.9M' },
          { s:'TSLA', p:'$177.82', pct:'-2.27%', up:false, cap:'$568B',  vol:'88.3M' },
          { s:'JPM',  p:'$201.87', pct:'-0.66%', up:false, cap:'$579B',  vol:'11.2M' },
        ].map((r,i,a)=>(
          <div key={r.s} className="grid grid-cols-5 px-3 py-2 items-center" style={{ borderBottom:i<a.length-1?`1px solid ${BD}`:'none', background:i%2?'rgba(255,255,255,0.01)':'transparent' }}>
            <div className="flex items-center gap-1.5"><LB sym={r.s}/><span className="font-mono text-[10px] font-semibold" style={{ color:G }}>{r.s}</span></div>
            <span className="text-right font-mono text-[10px]">{r.p}</span>
            <span className="text-right font-mono text-[10px] font-semibold" style={{ color:r.up?GR:RD }}>{r.pct}</span>
            <span className="text-right font-mono text-[10px]" style={{ color:DM }}>{r.cap}</span>
            <span className="text-right font-mono text-[10px]" style={{ color:FA }}>{r.vol}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── STOCK SCREENER ───────────────────────────────────────────────────────────
function PreviewScreener() {
  return (
    <div className="space-y-2 text-white text-[11px]">
      <div>
        <div className="text-[7px] uppercase tracking-[2px] mb-0.5" style={{ color:G }}>Market Intelligence</div>
        <div className="font-serif text-[20px] font-bold">Stock Screener</div>
      </div>
      <div className="rounded-xl p-3 flex flex-wrap gap-3 items-end" style={{ background:CB, border:`1px solid ${BD}` }}>
        <div>
          <div className="text-[8px] uppercase tracking-wide mb-1.5" style={{ color:FA }}>Sector</div>
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px]" style={{ background:'rgba(8,12,20,0.6)', border:`1px solid ${BD}`, minWidth:140 }}>
            <span>Technology</span><span className="ml-auto" style={{ color:FA }}>▼</span>
          </div>
        </div>
        <div>
          <div className="text-[8px] uppercase tracking-wide mb-1.5" style={{ color:FA }}>Min Market Cap</div>
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px]" style={{ background:'rgba(8,12,20,0.6)', border:`1px solid ${BD}`, minWidth:120 }}>
            <span>$50B+</span><span className="ml-auto" style={{ color:FA }}>▼</span>
          </div>
        </div>
        <div className="ml-auto text-[11px]" style={{ color:FA }}>12 results</div>
      </div>
      <div className="rounded-xl overflow-hidden" style={{ background:CB, border:`1px solid ${BD}` }}>
        <div className="grid px-3 py-2 text-[7px] uppercase tracking-wide font-semibold" style={{ gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr 1fr', background:S2, color:FA, borderBottom:`1px solid ${BD}` }}>
          <span>Company</span><span className="text-right">Price</span><span className="text-right">Day %</span><span className="text-right">Mkt Cap</span><span className="text-right">P/E</span><span className="text-right">Volume</span>
        </div>
        {[
          { s:'AAPL',  n:'Apple Inc.',       sec:'Technology',   p:'$213.49', pct:'+0.58%', up:true,  cap:'$3.31T', pe:'28.4', vol:'62.4M' },
          { s:'NVDA',  n:'NVIDIA Corp.',     sec:'Technology',   p:'$924.79', pct:'+2.02%', up:true,  cap:'$2.27T', pe:'65.2', vol:'48.1M' },
          { s:'MSFT',  n:'Microsoft',        sec:'Technology',   p:'$415.32', pct:'+0.94%', up:true,  cap:'$3.08T', pe:'32.1', vol:'22.8M' },
          { s:'GOOGL', n:'Alphabet Inc.',    sec:'Technology',   p:'$174.91', pct:'+0.60%', up:true,  cap:'$2.18T', pe:'22.3', vol:'30.5M' },
          { s:'META',  n:'Meta Platforms',   sec:'Technology',   p:'$512.34', pct:'+1.43%', up:true,  cap:'$1.31T', pe:'24.8', vol:'18.9M' },
          { s:'AMD',   n:'Advanced Micro',   sec:'Technology',   p:'$162.55', pct:'-1.94%', up:false, cap:'$263B',  pe:'48.3', vol:'55.7M' },
          { s:'ORCL',  n:'Oracle Corp.',     sec:'Technology',   p:'$138.22', pct:'+0.31%', up:true,  cap:'$381B',  pe:'31.2', vol:'8.4M'  },
          { s:'ADBE',  n:'Adobe Inc.',       sec:'Technology',   p:'$499.34', pct:'+0.75%', up:true,  cap:'$221B',  pe:'42.1', vol:'3.2M'  },
        ].map((r,i,a)=>(
          <div key={r.s} className="grid px-3 py-2.5 items-center" style={{ gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr 1fr', borderBottom:i<a.length-1?`1px solid ${BD}`:'none', background:i%2?'rgba(255,255,255,0.01)':'transparent' }}>
            <div className="flex items-center gap-1.5">
              <LB sym={r.s}/>
              <div>
                <div className="font-mono text-[10px] font-semibold" style={{ color:G }}>{r.s}</div>
                <div className="text-[8px] truncate" style={{ color:FA, maxWidth:100 }}>{r.n}</div>
              </div>
            </div>
            <span className="text-right font-mono text-[10px]">{r.p}</span>
            <span className="text-right font-mono text-[10px] font-semibold" style={{ color:r.up?GR:RD }}>{r.pct}</span>
            <span className="text-right font-mono text-[10px]" style={{ color:DM }}>{r.cap}</span>
            <span className="text-right font-mono text-[10px]">{r.pe}</span>
            <span className="text-right font-mono text-[10px]" style={{ color:FA }}>{r.vol}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── DCF CALCULATOR ───────────────────────────────────────────────────────────
function PreviewDCF() {
  return (
    <div className="space-y-2 text-white text-[11px]">
      <div>
        <div className="text-[7px] uppercase tracking-[2px] mb-0.5" style={{ color:G }}>AI-Powered</div>
        <div className="font-serif text-[20px] font-bold">DCF Calculator</div>
      </div>
      {/* Symbol + metric header */}
      <div className="rounded-xl p-3 flex items-center justify-between" style={{ background:CB, border:`1px solid ${BD}` }}>
        <div className="flex items-center gap-3">
          <LB sym="AAPL"/>
          <div>
            <div className="font-mono font-bold text-[14px]" style={{ color:G }}>AAPL</div>
            <div className="text-[9px]" style={{ color:FA }}>Apple Inc. · $213.49</div>
          </div>
        </div>
        {/* Metric tabs */}
        <div className="flex flex-wrap gap-1.5">
          {['FCF','OCF','Net Income','EPS','Book Value','EBITDA'].map((m,i)=>(
            <div key={m} className="px-2 py-1 rounded-lg text-[9px] font-semibold" style={{ background:i===0?G:S2, color:i===0?'#000':DM, border:`1px solid ${i===0?G:BD}` }}>{m}</div>
          ))}
        </div>
      </div>
      {/* Current metric */}
      <div className="rounded-xl p-3 flex items-center justify-between" style={{ background:CB, border:`1px solid ${BD}` }}>
        <div>
          <div className="text-[8px] uppercase tracking-wide mb-1" style={{ color:FA }}>Free Cash Flow (TTM)</div>
          <div className="font-mono text-[18px] font-bold" style={{ color:G }}>$106.96B</div>
        </div>
        <div className="text-right">
          <div className="text-[8px] uppercase tracking-wide mb-1" style={{ color:FA }}>Shares Outstanding</div>
          <div className="font-mono text-[14px] font-semibold">15.23B</div>
        </div>
        <div className="text-right">
          <div className="text-[8px] uppercase tracking-wide mb-1" style={{ color:FA }}>FCF / Share</div>
          <div className="font-mono text-[14px] font-semibold" style={{ color:G }}>$7.02</div>
        </div>
      </div>
      {/* Parameters */}
      <div className="rounded-xl p-3" style={{ background:CB, border:`1px solid ${BD}` }}>
        <div className="font-semibold mb-2.5">Model Parameters</div>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { l:'Growth Rate (Yr 1)', v:'15.0%', color:G },
            { l:'Growth Decay',       v:'2.0%',  color:'white' },
            { l:'WACC',               v:'9.5%',  color:'white' },
            { l:'Terminal Growth',    v:'3.0%',  color:'white' },
            { l:'Exit Multiple',      v:'25x',   color:'white' },
            { l:'Years',              v:'10',    color:'white' },
          ].map(p=>(
            <div key={p.l} className="flex flex-col gap-1">
              <div className="text-[8px]" style={{ color:FA }}>{p.l}</div>
              <div className="font-mono text-[12px] font-semibold px-2 py-1.5 rounded-lg" style={{ background:S2, border:`1px solid ${BD}`, color:p.color }}>{p.v}</div>
            </div>
          ))}
        </div>
      </div>
      {/* Chart */}
      <div className="rounded-xl p-3" style={{ background:CB, border:`1px solid ${BD}` }}>
        <div className="font-semibold mb-2">Projected Free Cash Flow</div>
        <div className="flex items-end gap-1 h-16">
          {[106.96,123,141.5,162.7,186.5,208.9,228.7,246.2,261.4,274.5,285.5].map((v,i)=>{
            const h = (v / 300) * 100
            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
                <div className="w-full rounded-t-sm" style={{ height:`${h}%`, background:i===0?S2:`rgba(217,178,106,${0.3+i*0.07})` }}/>
                <span className="text-[6px]" style={{ color:FA }}>{i===0?'Now':`Y${i}`}</span>
              </div>
            )
          })}
        </div>
      </div>
      {/* Fair value output */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { l:'Bear Case', v:'$142.30', mos:'-33.3%', c:RD, border:RD  },
          { l:'Base Case', v:'$231.00', mos:'+8.2%',  c:G,  border:G, highlight:true },
          { l:'Bull Case', v:'$318.50', mos:'+49.2%', c:GR, border:GR },
        ].map(s=>(
          <div key={s.l} className="rounded-xl p-3 text-center" style={{ background:CB, border:`1px solid ${s.highlight?s.border:BD}` }}>
            <div className="text-[8px] uppercase tracking-wide mb-1" style={{ color:FA }}>{s.l}</div>
            <div className="font-mono text-[16px] font-bold" style={{ color:s.c }}>{s.v}</div>
            <div className="font-mono text-[10px] font-semibold" style={{ color:s.c }}>{s.mos}</div>
          </div>
        ))}
      </div>
      <div className="rounded-xl p-3 flex items-center gap-4" style={{ background:'rgba(74,222,128,0.07)', border:`1px solid rgba(74,222,128,0.2)` }}>
        <div><div className="text-[8px] uppercase tracking-wide" style={{ color:FA }}>Current Price</div><div className="font-mono text-[14px] font-bold">$213.49</div></div>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke={FA} strokeWidth="1.5" strokeLinecap="round"><path d="M2 8h12M8 3l5 5-5 5"/></svg>
        <div><div className="text-[8px] uppercase tracking-wide" style={{ color:FA }}>Fair Value</div><div className="font-mono text-[14px] font-bold" style={{ color:GR }}>$231.00 ↑</div></div>
        <div className="ml-auto px-2.5 py-1 rounded-lg text-[10px] font-bold" style={{ background:'rgba(74,222,128,0.15)', color:GR }}>UNDERVALUED</div>
        <div className="text-right"><div className="text-[8px]" style={{ color:FA }}>Implied CAGR</div><div className="font-mono text-[12px] font-bold" style={{ color:GR }}>+12.3%</div></div>
      </div>
    </div>
  )
}

// ─── AI REPORTS ───────────────────────────────────────────────────────────────
function PreviewAI() {
  return (
    <div className="space-y-2 text-white text-[11px]">
      <div>
        <div className="text-[7px] uppercase tracking-[2px] mb-0.5" style={{ color:G }}>AI-Powered</div>
        <div className="font-serif text-[20px] font-bold">AI Reports</div>
      </div>
      <div className="grid grid-cols-3 gap-2" style={{ alignItems:'start' }}>
        {/* Left: History sidebar */}
        <div className="rounded-xl overflow-hidden" style={{ background:CB, border:`1px solid ${BD}` }}>
          <div className="px-3 py-2 font-semibold text-[10px]" style={{ borderBottom:`1px solid ${BD}`, color:FA }}>Recent Reports</div>
          {[
            { s:'AAPL', t:'Full Analysis',  v:'BUY',        vc:GR,  time:'2h ago'  },
            { s:'NVDA', t:'Bull Case',      v:'STRONG BUY', vc:GR,  time:'5h ago'  },
            { s:'MSFT', t:'Full Analysis',  v:'BUY',        vc:GR,  time:'1d ago'  },
            { s:'TSLA', t:'Bear Case',      v:'SELL',       vc:RD,  time:'1d ago'  },
          ].map((r,i)=>(
            <div key={r.s} className="px-3 py-2.5 flex items-center gap-2" style={{ borderBottom:i<3?`1px solid ${BD}`:'none', background:i===0?S2:'transparent' }}>
              <LB sym={r.s}/>
              <div className="flex-1 min-w-0">
                <div className="font-mono text-[10px] font-semibold" style={{ color:G }}>{r.s}</div>
                <div className="text-[8px]" style={{ color:FA }}>{r.t}</div>
              </div>
              <div className="text-right">
                <div className="text-[8px] font-bold" style={{ color:r.vc }}>{r.v}</div>
                <div className="text-[7px]" style={{ color:FA }}>{r.time}</div>
              </div>
            </div>
          ))}
        </div>
        {/* Right: Report panel */}
        <div className="col-span-2 rounded-xl overflow-hidden" style={{ background:CB, border:`1px solid ${BD}` }}>
          {/* Controls */}
          <div className="px-3 py-3" style={{ borderBottom:`1px solid ${BD}` }}>
            <div className="flex items-center gap-2 mb-2.5">
              <div className="flex items-center gap-1.5 flex-1 px-2.5 py-2 rounded-lg font-mono font-bold" style={{ background:'rgba(8,12,20,0.6)', border:`1px solid ${BD}`, color:G }}>
                <LB sym="AAPL"/> AAPL
              </div>
              <div className="px-3 py-2 rounded-lg text-[10px] font-semibold" style={{ background:G, color:'#000' }}>Generate Report →</div>
            </div>
            <div className="flex gap-1.5 flex-wrap">
              {['Full Analysis','Bull Case','Bear Case','Quick Take','Compare'].map((t,i)=>(
                <div key={t} className="px-2 py-1 rounded-lg text-[9px] font-semibold" style={{ background:i===0?G:S2, color:i===0?'#000':DM, border:`1px solid ${i===0?G:BD}` }}>{t}</div>
              ))}
            </div>
          </div>
          {/* Generated report */}
          <div className="px-3 py-3 space-y-2.5">
            {/* Title + rating */}
            <div className="flex items-start justify-between">
              <div>
                <div className="font-serif text-[15px] font-bold">AAPL — Full Analysis</div>
                <div className="text-[9px]" style={{ color:FA }}>Generated by Claude · May 11, 2026</div>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold" style={{ background:'rgba(74,222,128,0.15)', border:`1px solid rgba(74,222,128,0.3)`, color:GR }}>BUY</div>
                <div>
                  <div className="font-mono text-[13px] font-bold" style={{ color:G }}>$260</div>
                  <div className="text-[8px]" style={{ color:GR }}>+22% upside</div>
                </div>
              </div>
            </div>
            {/* Section: Company Overview */}
            <div>
              <div className="font-serif text-[13px] font-bold pb-1 mb-1.5" style={{ color:G, borderBottom:`1px solid ${BD}` }}>Company Overview</div>
              <div className="text-[10px] leading-relaxed" style={{ color:DM }}>Apple Inc. designs, manufactures, and markets consumer electronics, software, and services. With a market cap of <strong style={{ color:'white' }}>$3.31 trillion</strong>, it remains the world&apos;s most valuable company. The Services segment now contributes <strong style={{ color:'white' }}>22%</strong> of revenue with 40%+ gross margins.</div>
            </div>
            {/* Section: Bull Case */}
            <div>
              <div className="font-serif text-[13px] font-bold pb-1 mb-1.5" style={{ color:G, borderBottom:`1px solid ${BD}` }}>Bull Case</div>
              {['Services revenue growing 20% YoY with expanding margins','iPhone 17 super-cycle driven by Apple Intelligence AI features','Vision Pro ecosystem establishing spatial computing leadership','$90B+ annual buyback program providing consistent EPS accretion'].map(b=>(
                <div key={b} className="flex gap-2 text-[10px] leading-relaxed mb-1" style={{ color:DM }}>
                  <span className="flex-shrink-0 mt-0.5" style={{ color:G }}>▸</span><span>{b}</span>
                </div>
              ))}
            </div>
            {/* Section: Bear Case */}
            <div>
              <div className="font-serif text-[13px] font-bold pb-1 mb-1.5" style={{ color:G, borderBottom:`1px solid ${BD}` }}>Bear Case</div>
              {['China revenue (19% of total) exposed to geopolitical risk','DOJ antitrust pressure on App Store economics','Saturating smartphone market with limited upgrade catalysts','Premium valuation leaves little margin for disappointment'].map(b=>(
                <div key={b} className="flex gap-2 text-[10px] leading-relaxed mb-1" style={{ color:DM }}>
                  <span className="flex-shrink-0 mt-0.5" style={{ color:RD }}>▸</span><span>{b}</span>
                </div>
              ))}
            </div>
            {/* Section: Valuation */}
            <div>
              <div className="font-serif text-[13px] font-bold pb-1 mb-1.5" style={{ color:G, borderBottom:`1px solid ${BD}` }}>Valuation</div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { l:'P/E Ratio', v:'28.4x', n:'vs 5yr avg 27x' },
                  { l:'P/FCF',     v:'31.2x', n:'vs sector 38x'  },
                  { l:'EV/EBITDA', v:'22.1x', n:'below peers'     },
                ].map(m=>(
                  <div key={m.l} className="rounded-lg p-2" style={{ background:S2, border:`1px solid ${BD}` }}>
                    <div className="text-[7px] uppercase tracking-wide" style={{ color:FA }}>{m.l}</div>
                    <div className="font-mono text-[12px] font-bold" style={{ color:G }}>{m.v}</div>
                    <div className="text-[8px]" style={{ color:FA }}>{m.n}</div>
                  </div>
                ))}
              </div>
            </div>
            {/* Chat with report */}
            <div className="rounded-xl overflow-hidden" style={{ border:`1px solid ${BD}` }}>
              <div className="px-3 py-2 text-[10px] font-semibold" style={{ background:S2, borderBottom:`1px solid ${BD}` }}>Chat with this Report</div>
              <div className="px-3 py-2 flex items-center gap-2" style={{ background:'rgba(8,12,20,0.5)' }}>
                <span className="flex-1 text-[10px]" style={{ color:FA }}>Ask a follow-up question about this report…</span>
                <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background:G }}>
                  <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="#000" strokeWidth="2.5" strokeLinecap="round"><path d="M3 8h10M9 4l4 4-4 4"/></svg>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Feature list ──────────────────────────────────────────────────────────────
const FEATURE_LIST: { id: FeatureId; label: string; pro: boolean; url: string; Preview: () => React.ReactElement }[] = [
  { id:'dashboard', label:'Dashboard',        pro:false, url:'dashboard',        Preview:PreviewDashboard },
  { id:'portfolio', label:'My Portfolio',     pro:false, url:'portfolio',        Preview:PreviewPortfolio },
  { id:'watchlist', label:'Watchlist',        pro:false, url:'watchlist',        Preview:PreviewWatchlist },
  { id:'wealth',    label:'Wealth Planner',   pro:true,  url:'wealth',           Preview:PreviewWealth    },
  { id:'compare',   label:'Stock Comparison', pro:true,  url:'compare',          Preview:PreviewCompare   },
  { id:'market',    label:'Market Overview',  pro:true,  url:'market',           Preview:PreviewMarket    },
  { id:'screener',  label:'Stock Screener',   pro:true,  url:'screener',         Preview:PreviewScreener  },
  { id:'dcf',       label:'DCF Calculator',   pro:true,  url:'dcf',              Preview:PreviewDCF       },
  { id:'ai',        label:'AI Reports',       pro:true,  url:'ai-reports',       Preview:PreviewAI        },
]

// ─── Main component ────────────────────────────────────────────────────────────
export default function LandingPage() {
  const [tickers,       setTickers]       = useState<TickerItem[]>(FALLBACK_TICKERS)
  const [menuOpen,      setMenuOpen]      = useState(false)
  const [activeFeature, setActiveFeature] = useState<FeatureId>('dashboard')
  const [annual,        setAnnual]        = useState(true)

  useEffect(() => {
    async function loadPrices() {
      try {
        const res  = await fetch(`/api/quotes?symbols=${TICKER_SYMBOLS.join(',')}`)
        const data = await res.json()
        if (!Array.isArray(data) || data.length === 0) return
        const mapped: TickerItem[] = data
          .filter((q: { symbol: string; price: number; changePercentage: number }) => q?.price != null)
          .map((q: { symbol: string; price: number; changePercentage: number }) => {
            const pct = q.changePercentage ?? 0
            const up  = pct >= 0
            return { symbol: q.symbol, price: q.price.toFixed(2), pct:`${up?'+':''}${pct.toFixed(2)}%`, up }
          })
        if (mapped.length > 0) setTickers(mapped)
      } catch { /* keep fallback */ }
    }
    loadPrices()
  }, [])

  const activeData = FEATURE_LIST.find(f => f.id === activeFeature)!

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#080C14' }}>
      <style>{`
        @keyframes ticker { 0%{transform:translateX(0)} 100%{transform:translateX(-50%)} }
        .ticker-track { display:flex; width:max-content; animation:ticker 45s linear infinite; }
        .ticker-track:hover { animation-play-state:paused; }
        @keyframes fadeUp { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
        .fade-up   { animation:fadeUp 0.7s ease forwards; }
        .fade-up-d1 { animation:fadeUp 0.7s ease 0.15s forwards; opacity:0; }
        .fade-up-d2 { animation:fadeUp 0.7s ease 0.3s forwards; opacity:0; }
        .tab-scroll { scrollbar-width:none; }
        .tab-scroll::-webkit-scrollbar { display:none; }
        .preview-scroll { scrollbar-width:thin; scrollbar-color:rgba(255,255,255,0.1) transparent; }
        .preview-scroll::-webkit-scrollbar { width:4px; }
        .preview-scroll::-webkit-scrollbar-thumb { background:rgba(255,255,255,0.12); border-radius:2px; }
      `}</style>

      {/* Ticker */}
      <div className="w-full overflow-hidden flex-shrink-0"
        style={{ borderBottom:'1px solid rgba(212,175,55,0.15)', background:'rgba(212,175,55,0.04)', height:36 }}>
        <div className="ticker-track h-full items-center flex">
          {[...tickers,...tickers].map((item,i)=>(
            <div key={i} className="flex items-center gap-2 px-5 h-full"
              style={{ borderRight:'1px solid rgba(255,255,255,0.05)', minWidth:'max-content' }}>
              <span className="font-mono text-[11px] font-bold" style={{ color:'#D9B26A' }}>{item.symbol}</span>
              <span className="font-mono text-[11px] text-white/80">${item.price}</span>
              <span className="font-mono text-[10px] font-semibold" style={{ color:item.up?'#4ade80':'#f87171' }}>{item.pct}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Navbar */}
      <header className="sticky top-0 z-50 flex items-center justify-between px-6 md:px-10 h-16"
        style={{ background:'rgba(8,12,20,0.9)', backdropFilter:'blur(20px)', borderBottom:'1px solid rgba(255,255,255,0.06)' }}>
        <Link href="/" className="flex-shrink-0"><Logo /></Link>
        <nav className="hidden md:flex items-center gap-8 text-[13px]" style={{ color:'rgba(255,255,255,0.55)' }}>
          <a href="#features"     className="hover:text-white transition-colors">Features</a>
          <a href="#pricing"      className="hover:text-white transition-colors">Pricing</a>
          <a href="#how-it-works" className="hover:text-white transition-colors">How it works</a>
        </nav>
        <div className="hidden md:flex items-center gap-3">
          <Link href="/auth/login" className="text-[13px] px-4 py-2 rounded-lg transition-colors"
            style={{ color:'rgba(255,255,255,0.6)' }}
            onMouseEnter={e=>(e.currentTarget.style.color='#fff')}
            onMouseLeave={e=>(e.currentTarget.style.color='rgba(255,255,255,0.6)')}>
            Sign In
          </Link>
          <Link href="/auth/signup" className="text-[13px] px-5 py-2 rounded-lg font-semibold" style={{ background:'#D9B26A', color:'#000' }}>
            Start Free Trial →
          </Link>
        </div>
        <button className="md:hidden p-2 rounded-lg" style={{ color:'rgba(255,255,255,0.6)' }} onClick={()=>setMenuOpen(m=>!m)}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            {menuOpen?<><path d="M4 4l12 12M16 4L4 16"/></>:<><path d="M3 6h14M3 10h14M3 14h14"/></>}
          </svg>
        </button>
      </header>

      {menuOpen && (
        <div className="md:hidden px-6 py-4 space-y-3 border-b" style={{ background:'rgba(8,12,20,0.98)', borderColor:'rgba(255,255,255,0.06)' }}>
          <a href="#features"     className="block text-[14px] py-2" style={{ color:'rgba(255,255,255,0.6)' }} onClick={()=>setMenuOpen(false)}>Features</a>
          <a href="#pricing"      className="block text-[14px] py-2" style={{ color:'rgba(255,255,255,0.6)' }} onClick={()=>setMenuOpen(false)}>Pricing</a>
          <a href="#how-it-works" className="block text-[14px] py-2" style={{ color:'rgba(255,255,255,0.6)' }} onClick={()=>setMenuOpen(false)}>How it works</a>
          <Link href="/auth/login"  className="block text-[14px] py-2" style={{ color:'rgba(255,255,255,0.6)' }}>Sign In</Link>
          <Link href="/auth/signup" className="block text-[14px] py-2.5 px-5 rounded-lg font-semibold text-center" style={{ background:'#D9B26A', color:'#000' }}>Start Free Trial →</Link>
        </div>
      )}

      <div className="fixed inset-0 pointer-events-none" style={{
        backgroundImage:'linear-gradient(rgba(212,175,55,0.02) 1px,transparent 1px),linear-gradient(90deg,rgba(212,175,55,0.02) 1px,transparent 1px)',
        backgroundSize:'48px 48px', zIndex:0,
      }} />

      <main className="relative z-10 flex-1">

        {/* ── Hero ── */}
        <section className="flex flex-col items-center text-center px-6 pt-24 pb-20">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full mb-8 text-[10px] font-bold uppercase tracking-widest fade-up"
            style={{ background:'rgba(212,175,55,0.1)', border:'1px solid rgba(212,175,55,0.25)', color:'#D9B26A' }}>
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse inline-block" />
            14-Day Pro Trial · No Credit Card Required
          </div>
          <h1 className="font-serif text-5xl md:text-6xl lg:text-7xl leading-[1.08] text-white mb-6 max-w-3xl fade-up" style={{ fontWeight:700 }}>
            Stop Guessing.<br />
            Invest Like a{' '}
            <span style={{ color:'#D9B26A' }}>Professional.</span>
          </h1>
          <p className="text-lg leading-relaxed mb-10 max-w-xl fade-up-d1" style={{ color:'rgba(255,255,255,0.45)' }}>
            AlphaMetric gives individual investors the same research tools used by hedge fund analysts — AI reports, DCF models, stock screener, wealth planner, and more. Start free. Upgrade when you&apos;re ready.
          </p>
          <div className="flex flex-col sm:flex-row items-center gap-3 fade-up-d2">
            <Link href="/auth/signup" className="inline-flex items-center gap-2 px-8 py-4 rounded-xl text-sm font-bold no-underline" style={{ background:'#D9B26A', color:'#000' }}>
              Start 14-Day Free Trial →
            </Link>
            <Link href="/auth/login" className="inline-flex items-center gap-2 px-7 py-4 rounded-xl text-sm font-semibold no-underline"
              style={{ background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.12)', color:'#fff' }}>
              Sign In
            </Link>
          </div>
          <div className="mt-3 text-[11px] fade-up-d2" style={{ color:'rgba(255,255,255,0.25)' }}>
            Free plan available after trial · Pro from $7.99/mo
          </div>
          <div className="mt-14 grid grid-cols-4 gap-6 max-w-lg w-full fade-up-d2">
            {[{n:'9',l:'Pro Tools'},{n:'22+',l:'Valuation Metrics'},{n:'14 Days',l:'Free Pro Trial'},{n:'$7.99',l:'Pro / Month'}].map(s=>(
              <div key={s.n} className="text-center">
                <div className="font-mono text-xl font-bold mb-0.5" style={{ color:'#D9B26A' }}>{s.n}</div>
                <div className="text-[10px] uppercase tracking-wide" style={{ color:'rgba(255,255,255,0.3)' }}>{s.l}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Feature Preview ── */}
        <section id="features" className="px-6 pb-24 max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <p className="text-[10px] uppercase tracking-widest font-semibold mb-3" style={{ color:'#D9B26A' }}>Everything inside</p>
            <h2 className="font-serif text-3xl md:text-4xl text-white">A complete investing platform.</h2>
            <p className="text-[14px] mt-3 max-w-md mx-auto" style={{ color:'rgba(255,255,255,0.38)' }}>
              Click any tool to see exactly what you get. Pro features unlock with your free trial.
            </p>
          </div>

          {/* Tab row */}
          <div className="relative mb-4">
            <div className="overflow-x-auto tab-scroll" style={{ scrollbarWidth:'thin', scrollbarColor:'rgba(212,178,106,0.3) transparent' }}>
              <div className="flex gap-1.5 pb-2" style={{ minWidth:'max-content' }}>
                {FEATURE_LIST.map(f => {
                  const active = activeFeature === f.id
                  return (
                    <button key={f.id} onClick={()=>setActiveFeature(f.id)}
                      className="flex items-center gap-1.5 rounded-xl font-semibold transition-all whitespace-nowrap"
                      style={{
                        padding:'7px 12px',
                        fontSize:11,
                        background:active?'rgba(212,178,106,0.15)':'rgba(255,255,255,0.04)',
                        border:`1px solid ${active?'rgba(212,178,106,0.4)':'rgba(255,255,255,0.07)'}`,
                        color:active?'#D9B26A':'rgba(255,255,255,0.5)',
                      }}>
                      {f.label}
                      {f.pro && (
                        <span className="px-1 py-0.5 rounded text-[7px] font-bold uppercase tracking-wide"
                          style={{ background:'rgba(212,178,106,0.2)', color:'#D9B26A' }}>PRO</span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
            {/* Fade hint on right edge */}
            <div className="absolute right-0 top-0 bottom-2 w-10 pointer-events-none"
              style={{ background:'linear-gradient(to right, transparent, #080C14)' }}/>
          </div>

          {/* Preview panel */}
          <div className="rounded-2xl overflow-hidden shadow-2xl"
            style={{ border:'1px solid rgba(255,255,255,0.08)', background:'rgba(255,255,255,0.02)' }}>
            {/* Browser bar */}
            <div className="flex items-center gap-2 px-4 py-3"
              style={{ background:'rgba(255,255,255,0.04)', borderBottom:'1px solid rgba(255,255,255,0.06)' }}>
              <span className="w-3 h-3 rounded-full bg-red-500/60" />
              <span className="w-3 h-3 rounded-full bg-yellow-500/60" />
              <span className="w-3 h-3 rounded-full bg-green-500/60" />
              <span className="flex-1 mx-4 h-6 rounded-md text-[11px] flex items-center justify-center"
                style={{ background:'rgba(255,255,255,0.05)', color:'rgba(255,255,255,0.25)' }}>
                app.alphametric.com/{activeData.url}
              </span>
              {activeData.pro && (
                <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide"
                  style={{ background:'rgba(212,178,106,0.15)', border:'1px solid rgba(212,178,106,0.3)', color:'#D9B26A' }}>PRO</span>
              )}
            </div>

            {/* Scrollable preview */}
            <div className="p-5 overflow-y-auto preview-scroll" style={{ maxHeight: 720 }}>
              <activeData.Preview />
            </div>

            {activeData.pro && (
              <div className="px-5 py-3 flex items-center justify-between" style={{ borderTop:'1px solid rgba(255,255,255,0.06)', background:'rgba(212,178,106,0.04)' }}>
                <p className="text-[12px]" style={{ color:'rgba(255,255,255,0.45)' }}>
                  <span style={{ color:'#D9B26A' }}>{activeData.label}</span> is a Pro feature — unlock it free for 14 days.
                </p>
                <Link href="/auth/signup" className="px-4 py-2 rounded-lg text-[12px] font-bold no-underline" style={{ background:'#D9B26A', color:'#000' }}>
                  Start Free Trial →
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* ── Pricing ── */}
        <section id="pricing" className="px-6 pb-24 max-w-4xl mx-auto">
          <div className="text-center mb-10">
            <p className="text-[10px] uppercase tracking-widest font-semibold mb-3" style={{ color:'#D9B26A' }}>Pricing</p>
            <h2 className="font-serif text-3xl md:text-4xl text-white mb-4">Simple, transparent pricing.</h2>
            <p className="text-[14px]" style={{ color:'rgba(255,255,255,0.4)' }}>Every new account gets a full 14-day Pro trial — no card needed.</p>
            <div className="inline-flex items-center gap-3 mt-6 px-2 py-2 rounded-xl"
              style={{ background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.08)' }}>
              <button onClick={()=>setAnnual(false)}
                className="px-4 py-1.5 rounded-lg text-[12px] font-semibold transition-all"
                style={{ background:!annual?'rgba(255,255,255,0.1)':'transparent', color:!annual?'#fff':'rgba(255,255,255,0.4)' }}>
                Monthly
              </button>
              <button onClick={()=>setAnnual(true)}
                className="px-4 py-1.5 rounded-lg text-[12px] font-semibold transition-all flex items-center gap-2"
                style={{ background:annual?'rgba(212,178,106,0.15)':'transparent', color:annual?'#D9B26A':'rgba(255,255,255,0.4)' }}>
                Annual
                <span className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase" style={{ background:'rgba(74,222,128,0.15)', color:'#4ade80' }}>SAVE 17%</span>
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Free */}
            <div className="rounded-2xl p-8" style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.1)' }}>
              <div className="mb-6">
                <div className="text-sm font-semibold text-white mb-1">Free</div>
                <div className="font-mono text-4xl font-bold text-white mb-1">$0</div>
                <div className="text-[13px]" style={{ color:'rgba(255,255,255,0.4)' }}>per month, forever</div>
                <div className="mt-3 text-[12px] px-3 py-2 rounded-lg" style={{ background:'rgba(212,175,55,0.08)', border:'1px solid rgba(212,175,55,0.2)', color:'#D9B26A' }}>
                  Includes 14-day Pro trial on signup
                </div>
              </div>
              <div className="space-y-3 mb-8">
                {[
                  [true,  'Dashboard (read-only overview)'],
                  [true,  'Watchlist — up to 10 stocks'],
                  [true,  'Portfolio — up to 5 positions'],
                  [true,  'Basic market data & news'],
                  [false, 'AI Analysis reports'],
                  [false, 'DCF Calculator'],
                  [false, 'Wealth Planner'],
                  [false, 'Stock Screener'],
                  [false, 'Stock & Market Comparison'],
                ].map(([inc, text]) => (
                  <div key={String(text)} className="flex items-center gap-3">
                    {inc
                      ? <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 8 6 11 13 5"/></svg>
                      : <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2" strokeLinecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>
                    }
                    <span className="text-[13px]" style={{ color:inc?'rgba(255,255,255,0.6)':'rgba(255,255,255,0.25)' }}>{String(text)}</span>
                  </div>
                ))}
              </div>
              <Link href="/auth/signup" className="w-full inline-flex items-center justify-center px-6 py-3.5 rounded-xl text-sm font-semibold no-underline"
                style={{ background:'rgba(255,255,255,0.08)', border:'1px solid rgba(255,255,255,0.14)', color:'#fff', display:'flex' }}>
                Get Started Free
              </Link>
            </div>

            {/* Pro */}
            <div className="rounded-2xl p-8 relative" style={{ background:'linear-gradient(135deg,rgba(212,175,55,0.1) 0%,rgba(212,175,55,0.04) 100%)', border:'2px solid rgba(212,175,55,0.4)' }}>
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest" style={{ background:'#D9B26A', color:'#000' }}>Most Popular</div>
              <div className="mb-6">
                <div className="text-sm font-semibold mb-1" style={{ color:'#D9B26A' }}>Pro</div>
                <div className="flex items-end gap-2">
                  <div className="font-mono text-4xl font-bold text-white">{annual?'$80':'$7.99'}</div>
                  <div className="text-[13px] mb-1.5" style={{ color:'rgba(255,255,255,0.4)' }}>{annual?'one-time / year':'/ month'}</div>
                </div>
                {annual && <div className="text-[12px]" style={{ color:'#4ade80' }}>That&apos;s $6.67/mo — save $15.88 vs monthly</div>}
                {!annual && <div className="text-[12px]" style={{ color:'rgba(255,255,255,0.35)' }}>Or $80/year and save 17%</div>}
                <div className="mt-3 text-[12px] px-3 py-2 rounded-lg" style={{ background:'rgba(74,222,128,0.08)', border:'1px solid rgba(74,222,128,0.2)', color:'#4ade80' }}>
                  14-day free trial — cancel anytime
                </div>
              </div>
              <div className="space-y-3 mb-8">
                {['Everything in Free','Unlimited AI Analysis reports','DCF Calculator with scenarios','AI Wealth Planner & FIRE calc','Stock Screener — all filters','Stock Comparison (20+ metrics)','Market Overview & sectors','Unlimited portfolio positions','Unlimited watchlist','Priority support & new features first'].map(item=>(
                  <div key={item} className="flex items-center gap-3">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#D9B26A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 8 6 11 13 5"/></svg>
                    <span className="text-[13px]" style={{ color:'rgba(255,255,255,0.7)' }}>{item}</span>
                  </div>
                ))}
              </div>
              <Link href="/auth/signup" className="w-full inline-flex items-center justify-center px-6 py-3.5 rounded-xl text-sm font-bold no-underline"
                style={{ background:'#D9B26A', color:'#000', display:'flex' }}>
                Start Free Trial — 14 Days Pro →
              </Link>
              <p className="text-center text-[11px] mt-3" style={{ color:'rgba(255,255,255,0.25)' }}>No credit card required to start</p>
            </div>
          </div>

          <div className="mt-8 text-center text-[13px]" style={{ color:'rgba(255,255,255,0.35)' }}>
            Not sure? Every account starts with a <span style={{ color:'#D9B26A' }}>full 14-day Pro trial</span> — explore every feature before deciding.
          </div>
        </section>

        {/* ── How it works ── */}
        <section id="how-it-works" className="px-6 pb-24 max-w-2xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-[10px] uppercase tracking-widest font-semibold mb-3" style={{ color:'#D9B26A' }}>Simple to start</p>
            <h2 className="font-serif text-3xl md:text-4xl text-white">How it works</h2>
          </div>
          <div className="space-y-0">
            {[
              { n:'01', title:'Create your free account',  body:'Sign up in under 30 seconds with Google or email. No credit card. Your 14-day Pro trial starts immediately.' },
              { n:'02', title:'Explore every Pro feature', body:'Run AI reports, build DCF models, screen stocks, and plan your financial future — all unlocked during your trial.' },
              { n:'03', title:'Choose your plan',          body:'After your trial, stay on the free plan with basic tools, or upgrade to Pro for $7.99/mo — or just $80/year.' },
              { n:'04', title:'Invest with confidence',    body:'Use institutional-grade research to make smarter buy and sell decisions every day.' },
            ].map((s,i,arr)=>(
              <div key={s.n} className="flex gap-6 relative">
                {i < arr.length-1 && <div className="absolute left-[19px] top-10 bottom-0 w-px" style={{ background:'rgba(212,175,55,0.15)' }} />}
                <div className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center font-mono text-[11px] font-bold z-10"
                  style={{ background:'rgba(212,175,55,0.12)', border:'1px solid rgba(212,175,55,0.3)', color:'#D9B26A' }}>
                  {s.n}
                </div>
                <div className="pb-10">
                  <div className="text-sm font-semibold text-white mb-1">{s.title}</div>
                  <div className="text-[13px] leading-relaxed" style={{ color:'rgba(255,255,255,0.38)' }}>{s.body}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Final CTA ── */}
        <section className="px-6 pb-24">
          <div className="max-w-2xl mx-auto rounded-3xl p-10 text-center"
            style={{ background:'linear-gradient(135deg,rgba(212,175,55,0.12) 0%,rgba(212,175,55,0.05) 100%)', border:'1px solid rgba(212,175,55,0.25)' }}>
            <div className="flex justify-center mb-5">
              <Logo />
            </div>
            <h3 className="font-serif text-3xl text-white mb-3">Ready to invest smarter?</h3>
            <p className="text-sm mb-2 max-w-sm mx-auto" style={{ color:'rgba(255,255,255,0.45)' }}>
              Join investors using AlphaMetric to research stocks, build wealth, and make data-driven decisions.
            </p>
            <p className="text-[13px] mb-8" style={{ color:'#D9B26A' }}>Every account starts with 14 days of full Pro access — free.</p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/auth/signup" className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-bold no-underline" style={{ background:'#D9B26A', color:'#000' }}>
                Start Free Trial →
              </Link>
              <Link href="/auth/login" className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold no-underline"
                style={{ background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.12)', color:'#fff' }}>
                Sign in
              </Link>
            </div>
            <p className="text-[11px] mt-4" style={{ color:'rgba(255,255,255,0.25)' }}>No credit card · 14-day Pro trial · Free plan always available</p>
          </div>
        </section>
      </main>

      <footer className="px-6 py-8 border-t text-center text-[12px]"
        style={{ borderColor:'rgba(255,255,255,0.06)', color:'rgba(255,255,255,0.2)' }}>
        © {new Date().getFullYear()} AlphaMetric. All rights reserved.
      </footer>
    </div>
  )
}

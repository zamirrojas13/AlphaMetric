'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'

const TICKER_SYMBOLS = ['AAPL','NVDA','MSFT','TSLA','AMZN','GOOGL','META','JPM','V','NFLX','AMD','PLTR','UBER','ORCL','COIN','SHOP','SNOW','BRK.B']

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
  { symbol: 'UBER',  price: '78.33',  pct: '+1.87%', up: true  },
  { symbol: 'ORCL',  price: '164.22', pct: '+0.71%', up: true  },
  { symbol: 'COIN',  price: '228.44', pct: '-2.92%', up: false },
  { symbol: 'SHOP',  price: '72.14',  pct: '-1.10%', up: false },
  { symbol: 'SNOW',  price: '138.90', pct: '+3.14%', up: true  },
  { symbol: 'BRK.B', price: '408.21', pct: '+0.27%', up: true  },
]

const FEATURES = [
  {
    label: 'AI Investment Reports',
    desc: 'Claude AI generates institutional-grade buy/sell analyses with price targets, risk factors, and catalysts in seconds — not hours.',
    stat: 'Powered by Claude AI',
    icon: <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 2v4M10 14v4M2 10h4M14 10h4M4.22 4.22l2.83 2.83M12.95 12.95l2.83 2.83M12.95 7.05l2.83-2.83M4.22 15.78l2.83-2.83"/></svg>,
  },
  {
    label: 'Live DCF Calculator',
    desc: '10-year discounted cash flow models with bear/base/bull scenarios, sensitivity tables, and real-time data feeds.',
    stat: 'Real-time projections',
    icon: <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="2" width="14" height="16" rx="2"/><rect x="5" y="4" width="10" height="4" rx="0.5"/><circle cx="6.5" cy="11" r="0.75" fill="currentColor" stroke="none"/><circle cx="10" cy="11" r="0.75" fill="currentColor" stroke="none"/><circle cx="13.5" cy="11" r="0.75" fill="currentColor" stroke="none"/><circle cx="6.5" cy="14" r="0.75" fill="currentColor" stroke="none"/><circle cx="10" cy="14" r="0.75" fill="currentColor" stroke="none"/><circle cx="13.5" cy="14" r="0.75" fill="currentColor" stroke="none"/></svg>,
  },
  {
    label: 'Valuation Scoring',
    desc: '5-pillar scoring system across 22 sub-metrics — growth, profitability, financial health, momentum, and value.',
    stat: '22 metrics per stock',
    icon: <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 2L12.5 7.5H18L13.5 11L15.5 17L10 13.5L4.5 17L6.5 11L2 7.5H7.5L10 2Z"/></svg>,
  },
  {
    label: 'Portfolio Tracker',
    desc: 'Real-time P&L, performance benchmarked vs SPY/QQQ/DIA, earnings calendar alerts, and full position analytics.',
    stat: 'Live market data',
    icon: <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 17L7 11L11 13L16 6"/><path d="M14 6h2v2"/></svg>,
  },
  {
    label: 'AI Wealth Planner',
    desc: 'Personalized financial coaching with FIRE calculator, net worth tracking, retirement projections, and a coach that remembers your history.',
    stat: 'Remembers your history',
    icon: <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="10" cy="10" r="8"/><path d="M10 6v4l3 3"/></svg>,
  },
  {
    label: 'Market Intelligence',
    desc: 'Stock screener, live news feed, analyst price targets, insider trades, and side-by-side market comparison charts.',
    stat: 'All in one place',
    icon: <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="9" r="6"/><path d="M15 15l3 3"/></svg>,
  },
]

const STEPS = [
  { n: '01', title: 'Create your free account', body: 'Sign up in under 30 seconds with Google or email. No credit card. No trial limits.' },
  { n: '02', title: 'Add your portfolio', body: 'Import your holdings, track real-time P&L, and benchmark your performance against the market.' },
  { n: '03', title: 'Run AI-powered research', body: 'Pick any stock — get a full institutional report, DCF model, and valuation score in seconds.' },
  { n: '04', title: 'Plan your financial future', body: 'Use the AI Wealth Planner to model your retirement, track net worth, and hit your FIRE number.' },
]

const COMPARISON = [
  { feature: 'AI Investment Reports',    us: true,  them: false },
  { feature: 'DCF Calculator',           us: true,  them: false },
  { feature: '22-Metric Valuation Score',us: true,  them: false },
  { feature: 'AI Wealth Planner',        us: true,  them: false },
  { feature: 'Portfolio vs Benchmarks',  us: true,  them: true  },
  { feature: 'Earnings Calendar',        us: true,  them: true  },
  { feature: 'Live News Feed',           us: true,  them: true  },
  { feature: 'Price',                    us: true,  them: false, usLabel: 'Free', themLabel: '$30+/mo' },
]

const BIG_STATS = [
  { value: '6',    label: 'Research Tools' },
  { value: '22+',  label: 'Valuation Metrics' },
  { value: '10yr', label: 'DCF Projections' },
  { value: '$0',   label: 'To Get Started' },
]

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail]         = useState('')
  const [password, setPassword]   = useState('')
  const [loading, setLoading]     = useState(false)
  const [showPw, setShowPw]       = useState(false)
  const [tickers, setTickers]     = useState<TickerItem[]>(FALLBACK_TICKERS)

  useEffect(() => {
    async function loadPrices() {
      try {
        const res  = await fetch(`/api/quotes?symbols=${TICKER_SYMBOLS.join(',')}`)
        const data = await res.json()
        if (!Array.isArray(data) || data.length === 0) return
        const mapped: TickerItem[] = data
          .filter((q: { symbol: string; price: number; changePercentage: number }) => q && q.price != null)
          .map((q: { symbol: string; price: number; changePercentage: number }) => {
            const pct = q.changePercentage ?? 0
            const up  = pct >= 0
            return {
              symbol: q.symbol,
              price:  q.price.toFixed(2),
              pct:    `${up ? '+' : ''}${pct.toFixed(2)}%`,
              up,
            }
          })
        if (mapped.length > 0) setTickers(mapped)
      } catch { /* keep fallback */ }
    }
    loadPrices()
  }, [])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (error) { toast.error(error.message); return }
    router.push('/dashboard')
  }

  async function handleGoogle() {
    const supabase = createClient()
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${location.origin}/auth/callback` },
    })
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#080C14' }}>
      <style>{`
        @keyframes ticker {
          0%   { transform: translateX(0) }
          100% { transform: translateX(-50%) }
        }
        .ticker-track {
          display: flex;
          width: max-content;
          animation: ticker 45s linear infinite;
        }
        .ticker-track:hover { animation-play-state: paused; }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .fade-up { animation: fadeUp 0.6s ease forwards; }
      `}</style>

      {/* ── Ticker ─────────────────────────────────────────────────────────── */}
      <div className="w-full overflow-hidden flex-shrink-0"
        style={{ borderBottom: '1px solid rgba(212,175,55,0.15)', background: 'rgba(212,175,55,0.04)', height: 36 }}>
        <div className="ticker-track h-full items-center flex">
          {[...tickers, ...tickers].map((item, i) => (
            <div key={i} className="flex items-center gap-2 px-5 h-full"
              style={{ borderRight: '1px solid rgba(255,255,255,0.05)', minWidth: 'max-content' }}>
              <span className="font-mono text-[11px] font-bold" style={{ color: 'var(--gold)' }}>{item.symbol}</span>
              <span className="font-mono text-[11px] text-white/80">${item.price}</span>
              <span className="font-mono text-[10px] font-semibold" style={{ color: item.up ? '#4ade80' : '#f87171' }}>{item.pct}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Body ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-1">

        {/* Left — sticky login */}
        <div className="w-full lg:w-[420px] xl:w-[460px] flex-shrink-0 lg:sticky lg:top-0 lg:h-[calc(100vh-36px)] flex flex-col justify-center px-10 py-12"
          style={{ borderRight: '1px solid rgba(255,255,255,0.06)' }}>

          <Link href="/" className="flex items-center mb-10 no-underline">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 268 64" fill="none" style={{ height: 44, width: 'auto' }}>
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
          </Link>

          <h1 className="font-serif text-3xl text-white mb-1">Welcome back</h1>
          <p className="text-sm mb-8" style={{ color: 'rgba(255,255,255,0.4)' }}>Sign in to your account to continue</p>

          <button onClick={handleGoogle}
            className="w-full flex items-center justify-center gap-3 py-3 rounded-xl mb-5 text-sm font-semibold transition-all"
            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }}
            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.10)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.06)')}>
            <svg width="18" height="18" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            </svg>
            Continue with Google
          </button>

          <div className="flex items-center gap-3 mb-5">
            <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.08)' }} />
            <span className="text-xs" style={{ color: 'rgba(255,255,255,0.25)' }}>or</span>
            <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.08)' }} />
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'rgba(255,255,255,0.45)' }}>Email</label>
              <input className="input" type="email" placeholder="you@example.com"
                value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'rgba(255,255,255,0.45)' }}>Password</label>
              <div className="relative">
                <input className="input pr-10" type={showPw ? 'text' : 'password'} placeholder="••••••••"
                  value={password} onChange={e => setPassword(e.target.value)} required />
                <button type="button" onClick={() => setShowPw(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: 'rgba(255,255,255,0.3)' }}>
                  {showPw
                    ? <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5Z"/><circle cx="8" cy="8" r="2"/><line x1="2" y1="2" x2="14" y2="14"/></svg>
                    : <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5Z"/><circle cx="8" cy="8" r="2"/></svg>
                  }
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-1.5 cursor-pointer" style={{ color: 'rgba(255,255,255,0.35)' }}>
                <input type="checkbox" className="rounded" /> Remember me
              </label>
              <Link href="/auth/forgot" style={{ color: 'var(--gold)' }} className="no-underline hover:underline">Forgot password?</Link>
            </div>
            <button type="submit" disabled={loading}
              className="btn-gold w-full py-3 rounded-xl text-sm font-semibold disabled:opacity-50">
              {loading ? 'Signing in…' : 'Sign In →'}
            </button>
          </form>

          <p className="text-center text-sm mt-5" style={{ color: 'rgba(255,255,255,0.35)' }}>
            No account?{' '}
            <Link href="/auth/signup" style={{ color: 'var(--gold)' }} className="no-underline font-semibold hover:underline">Start free →</Link>
          </p>

          {/* Mini stats */}
          <div className="mt-10 pt-8 border-t grid grid-cols-4 gap-2" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
            {BIG_STATS.map(s => (
              <div key={s.label} className="text-center">
                <div className="font-mono text-base font-bold" style={{ color: 'var(--gold)' }}>{s.value}</div>
                <div className="text-[9px] uppercase tracking-wide mt-0.5" style={{ color: 'rgba(255,255,255,0.25)' }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right — scrollable showcase */}
        <div className="hidden lg:block flex-1 overflow-y-auto"
          style={{ background: 'linear-gradient(160deg, #0B1120 0%, #0D1628 60%, #0A1018 100%)' }}>

          {/* Subtle grid bg */}
          <div className="fixed inset-0 pointer-events-none" style={{
            backgroundImage: 'linear-gradient(rgba(212,175,55,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(212,175,55,0.025) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }} />

          <div className="relative px-14 py-16 max-w-3xl">

            {/* ── Hero ─────────────────────────────────────────────────── */}
            <div className="mb-16">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full mb-7 text-[10px] font-bold uppercase tracking-widest"
                style={{ background: 'rgba(212,175,55,0.1)', border: '1px solid rgba(212,175,55,0.25)', color: 'var(--gold)' }}>
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse inline-block" />
                Institutional Tools. Zero Cost to Start.
              </div>
              <h2 className="font-serif text-[52px] leading-[1.1] text-white mb-6">
                Stop guessing.<br />
                Start investing like a<br />
                <span style={{ color: 'var(--gold)' }}>professional.</span>
              </h2>
              <p className="text-lg leading-relaxed" style={{ color: 'rgba(255,255,255,0.45)', maxWidth: 520 }}>
                AlphaMetric puts the same research tools used by hedge fund analysts directly in your hands — AI reports, DCF models, valuation scoring, and a wealth planner that grows with you.
              </p>
            </div>

            {/* ── Big numbers ──────────────────────────────────────────── */}
            <div className="grid grid-cols-4 gap-4 mb-16">
              {[
                { n: '6',     l: 'Integrated\nResearch Tools' },
                { n: '22+',   l: 'Valuation\nSub-metrics' },
                { n: '10yr',  l: 'DCF\nProjections' },
                { n: '100%',  l: 'Free\nTo Start' },
              ].map(s => (
                <div key={s.n} className="text-center p-5 rounded-2xl"
                  style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                  <div className="font-serif text-4xl font-bold mb-1" style={{ color: 'var(--gold)' }}>{s.n}</div>
                  <div className="text-[10px] uppercase tracking-wide leading-tight" style={{ color: 'rgba(255,255,255,0.35)' }}>
                    {s.l.split('\n').map((line, i) => <span key={i} className="block">{line}</span>)}
                  </div>
                </div>
              ))}
            </div>

            {/* ── Feature cards ────────────────────────────────────────── */}
            <div className="mb-16">
              <p className="text-[10px] uppercase tracking-widest font-semibold mb-6" style={{ color: 'var(--gold)' }}>Everything you get</p>
              <div className="grid grid-cols-2 gap-4">
                {FEATURES.map(f => (
                  <div key={f.label} className="p-5 rounded-2xl transition-all duration-200 cursor-default"
                    style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}
                    onMouseEnter={e => {
                      (e.currentTarget as HTMLDivElement).style.background = 'rgba(212,175,55,0.07)'
                      ;(e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(212,175,55,0.25)'
                    }}
                    onMouseLeave={e => {
                      (e.currentTarget as HTMLDivElement).style.background = 'rgba(255,255,255,0.03)'
                      ;(e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(255,255,255,0.07)'
                    }}>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ background: 'rgba(212,175,55,0.12)', color: 'var(--gold)' }}>
                        {f.icon}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white">{f.label}</div>
                        <div className="text-[10px] font-mono" style={{ color: 'var(--gold)' }}>{f.stat}</div>
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'rgba(255,255,255,0.38)' }}>{f.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Product Previews ─────────────────────────────────────── */}
            <div className="mb-16 space-y-6">
              <p className="text-[10px] uppercase tracking-widest font-semibold" style={{ color: 'var(--gold)' }}>See what's inside</p>

              {/* Preview 1 — AI Investment Report */}
              <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}>
                {/* Label bar */}
                <div className="flex items-center justify-between px-4 py-2.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(123,94,234,0.08)' }}>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full" style={{ background: '#7B5EEA' }} />
                    <span className="text-[11px] font-semibold" style={{ color: '#a78bfa' }}>AI Investment Report</span>
                  </div>
                  <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.25)' }}>Powered by Claude AI</span>
                </div>
                {/* Report mock */}
                <div className="p-5">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <div className="flex items-center gap-2.5 mb-1">
                        <span className="font-mono text-lg font-bold text-white">NVDA</span>
                        <span className="text-xs px-2 py-0.5 rounded font-bold" style={{ background: 'rgba(74,222,128,0.15)', color: '#4ade80' }}>STRONG BUY</span>
                      </div>
                      <div className="text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>NVIDIA Corporation · Semiconductors</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs mb-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>Price Target</div>
                      <div className="font-mono text-lg font-bold" style={{ color: 'var(--gold)' }}>$1,150</div>
                      <div className="text-[10px]" style={{ color: '#4ade80' }}>+24.4% upside</div>
                    </div>
                  </div>
                  {/* Thesis */}
                  <div className="text-xs leading-relaxed mb-4" style={{ color: 'rgba(255,255,255,0.5)' }}>
                    NVIDIA&apos;s dominance in AI accelerator hardware positions it as the <span className="text-white font-medium">primary infrastructure beneficiary</span> of the $1T AI capex cycle. Data center revenue grew 427% YoY with no signs of deceleration as hyperscalers race to build GPU clusters...
                  </div>
                  {/* Bull / Bear */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl p-3" style={{ background: 'rgba(74,222,128,0.06)', border: '1px solid rgba(74,222,128,0.15)' }}>
                      <div className="text-[10px] font-bold mb-2" style={{ color: '#4ade80' }}>▲ BULL CASE</div>
                      {['Blackwell GPU cycle', 'Sovereign AI demand', 'CUDA moat deepens'].map(b => (
                        <div key={b} className="flex items-center gap-1.5 mb-1">
                          <span style={{ color: '#4ade80', fontSize: 8 }}>●</span>
                          <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.5)' }}>{b}</span>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-xl p-3" style={{ background: 'rgba(248,113,113,0.06)', border: '1px solid rgba(248,113,113,0.15)' }}>
                      <div className="text-[10px] font-bold mb-2" style={{ color: '#f87171' }}>▼ BEAR CASE</div>
                      {['China export restrictions', 'AMD competition rising', 'Valuation stretched'].map(b => (
                        <div key={b} className="flex items-center gap-1.5 mb-1">
                          <span style={{ color: '#f87171', fontSize: 8 }}>●</span>
                          <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.5)' }}>{b}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Preview 2 — DCF Calculator */}
              <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}>
                <div className="flex items-center justify-between px-4 py-2.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(212,175,55,0.06)' }}>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full" style={{ background: 'var(--gold)' }} />
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--gold)' }}>Live DCF Calculator</span>
                  </div>
                  <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.25)' }}>AAPL · 10-Year Model</span>
                </div>
                <div className="p-5">
                  {/* Inputs row */}
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    {[
                      { label: 'Revenue Growth', value: '8.5%' },
                      { label: 'WACC', value: '9.2%' },
                      { label: 'Terminal Growth', value: '3.0%' },
                    ].map(i => (
                      <div key={i.label} className="rounded-lg p-2.5 text-center" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}>
                        <div className="text-[9px] uppercase tracking-wide mb-1" style={{ color: 'rgba(255,255,255,0.3)' }}>{i.label}</div>
                        <div className="font-mono text-sm font-bold text-white">{i.value}</div>
                      </div>
                    ))}
                  </div>
                  {/* FCF table */}
                  <div className="rounded-xl overflow-hidden mb-4" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
                    <div className="grid grid-cols-6 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-wide" style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.3)' }}>
                      <span>Year</span><span className="text-right">1</span><span className="text-right">2</span><span className="text-right">3</span><span className="text-right">4</span><span className="text-right">5</span>
                    </div>
                    {[
                      { label: 'Revenue ($B)', vals: ['414', '449', '487', '528', '572'] },
                      { label: 'FCF ($B)',     vals: ['108', '118', '129', '141', '154'] },
                      { label: 'FCF Margin',   vals: ['26%', '26%', '26%', '27%', '27%'] },
                    ].map((row, ri) => (
                      <div key={row.label} className="grid grid-cols-6 px-3 py-1.5" style={{ background: ri % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)', borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                        <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.4)' }}>{row.label}</span>
                        {row.vals.map((v, vi) => (
                          <span key={vi} className="text-right font-mono text-[10px] text-white">{v}</span>
                        ))}
                      </div>
                    ))}
                  </div>
                  {/* Scenarios */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Bear', value: '$168', color: '#f87171', bg: 'rgba(248,113,113,0.08)' },
                      { label: 'Base', value: '$214', color: 'var(--gold)', bg: 'rgba(212,175,55,0.08)', bold: true },
                      { label: 'Bull', value: '$287', color: '#4ade80', bg: 'rgba(74,222,128,0.08)' },
                    ].map(s => (
                      <div key={s.label} className="rounded-xl p-3 text-center" style={{ background: s.bg, border: `1px solid ${s.color}30` }}>
                        <div className="text-[9px] uppercase tracking-wide mb-1" style={{ color: s.color, opacity: 0.8 }}>{s.label}</div>
                        <div className="font-mono text-base font-bold" style={{ color: s.color }}>{s.value}</div>
                        <div className="text-[9px] mt-0.5" style={{ color: 'rgba(255,255,255,0.3)' }}>Fair Value</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Preview 3 — Valuation Score */}
              <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}>
                <div className="flex items-center justify-between px-4 py-2.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(34,200,122,0.06)' }}>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-400" />
                    <span className="text-[11px] font-semibold text-green-400">Valuation Score</span>
                  </div>
                  <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.25)' }}>MSFT · 22 sub-metrics</span>
                </div>
                <div className="p-5">
                  <div className="flex items-center gap-6 mb-5">
                    {/* Big score */}
                    <div className="relative flex-shrink-0">
                      <svg width="80" height="80" viewBox="0 0 80 80">
                        <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8"/>
                        <circle cx="40" cy="40" r="34" fill="none" stroke="var(--gold)" strokeWidth="8"
                          strokeDasharray={`${2 * Math.PI * 34 * 0.82} ${2 * Math.PI * 34}`}
                          strokeLinecap="round" transform="rotate(-90 40 40)"/>
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="font-bold text-xl text-white">82</span>
                        <span className="text-[8px]" style={{ color: 'var(--gold)' }}>/ 100</span>
                      </div>
                    </div>
                    <div>
                      <div className="font-semibold text-white mb-0.5">Microsoft Corporation</div>
                      <div className="text-xs mb-2" style={{ color: 'rgba(255,255,255,0.4)' }}>Overall composite score</div>
                      <span className="text-[10px] px-2 py-1 rounded-full font-bold" style={{ background: 'rgba(212,175,55,0.15)', color: 'var(--gold)' }}>Undervalued — Strong Buy</span>
                    </div>
                  </div>
                  {/* 5 pillars */}
                  <div className="space-y-2.5">
                    {[
                      { label: 'Growth',        score: 78, color: '#60a5fa' },
                      { label: 'Profitability', score: 91, color: '#4ade80' },
                      { label: 'Financial Health', score: 88, color: '#4ade80' },
                      { label: 'Momentum',      score: 74, color: 'var(--gold)' },
                      { label: 'Value',         score: 61, color: '#fb923c' },
                    ].map(p => (
                      <div key={p.label} className="flex items-center gap-3">
                        <div className="text-[11px] w-32 flex-shrink-0" style={{ color: 'rgba(255,255,255,0.5)' }}>{p.label}</div>
                        <div className="flex-1 h-1.5 rounded-full" style={{ background: 'rgba(255,255,255,0.06)' }}>
                          <div className="h-full rounded-full transition-all" style={{ width: `${p.score}%`, background: p.color }} />
                        </div>
                        <div className="font-mono text-[11px] font-bold w-6 text-right" style={{ color: p.color }}>{p.score}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Preview 4 — Portfolio Tracker */}
              <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}>
                <div className="flex items-center justify-between px-4 py-2.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(96,165,250,0.06)' }}>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-400" />
                    <span className="text-[11px] font-semibold text-blue-400">Portfolio Tracker</span>
                  </div>
                  <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.25)' }}>Live P&L · vs Benchmarks</span>
                </div>
                <div className="p-5">
                  {/* Summary */}
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    {[
                      { label: 'Total Value', value: '$84,320', sub: '+$12,840 all time' },
                      { label: 'Today\'s Gain', value: '+$1,243', sub: '+1.50%', green: true },
                      { label: 'vs S&P 500', value: '+6.4%', sub: 'YTD outperformance', green: true },
                    ].map(s => (
                      <div key={s.label} className="rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                        <div className="text-[9px] uppercase tracking-wide mb-1" style={{ color: 'rgba(255,255,255,0.3)' }}>{s.label}</div>
                        <div className={`font-mono text-sm font-bold ${s.green ? '' : 'text-white'}`} style={s.green ? { color: '#4ade80' } : {}}>{s.value}</div>
                        <div className="text-[9px] mt-0.5" style={{ color: 'rgba(255,255,255,0.3)' }}>{s.sub}</div>
                      </div>
                    ))}
                  </div>
                  {/* Holdings table */}
                  <div className="rounded-xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
                    <div className="grid grid-cols-4 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-wide" style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.3)' }}>
                      <span>Symbol</span><span className="text-right">Price</span><span className="text-right">Value</span><span className="text-right">Return</span>
                    </div>
                    {[
                      { sym: 'AAPL', price: '$213.49', value: '$21,349', ret: '+34.2%', up: true },
                      { sym: 'NVDA', price: '$924.79', value: '$18,496', ret: '+187.4%', up: true },
                      { sym: 'MSFT', price: '$415.32', value: '$16,613', ret: '+22.1%', up: true },
                      { sym: 'TSLA', price: '$177.82', value: '$8,891',  ret: '-18.3%', up: false },
                      { sym: 'META', price: '$512.34', value: '$10,247', ret: '+61.8%', up: true },
                    ].map((h, i) => (
                      <div key={h.sym} className="grid grid-cols-4 px-3 py-2" style={{ borderTop: '1px solid rgba(255,255,255,0.04)', background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)' }}>
                        <span className="font-mono text-[11px] font-bold" style={{ color: 'var(--gold)' }}>{h.sym}</span>
                        <span className="text-right font-mono text-[11px] text-white">{h.price}</span>
                        <span className="text-right font-mono text-[11px] text-white">{h.value}</span>
                        <span className="text-right font-mono text-[11px] font-semibold" style={{ color: h.up ? '#4ade80' : '#f87171' }}>{h.ret}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Preview 5 — AI Wealth Planner */}
              <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}>
                <div className="flex items-center justify-between px-4 py-2.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(212,175,55,0.06)' }}>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full" style={{ background: 'var(--gold)' }} />
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--gold)' }}>AI Wealth Planner</span>
                  </div>
                  <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.25)' }}>Personalized · Remembers your history</span>
                </div>
                <div className="p-5">
                  {/* Health + Net Worth row */}
                  <div className="grid grid-cols-4 gap-3 mb-4">
                    {[
                      { label: 'Health Score', value: '74', sub: 'Good', color: 'var(--gold)', suffix: '' },
                      { label: 'Net Worth',    value: '$142K', sub: '+$8.2K this yr', color: '#4ade80', suffix: '' },
                      { label: 'FIRE Number',  value: '$1.8M', sub: 'At 4% rule', color: '#60a5fa', suffix: '' },
                      { label: 'Emergency',    value: '4.2mo', sub: 'Target: 6mo', color: '#fb923c', suffix: '' },
                    ].map(s => (
                      <div key={s.label} className="rounded-xl p-3 text-center" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                        <div className="text-[9px] uppercase tracking-wide mb-1" style={{ color: 'rgba(255,255,255,0.3)' }}>{s.label}</div>
                        <div className="font-mono text-sm font-bold" style={{ color: s.color }}>{s.value}</div>
                        <div className="text-[9px] mt-0.5" style={{ color: 'rgba(255,255,255,0.3)' }}>{s.sub}</div>
                      </div>
                    ))}
                  </div>

                  {/* Projection chart mock */}
                  <div className="rounded-xl p-4 mb-4" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <div className="flex items-center justify-between mb-3">
                      <div className="text-[11px] font-semibold text-white">30-Year Projection</div>
                      <div className="flex gap-3 text-[9px]">
                        <span className="flex items-center gap-1"><span className="w-3 h-px inline-block bg-green-400"/><span style={{ color: 'rgba(255,255,255,0.4)' }}>Bull</span></span>
                        <span className="flex items-center gap-1"><span className="w-3 h-px inline-block" style={{ background: 'var(--gold)' }}/><span style={{ color: 'rgba(255,255,255,0.4)' }}>Base</span></span>
                        <span className="flex items-center gap-1"><span className="w-3 h-px inline-block bg-red-400"/><span style={{ color: 'rgba(255,255,255,0.4)' }}>Bear</span></span>
                      </div>
                    </div>
                    {/* SVG chart */}
                    <svg viewBox="0 0 460 80" className="w-full" style={{ height: 80 }}>
                      {/* Grid lines */}
                      {[0,1,2,3].map(i => (
                        <line key={i} x1="0" y1={i * 26} x2="460" y2={i * 26} stroke="rgba(255,255,255,0.04)" strokeWidth="1"/>
                      ))}
                      {/* Bull */}
                      <polyline points="0,72 60,65 120,55 180,40 240,28 300,14 360,4 420,1" fill="none" stroke="#4ade80" strokeWidth="1.5" strokeLinecap="round" opacity="0.7"/>
                      {/* Base */}
                      <polyline points="0,72 60,67 120,60 180,50 240,40 300,30 360,22 420,14" fill="none" stroke="#D4AF37" strokeWidth="2" strokeLinecap="round"/>
                      {/* Bear */}
                      <polyline points="0,72 60,70 120,66 180,61 240,56 300,50 360,45 420,40" fill="none" stroke="#f87171" strokeWidth="1.5" strokeLinecap="round" opacity="0.7"/>
                      {/* Goal line */}
                      <line x1="0" y1="8" x2="460" y2="8" stroke="rgba(255,255,255,0.15)" strokeWidth="1" strokeDasharray="4,4"/>
                      <text x="4" y="6" fontSize="7" fill="rgba(255,255,255,0.3)">FIRE Goal $1.8M</text>
                      {/* End labels */}
                      <text x="425" y="3" fontSize="7" fill="#4ade80">$3.1M</text>
                      <text x="425" y="16" fontSize="7" fill="#D4AF37">$1.9M</text>
                      <text x="425" y="42" fontSize="7" fill="#f87171">$890K</text>
                    </svg>
                    <div className="flex justify-between text-[9px] mt-1" style={{ color: 'rgba(255,255,255,0.2)' }}>
                      <span>Today</span><span>Year 10</span><span>Year 20</span><span>Year 30</span>
                    </div>
                  </div>

                  {/* AI Coach feedback */}
                  <div className="rounded-xl p-4" style={{ background: 'rgba(123,94,234,0.06)', border: '1px solid rgba(123,94,234,0.2)' }}>
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#7B5EEA' }}>
                        <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 1v3M8 12v3M1 8h3M12 8h3M3.05 3.05l2.12 2.12M10.83 10.83l2.12 2.12M10.83 5.17l2.12-2.12M3.05 12.95l2.12-2.12"/></svg>
                      </div>
                      <span className="text-[11px] font-semibold" style={{ color: '#a78bfa' }}>AI Coach · Session 4</span>
                      <span className="text-[9px] ml-auto" style={{ color: 'rgba(255,255,255,0.25)' }}>Since last check-in</span>
                    </div>
                    <p className="text-[11px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.5)' }}>
                      Your savings rate improved from <span className="text-white font-medium">14.2% → 18.7%</span> since last month — great progress. At your current $1,200/mo contribution you hit your FIRE goal in <span style={{ color: 'var(--gold)', fontWeight: 600 }}>23 years</span>. Increasing by just $300/mo cuts that to <span style={{ color: '#4ade80', fontWeight: 600 }}>19 years.</span>
                    </p>
                  </div>
                </div>
              </div>

            </div>

            {/* ── How it works ─────────────────────────────────────────── */}
            <div className="mb-16">
              <p className="text-[10px] uppercase tracking-widest font-semibold mb-6" style={{ color: 'var(--gold)' }}>How it works</p>
              <div className="space-y-0">
                {STEPS.map((s, i) => (
                  <div key={s.n} className="flex gap-6 relative">
                    {/* connector line */}
                    {i < STEPS.length - 1 && (
                      <div className="absolute left-[19px] top-10 bottom-0 w-px"
                        style={{ background: 'rgba(212,175,55,0.15)' }} />
                    )}
                    <div className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center font-mono text-[11px] font-bold z-10"
                      style={{ background: 'rgba(212,175,55,0.12)', border: '1px solid rgba(212,175,55,0.3)', color: 'var(--gold)' }}>
                      {s.n}
                    </div>
                    <div className="pb-10">
                      <div className="text-sm font-semibold text-white mb-1">{s.title}</div>
                      <div className="text-xs leading-relaxed" style={{ color: 'rgba(255,255,255,0.38)' }}>{s.body}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── vs Competitors ───────────────────────────────────────── */}
            <div className="mb-16">
              <p className="text-[10px] uppercase tracking-widest font-semibold mb-6" style={{ color: 'var(--gold)' }}>AlphaMetric vs traditional platforms</p>
              <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.08)' }}>
                {/* Header */}
                <div className="grid grid-cols-3 px-5 py-3"
                  style={{ background: 'rgba(255,255,255,0.04)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <div className="text-xs font-semibold" style={{ color: 'rgba(255,255,255,0.4)' }}>Feature</div>
                  <div className="text-xs font-bold text-center" style={{ color: 'var(--gold)' }}>AlphaMetric</div>
                  <div className="text-xs font-semibold text-center" style={{ color: 'rgba(255,255,255,0.3)' }}>Others</div>
                </div>
                {COMPARISON.map((row, i) => (
                  <div key={row.feature}
                    className="grid grid-cols-3 px-5 py-3.5 items-center"
                    style={{
                      background: i % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'transparent',
                      borderBottom: i < COMPARISON.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                    }}>
                    <div className="text-xs" style={{ color: 'rgba(255,255,255,0.55)' }}>{row.feature}</div>
                    <div className="flex justify-center">
                      {row.usLabel
                        ? <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: 'rgba(74,222,128,0.15)', color: '#4ade80' }}>{row.usLabel}</span>
                        : row.us
                          ? <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 8 6 11 13 5"/></svg>
                          : <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#f87171" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="4" y1="4" x2="12" y2="12"/><line x1="12" y1="4" x2="4" y2="12"/></svg>
                      }
                    </div>
                    <div className="flex justify-center">
                      {row.themLabel
                        ? <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: 'rgba(248,113,113,0.12)', color: '#f87171' }}>{row.themLabel}</span>
                        : row.them
                          ? <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 8 6 11 13 5"/></svg>
                          : <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#f87171" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="4" y1="4" x2="12" y2="12"/><line x1="12" y1="4" x2="4" y2="12"/></svg>
                      }
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Final CTA ────────────────────────────────────────────── */}
            <div className="rounded-3xl p-10 text-center mb-8"
              style={{ background: 'linear-gradient(135deg, rgba(212,175,55,0.12) 0%, rgba(212,175,55,0.05) 100%)', border: '1px solid rgba(212,175,55,0.25)' }}>
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-5 font-bold text-lg font-mono"
                style={{ background: 'var(--gold)', color: '#000', clipPath: 'polygon(50% 0%,100% 25%,100% 75%,50% 100%,0% 75%,0% 25%)' }}>AM</div>
              <h3 className="font-serif text-3xl text-white mb-3">Ready to invest smarter?</h3>
              <p className="text-sm mb-8 max-w-sm mx-auto" style={{ color: 'rgba(255,255,255,0.45)' }}>
                Join investors who already use AlphaMetric to research stocks, track portfolios, and plan their financial future — for free.
              </p>
              <div className="flex items-center justify-center gap-4">
                <Link href="/auth/signup"
                  className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-bold no-underline transition-all"
                  style={{ background: 'var(--gold)', color: '#000' }}>
                  Create free account →
                </Link>
                <Link href="/auth/login"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold no-underline"
                  style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', color: '#fff' }}>
                  Sign in
                </Link>
              </div>
              <p className="text-[11px] mt-4" style={{ color: 'rgba(255,255,255,0.25)' }}>
                No credit card · No trial · Cancel anytime
              </p>
            </div>

          </div>
        </div>
      </div>
    </div>
  )
}
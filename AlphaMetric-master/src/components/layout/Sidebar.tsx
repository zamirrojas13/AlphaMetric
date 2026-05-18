'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import type { User } from '@supabase/supabase-js'

const IconDashboard = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1" y="1" width="6" height="6" rx="1"/><rect x="9" y="1" width="6" height="6" rx="1"/>
    <rect x="1" y="9" width="6" height="6" rx="1"/><rect x="9" y="9" width="6" height="6" rx="1"/>
  </svg>
)
const IconPortfolio = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1" y="5" width="14" height="10" rx="1.5"/><path d="M5 5V3.5A1.5 1.5 0 0 1 6.5 2h3A1.5 1.5 0 0 1 11 3.5V5"/>
  </svg>
)
const IconWatchlist = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5Z"/><circle cx="8" cy="8" r="2"/>
  </svg>
)
const IconBarChart = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 14V8m4 6V5m4 9V3m4 11V7"/>
  </svg>
)
const IconTrophy = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 2h6v5a3 3 0 0 1-6 0V2Z"/><path d="M5 4H3a2 2 0 0 0 0 4h2"/><path d="M11 4h2a2 2 0 0 1 0 4h-2"/>
    <path d="M8 10v3m-2 1h4"/>
  </svg>
)
const IconWealth = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12 L4 8 L7 10 L10 5 L13 7 L15 3"/>
    <path d="M1 14 h14"/>
    <path d="M13 3 h2 v2"/>
  </svg>
)
const IconFilter = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 4h12M4 8h8M6 12h4"/>
  </svg>
)
const IconScale = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 2v12m-6 0h12"/><path d="M2 6l3-3 3 3"/><path d="M8 6l3-3 3 3"/>
    <path d="M2 9a3 3 0 0 0 6 0"/><path d="M8 9a3 3 0 0 0 6 0"/>
  </svg>
)
const IconSparkle = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 1v3M8 12v3M1 8h3M12 8h3M3.05 3.05l2.12 2.12M10.83 10.83l2.12 2.12M10.83 5.17l2.12-2.12M3.05 12.95l2.12-2.12"/>
  </svg>
)
const IconCalculator = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="1" width="12" height="14" rx="1.5"/><rect x="4" y="3" width="8" height="3" rx="0.5"/>
    <circle cx="5" cy="9" r="0.75" fill="currentColor" stroke="none"/><circle cx="8" cy="9" r="0.75" fill="currentColor" stroke="none"/>
    <circle cx="11" cy="9" r="0.75" fill="currentColor" stroke="none"/><circle cx="5" cy="12" r="0.75" fill="currentColor" stroke="none"/>
    <circle cx="8" cy="12" r="0.75" fill="currentColor" stroke="none"/><circle cx="11" cy="12" r="0.75" fill="currentColor" stroke="none"/>
  </svg>
)
const IconPerson = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="8" cy="5" r="3"/><path d="M2 14c0-3.314 2.686-6 6-6s6 2.686 6 6"/>
  </svg>
)
const IconTarget = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="3"/><circle cx="8" cy="8" r="0.75" fill="currentColor" stroke="none"/>
  </svg>
)
const IconNewspaper = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1" y="2" width="14" height="12" rx="1.5"/><path d="M4 6h8M4 9h5M4 12h3"/>
  </svg>
)
const IconCompare = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1" y="9" width="3.5" height="5" rx="0.75"/>
    <rect x="6.25" y="5" width="3.5" height="9" rx="0.75"/>
    <rect x="11.5" y="2" width="3.5" height="12" rx="0.75"/>
    <path d="M1 14h14" strokeWidth="1"/>
  </svg>
)

const NAV = [
  { section:'Overview', items:[
    { href:'/dashboard',       icon:<IconDashboard />, label:'Dashboard' },
    { href:'/portfolio',       icon:<IconPortfolio />, label:'My Portfolio' },
    { href:'/watchlist',       icon:<IconWatchlist />, label:'Watchlist' },
    { href:'/wealth',          icon:<IconWealth />,    label:'Wealth Planner' },
  ]},
  { section:'Analysis', items:[
    { href:'/radar',           icon:<IconTarget />,     label:'Radar',            badge:'AI' },
    { href:'/portfolio-compare', icon:<IconScale />,     label:'Portfolio Compare' },
    { href:'/market',            icon:<IconBarChart />,   label:'Market Comparison' },
    { href:'/compare',           icon:<IconCompare />,   label:'Stock Comparison' },
    { href:'/screener',        icon:<IconFilter />,     label:'Stock Screener' },
  ]},
  { section:'Research', items:[
    { href:'/stock/AAPL/valuation', icon:<IconScale />,      label:'Valuation Score' },
    { href:'/reports',              icon:<IconSparkle />,    label:'AI Reports', badge:'AI' },
    { href:'/dcf',                  icon:<IconCalculator />, label:'DCF Calculator' },
  ]},
  { section:'Market Data', items:[
    { href:'/stock/AAPL', icon:<IconPerson />,    label:'Insider Trades' },
    { href:'/stock/AAPL', icon:<IconTarget />,    label:'Analyst Targets' },
    { href:'/news',       icon:<IconNewspaper />, label:'News Feed' },
  ]},
]

const POPULAR = [
  {symbol:'AAPL', name:'Apple Inc.'},{symbol:'MSFT', name:'Microsoft'},
  {symbol:'GOOGL',name:'Alphabet'}, {symbol:'NVDA', name:'NVIDIA'},
  {symbol:'AMZN', name:'Amazon'},   {symbol:'META', name:'Meta Platforms'},
  {symbol:'TSLA', name:'Tesla'},    {symbol:'JPM',  name:'JPMorgan Chase'},
  {symbol:'V',    name:'Visa'},     {symbol:'QCOM', name:'Qualcomm'},
]

const RECENT_KEY = 'alphametrics-recent-stocks'

export default function Sidebar() {
  const pathname = usePathname()
  const router   = useRouter()
  const [open, setOpen]         = useState(false)
  const [query, setQuery]       = useState('')
  const [results, setResults]   = useState<{symbol:string;name:string}[]>([])
  const [recent, setRecent]     = useState<{symbol:string;name:string}[]>([])
  const [sel, setSel]           = useState(0)
  const [loading, setLoading]   = useState(false)
  const [user, setUser]         = useState<User | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const ref    = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  // Load current user
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data }) => setUser(data.user))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null)
    })
    return () => subscription.unsubscribe()
  }, [])

  // Close menu on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    if (menuOpen) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [menuOpen])

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/auth/login')
  }

  // Derive display name + initials
  const displayName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'My Account'
  const initials    = displayName.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase()
  const avatarUrl   = user?.user_metadata?.avatar_url as string | undefined

  useEffect(()=>{
    if(open){
      try { const s=localStorage.getItem(RECENT_KEY); if(s) setRecent(JSON.parse(s)) } catch{}
      setTimeout(()=>ref.current?.focus(),50)
    }
  },[open])

  useEffect(()=>{
    if(!query){setResults([]);return}
    const t=setTimeout(async()=>{
      setLoading(true)
      try{
        const r=await fetch(`/api/search?q=${encodeURIComponent(query)}`)
        const d=await r.json()
        setResults(Array.isArray(d)?d:[])
      }catch{setResults([])}finally{setLoading(false)}
    },250)
    return()=>clearTimeout(t)
  },[query])

  useEffect(()=>{
    const h=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key==='k'){e.preventDefault();setOpen(true)}}
    window.addEventListener('keydown',h)
    return()=>window.removeEventListener('keydown',h)
  },[])

  const close=()=>{setOpen(false);setQuery('');setResults([])}
  const displayedRecent  = query ? [] : recent
  const displayedPopular = query ? [] : POPULAR.filter(p=>!recent.some(r=>r.symbol===p.symbol))
  const displayed        = query ? results : [...displayedRecent, ...displayedPopular]

  return(<>
    <aside className="w-60 flex-shrink-0 h-screen fixed left-0 top-0 z-50 flex flex-col overflow-y-auto"
      style={{background:'var(--bg2)',borderRight:'1px solid var(--border-dim)'}}>
      <Link href="/dashboard" className="flex items-center px-4 h-16 border-b border-white/[0.06]">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 268 64" fill="none" className="h-11 w-auto">
          {/* A letterform */}
          <path d="M10 54 L30 10 L34 10 L54 54 L46 54 L42.6 46 L21.4 46 L18 54 Z M24.6 39 L39.4 39 L32 22 Z" fill="#FBFAF6"/>
          {/* Gold bar chart */}
          <rect x="25.5" y="36" width="3.6" height="6" fill="#D9B26A"/>
          <rect x="30.2" y="32" width="3.6" height="10" fill="#D9B26A"/>
          <rect x="34.9" y="27" width="3.6" height="15" fill="#D9B26A"/>
          {/* Gold trend line + arrow */}
          <path d="M22 31 L31 26 L40 22 L50 16" stroke="#D9B26A" strokeWidth="2.4" strokeLinecap="round" fill="none"/>
          <path d="M46 14 L51 15.5 L49.5 20.5" stroke="#D9B26A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
          {/* Wordmark */}
          <text x="74" y="42" fontFamily="Inter Tight, Inter, sans-serif" fontSize="28" fontWeight="700" fill="#FBFAF6" letterSpacing="-0.5">
            Alpha<tspan fontWeight="400" fill="#D9B26A">Metric</tspan>
          </text>
        </svg>
      </Link>

      <div className="px-3 pt-3">
        <button onClick={()=>setOpen(true)} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-all"
          style={{background:'var(--surface)',border:'1px solid var(--border-dim)',color:'var(--text-faint)'}}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0"><circle cx="7" cy="7" r="5"/><path d="M11 11l3 3"/></svg><span className="flex-1 text-left">Search any stock…</span>
          <kbd className="text-[9px] px-1.5 py-0.5 rounded" style={{background:'var(--bg)',border:'1px solid var(--border-dim)'}}>⌘K</kbd>
        </button>
      </div>

      <div className="flex-1 py-2 overflow-y-auto">
        {NAV.map(({section,items})=>(
          <div key={section} className="px-3 py-2">
            <div className="text-[9px] uppercase tracking-[1.5px] font-semibold px-2 mb-1" style={{color:'var(--text-faint)'}}>{section}</div>
            {items.map(({href,icon,label,badge})=>{
              const active=pathname===href||(href!=='/dashboard'&&pathname.startsWith(href))
              return(<Link key={label} href={href}
                className={cn('flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium mb-px transition-all relative',
                  active?'text-[var(--ai)]':'text-[var(--text-dim)] hover:bg-white/[0.04] hover:text-[var(--text)]')}
                style={active?{background:'var(--ai-dim)'}:{}}>
                {active&&<span className="absolute left-0 top-[20%] bottom-[20%] w-[3px] rounded-r-sm" style={{background:'var(--ai)'}}/>}
                <span className="w-5 flex items-center justify-center flex-shrink-0">{icon}</span>
                <span className="flex-1">{label}</span>
                {badge&&<span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full text-white" style={{background:'var(--ai)'}}>{badge}</span>}
              </Link>)
            })}
          </div>
        ))}
      </div>

      <div className="p-3 border-t border-white/[0.06]" ref={menuRef}>
        {/* User profile menu */}
        {menuOpen && (
          <div className="mb-2 rounded-xl overflow-hidden shadow-xl"
            style={{background:'var(--surface2)',border:'1px solid var(--border)'}}>
            <div className="px-3 py-2.5 border-b border-white/[0.06]">
              <div className="text-[12px] font-semibold truncate">{displayName}</div>
              <div className="text-[10px] truncate" style={{color:'var(--text-faint)'}}>{user?.email}</div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[13px] transition-all hover:bg-white/[0.04] text-left"
              style={{color:'#f87171'}}
            >
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 2H3a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/><path d="M11 11l3-3-3-3"/><path d="M14 8H6"/>
              </svg>
              Sign out
            </button>
          </div>
        )}

        <button
          onClick={() => setMenuOpen(m => !m)}
          className="w-full flex items-center gap-2.5 p-2 rounded-lg cursor-pointer hover:bg-white/[0.04] transition-all"
        >
          {/* Avatar */}
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={displayName} className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
          ) : (
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-bold flex-shrink-0 text-black"
              style={{background:'linear-gradient(135deg,var(--gold),#c9a227)'}}>
              {initials}
            </div>
          )}
          <div className="flex-1 min-w-0 text-left">
            <div className="text-[13px] font-semibold truncate">{displayName}</div>
            <div className="text-[10px] flex items-center gap-1.5 truncate" style={{color:'var(--text-faint)'}}>
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block flex-shrink-0"/>
              <span className="truncate">{user?.email ?? 'Not signed in'}</span>
            </div>
          </div>
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
            style={{color:'var(--text-faint)',flexShrink:0,transform:menuOpen?'rotate(180deg)':'none',transition:'transform 0.2s'}}>
            <path d="M4 6l4 4 4-4"/>
          </svg>
        </button>
      </div>
    </aside>

    {open&&(
      <div className="fixed inset-0 z-[100] flex items-start justify-center pt-24"
        style={{background:'rgba(0,0,0,0.75)',backdropFilter:'blur(8px)'}} onClick={close}>
        <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl"
          style={{background:'var(--surface2)',border:'1px solid var(--border)'}} onClick={e=>e.stopPropagation()}>
          <div className="flex items-center gap-3 px-5 py-4 border-b border-white/[0.06]">
            <span style={{color:'var(--text-faint)'}}>
              {loading
                ? <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="animate-spin"><path d="M8 2a6 6 0 0 1 6 6"/></svg>
                : <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="7" cy="7" r="5"/><path d="M11 11l3 3"/></svg>
              }
            </span>
            <input ref={ref} className="flex-1 bg-transparent text-[15px] outline-none"
              style={{color:'var(--text)',fontFamily:'Poppins,sans-serif'}}
              placeholder="Search any stock — Apple, NVDA, Tesla…"
              value={query} onChange={e=>{setQuery(e.target.value);setSel(0)}}
              onKeyDown={e=>{
                if(e.key==='ArrowDown'){e.preventDefault();setSel(s=>Math.min(s+1,displayed.length-1))}
                if(e.key==='ArrowUp'){e.preventDefault();setSel(s=>Math.max(s-1,0))}
                if(e.key==='Escape')close()
              }}/>
            <kbd className="text-[10px] px-1.5 py-0.5 rounded cursor-pointer"
              style={{background:'var(--bg)',color:'var(--text-faint)',border:'1px solid var(--border-dim)'}}
              onClick={close}>ESC</kbd>
          </div>
          <div className="py-2 max-h-80 overflow-y-auto">
            {query&&results.length===0&&!loading&&(
              <div className="px-4 py-4 text-[13px]" style={{color:'var(--text-faint)'}}>No results for &quot;{query}&quot;</div>
            )}
            {query&&displayed.map((r,i)=>(
              <Link key={r.symbol} href={`/stock/${r.symbol}`} onClick={close}
                className="flex items-center gap-3 px-4 py-2.5 transition-colors"
                style={{background:i===sel?'var(--ai-dim)':'transparent',color:'var(--text)'}}
                onMouseEnter={()=>setSel(i)}>
                <span className="font-mono text-[13px] font-semibold w-16" style={{color:i===sel?'var(--ai)':'var(--gold)'}}>{r.symbol}</span>
                <span className="text-[13px] flex-1" style={{color:'var(--text-dim)'}}>{r.name}</span>
                <span className="text-[11px]" style={{color:'var(--text-faint)'}}>→</span>
              </Link>
            ))}
            {!query&&displayedRecent.length>0&&(
              <>
                <div className="px-4 pt-1 pb-1 text-[10px] uppercase tracking-widest flex items-center justify-between" style={{color:'var(--text-faint)'}}>
                  <span>Recent</span>
                  <button className="text-[9px] hover:opacity-70" onClick={()=>{localStorage.removeItem(RECENT_KEY);setRecent([])}}>Clear</button>
                </div>
                {displayedRecent.map((r,i)=>(
                  <Link key={r.symbol} href={`/stock/${r.symbol}`} onClick={close}
                    className="flex items-center gap-3 px-4 py-2.5 transition-colors"
                    style={{background:i===sel?'var(--ai-dim)':'transparent',color:'var(--text)'}}
                    onMouseEnter={()=>setSel(i)}>
                    <span className="font-mono text-[13px] font-semibold w-16" style={{color:i===sel?'var(--ai)':'var(--gold)'}}>{r.symbol}</span>
                    <span className="text-[13px] flex-1" style={{color:'var(--text-dim)'}}>{r.name}</span>
                    <span className="text-[11px]" style={{color:'var(--text-faint)'}}>→</span>
                  </Link>
                ))}
                {displayedPopular.length>0&&<div className="mx-4 my-1" style={{borderBottom:'1px solid var(--border-dim)'}}/>}
              </>
            )}
            {!query&&displayedPopular.length>0&&(
              <>
                <div className="px-4 pb-1 pt-1 text-[10px] uppercase tracking-widest" style={{color:'var(--text-faint)'}}>Popular</div>
                {displayedPopular.map((r,i)=>(
                  <Link key={r.symbol} href={`/stock/${r.symbol}`} onClick={close}
                    className="flex items-center gap-3 px-4 py-2.5 transition-colors"
                    style={{background:(displayedRecent.length+i)===sel?'var(--ai-dim)':'transparent',color:'var(--text)'}}
                    onMouseEnter={()=>setSel(displayedRecent.length+i)}>
                    <span className="font-mono text-[13px] font-semibold w-16" style={{color:(displayedRecent.length+i)===sel?'var(--ai)':'var(--gold)'}}>{r.symbol}</span>
                    <span className="text-[13px] flex-1" style={{color:'var(--text-dim)'}}>{r.name}</span>
                    <span className="text-[11px]" style={{color:'var(--text-faint)'}}>→</span>
                  </Link>
                ))}
              </>
            )}
          </div>
          <div className="px-4 py-2.5 border-t border-white/[0.06] flex gap-4 text-[10px]" style={{color:'var(--text-faint)'}}>
            <span>↑↓ Navigate</span><span>↵ Select</span><span>ESC Close</span>
          </div>
        </div>
      </div>
    )}
  </>)
}
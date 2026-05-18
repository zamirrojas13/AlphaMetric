'use client'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import StockLogo from './StockLogo'

async function searchAll(query: string): Promise<Array<{ symbol: string; name: string }>> {
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`)
    if (res.ok) return res.json()
  } catch { /* ignore */ }
  return []
}

const POPULAR = ['AAPL','MSFT','GOOGL','NVDA','AMZN','META','TSLA','BRK.B','JPM','V']
const RECENT_KEY = 'alphametrics-recent-stocks'

export default function StockSearch({ onClose }: { onClose: () => void }) {
  const [query,   setQuery]   = useState('')
  const [results, setResults] = useState<Array<{ symbol: string; name: string }>>([])
  const [recent,  setRecent]  = useState<Array<{ symbol: string; name: string }>>([])
  const [selected, setSelected] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const router   = useRouter()

  useEffect(() => { inputRef.current?.focus() }, [])

  useEffect(() => {
    try {
      const saved = localStorage.getItem(RECENT_KEY)
      if (saved) setRecent(JSON.parse(saved))
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    if (!query) { setResults([]); return }
    const t = setTimeout(async () => {
      const r = await searchAll(query)
      setResults(r.slice(0, 8))
    }, 200)
    return () => clearTimeout(t)
  }, [query])

  const navigate = (sym: string, name = '') => {
    try {
      const updated = [{ symbol: sym, name }, ...recent.filter(r => r.symbol !== sym)].slice(0, 6)
      localStorage.setItem(RECENT_KEY, JSON.stringify(updated))
    } catch { /* ignore */ }
    router.push(`/stock/${sym}`)
    onClose()
  }

  // When no query: show recent (if any) then popular
  const displayedRecent  = query ? [] : recent
  const displayedPopular = query ? [] : POPULAR.filter(s => !recent.some(r => r.symbol === s)).map(s => ({ symbol: s, name: '' }))
  const displayedResults = query ? results : []

  // Flat list for keyboard nav
  const allDisplayed = query ? displayedResults : [...displayedRecent, ...displayedPopular]

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(s => Math.min(s + 1, allDisplayed.length - 1)) }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)) }
    if (e.key === 'Enter') {
      if (allDisplayed[selected]) navigate(allDisplayed[selected].symbol, allDisplayed[selected].name)
      else if (query.trim()) navigate(query.trim().toUpperCase())
    }
    if (e.key === 'Escape') onClose()
  }

  const renderItem = (r: { symbol: string; name: string }, i: number) => (
    <button
      key={r.symbol}
      className="w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors"
      style={{ background: i === selected ? 'var(--ai-dim)' : 'transparent', color: 'var(--text)' }}
      onClick={() => navigate(r.symbol, r.name)}
      onMouseEnter={() => setSelected(i)}
    >
      <StockLogo symbol={r.symbol} size={28} rounded="rounded-md" />
      <div className="flex flex-col items-start">
        <span className="font-mono text-[13px] font-semibold" style={{ color: i === selected ? 'var(--ai)' : 'var(--gold)' }}>{r.symbol}</span>
        {r.name && <span className="text-[11px]" style={{ color: 'var(--text-dim)' }}>{r.name}</span>}
      </div>
    </button>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-24" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }} onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl"
        style={{ background: 'var(--surface2)', border: '1px solid var(--border)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-white/[0.06]">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" style={{ color: 'var(--text-faint)', flexShrink: 0 }}><circle cx="6.5" cy="6.5" r="5"/><path d="M10.5 10.5 14 14"/></svg>
          <input
            ref={inputRef}
            className="flex-1 bg-transparent text-[15px] outline-none"
            style={{ color: 'var(--text)', fontFamily: 'Poppins, sans-serif' }}
            placeholder="Search stocks — AAPL, Apple, ticker…"
            value={query}
            onChange={e => { setQuery(e.target.value); setSelected(0) }}
            onKeyDown={handleKey}
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: 'var(--bg)', color: 'var(--text-faint)', border: '1px solid var(--border-dim)' }}>ESC</kbd>
        </div>

        <div className="py-2 max-h-[420px] overflow-y-auto">
          {!query && displayedRecent.length > 0 && (
            <>
              <div className="px-4 pt-1 pb-1 text-[10px] uppercase tracking-widest flex items-center justify-between" style={{ color: 'var(--text-faint)' }}>
                <span>Recent</span>
                <button
                  className="text-[9px] hover:opacity-70 transition-opacity"
                  onClick={() => { localStorage.removeItem(RECENT_KEY); setRecent([]) }}
                >
                  Clear
                </button>
              </div>
              {displayedRecent.map((r, i) => renderItem(r, i))}
              <div className="mx-4 my-1.5" style={{ borderBottom: '1px solid var(--border-dim)' }} />
            </>
          )}

          {!query && (
            <div className="px-4 pb-1 pt-1 text-[10px] uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>Popular</div>
          )}

          {query
            ? displayedResults.map((r, i) => renderItem(r, i))
            : displayedPopular.map((r, i) => renderItem(r, i + displayedRecent.length))
          }

          {query && displayedResults.length === 0 && (
            <div className="px-4 py-6 text-center text-[12px]" style={{ color: 'var(--text-faint)' }}>No results for "{query}"</div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-white/[0.06] flex gap-4 text-[10px]" style={{ color: 'var(--text-faint)' }}>
          <span>↑↓ Navigate</span><span>↵ Select</span><span>ESC Close</span>
        </div>
      </div>
    </div>
  )
}
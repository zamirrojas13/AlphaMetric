'use client'
import { useState, useEffect, useRef } from 'react'
import StockLogo from './StockLogo'

interface Result { symbol: string; name: string }

interface Props {
  value: string
  onChange: (symbol: string, name: string) => void
  placeholder?: string
  autoFocus?: boolean
  className?: string
  style?: React.CSSProperties
  inputStyle?: React.CSSProperties
  onEnter?: () => void
  onEscape?: () => void
}

export default function SymbolAutocomplete({
  value, onChange, placeholder = 'e.g. AAPL or Apple',
  autoFocus, className, style, inputStyle,
  onEnter, onEscape,
}: Props) {
  const [query,    setQuery]    = useState(value)
  const [results,  setResults]  = useState<Result[]>([])
  const [open,     setOpen]     = useState(false)
  const [selected, setSelected] = useState(0)
  const inputRef  = useRef<HTMLInputElement>(null)
  const wrapRef   = useRef<HTMLDivElement>(null)

  // Sync external value resets (e.g. after form submit)
  useEffect(() => { setQuery(value) }, [value])

  // Debounced search
  useEffect(() => {
    if (!query || query.length < 1) { setResults([]); setOpen(false); return }
    const t = setTimeout(async () => {
      try {
        const res  = await fetch(`/api/search?q=${encodeURIComponent(query)}`)
        const data = await res.json()
        setResults((data as Result[]).slice(0, 8))
        setOpen(true)
        setSelected(0)
      } catch { setResults([]) }
    }, 200)
    return () => clearTimeout(t)
  }, [query])

  // Close on outside click
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [])

  function pick(r: Result) {
    setQuery(r.symbol)
    onChange(r.symbol, r.name)
    setOpen(false)
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(s => Math.min(s + 1, results.length - 1)) }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)) }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (open && results[selected]) { pick(results[selected]); return }
      onEnter?.()
    }
    if (e.key === 'Escape') {
      setOpen(false)
      onEscape?.()
    }
  }

  return (
    <div ref={wrapRef} style={{ position: 'relative', ...style }} className={className}>
      <input
        ref={inputRef}
        autoFocus={autoFocus}
        value={query}
        placeholder={placeholder}
        style={inputStyle}
        onChange={e => {
          const v = e.target.value
          setQuery(v)
          // If user clears or types a new string, reset the committed value
          onChange(v.toUpperCase(), '')
        }}
        onKeyDown={handleKey}
        onFocus={() => { if (results.length > 0) setOpen(true) }}
        autoComplete="off"
        spellCheck={false}
      />
      {open && results.length > 0 && (
        <div
          style={{
            position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 9999,
            background: 'var(--surface2)', border: '1px solid var(--border)',
            borderRadius: 10, boxShadow: '0 8px 32px rgba(0,0,0,0.45)', overflow: 'hidden',
          }}
        >
          {results.map((r, i) => (
            <button
              key={r.symbol}
              type="button"
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                padding: '8px 12px', textAlign: 'left', cursor: 'pointer',
                background: i === selected ? 'var(--ai-dim)' : 'transparent',
                border: 'none', color: 'var(--text)',
              }}
              onMouseEnter={() => setSelected(i)}
              onMouseDown={e => { e.preventDefault(); pick(r) }}
            >
              <StockLogo symbol={r.symbol} size={24} rounded="rounded-md" />
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                <span style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 600, color: i === selected ? 'var(--ai)' : 'var(--gold)' }}>
                  {r.symbol}
                </span>
                {r.name && (
                  <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>{r.name}</span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
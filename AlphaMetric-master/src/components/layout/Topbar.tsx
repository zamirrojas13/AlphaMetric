'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

interface TopbarProps {
  symbol?: string
  price?: number
  change?: number
  extra?: React.ReactNode
}

function ThemeToggle() {
  const [dark, setDark] = useState(true)

  useEffect(() => {
    const saved = localStorage.getItem('alphametrics-theme')
    const isDark = saved !== 'light'
    setDark(isDark)
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light')
  }, [])

  const toggle = () => {
    const next = dark ? 'light' : 'dark'
    setDark(!dark)
    document.documentElement.setAttribute('data-theme', next)
    localStorage.setItem('alphametrics-theme', next)
  }

  return (
    <button
      onClick={toggle}
      aria-label="Toggle theme"
      className="relative w-[46px] h-[24px] rounded-full transition-colors duration-300 flex-shrink-0"
      style={{ background: dark ? 'var(--surface2)' : 'var(--gold)' }}
    >
      {/* Track icons */}
      <span className="absolute left-1.5 top-1/2 -translate-y-1/2 pointer-events-none select-none">
        <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M14 10A6 6 0 0 1 6 2a6 6 0 1 0 8 8Z"/></svg>
      </span>
      <span className="absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none select-none">
        <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><circle cx="8" cy="8" r="3"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2M3.05 3.05l1.41 1.41M11.54 11.54l1.41 1.41M3.05 12.95l1.41-1.41M11.54 4.46l1.41-1.41"/></svg>
      </span>
      {/* Thumb */}
      <span
        className="absolute top-[2px] w-[20px] h-[20px] rounded-full shadow transition-all duration-300"
        style={{
          left: dark ? '2px' : 'calc(100% - 22px)',
          background: dark ? 'var(--gold)' : '#fff',
        }}
      />
    </button>
  )
}

export default function Topbar({ symbol, price, change, extra }: TopbarProps) {
  const pathname = usePathname()

  // Build breadcrumbs from path
  const segments = pathname.split('/').filter(Boolean)
  const crumbs = segments.map((seg, i) => {
    const href = '/' + segments.slice(0, i + 1).join('/')
    const label = seg.charAt(0).toUpperCase() + seg.slice(1)
    return { href, label }
  })

  return (
    <header
      className="h-16 flex items-center px-8 gap-4 sticky top-0 z-40 backdrop-blur-xl"
      style={{
        background: 'color-mix(in srgb, var(--bg) 95%, transparent)',
        borderBottom: '1px solid var(--border-dim)',
      }}
    >
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-2 text-[13px]" style={{ color: 'var(--text-dim)' }}>
        <Link href="/dashboard" className="hover:text-[var(--gold)] transition-colors">Dashboard</Link>
        {crumbs.slice(1).map((c, i) => (
          <span key={c.href} className="flex items-center gap-2">
            <span style={{ color: 'var(--text-faint)' }}>›</span>
            {i === crumbs.length - 2 ? (
              <span style={{ color: 'var(--text)', fontWeight: 600 }}>{c.label}</span>
            ) : (
              <Link href={c.href} className="hover:text-[var(--gold)] transition-colors">{c.label}</Link>
            )}
          </span>
        ))}
      </nav>

      {extra}

      <div className="ml-auto flex items-center gap-3">
        {/* Stock pill */}
        {symbol && price !== undefined && (
          <div
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg"
            style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)' }}
          >
            <span className="font-mono text-[13px] font-semibold">{symbol}</span>
            <span className="font-mono text-[13px]" style={{ color: 'var(--text-dim)' }}>
              ${price.toFixed(2)}
            </span>
            {change !== undefined && (
              <span
                className="font-mono text-[12px]"
                style={{ color: change >= 0 ? 'var(--green)' : 'var(--red)' }}
              >
                {change >= 0 ? '▲' : '▼'} {Math.abs(change).toFixed(2)}%
              </span>
            )}
          </div>
        )}

        <ThemeToggle />

        {/* Notifications */}
        <button
          className="w-9 h-9 rounded-lg flex items-center justify-center text-sm relative transition-all"
          style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)', color: 'var(--text-dim)' }}
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8 1a5 5 0 0 1 5 5v3l1.5 2H1.5L3 9V6a5 5 0 0 1 5-5Z"/><path d="M6.5 13.5a1.5 1.5 0 0 0 3 0"/></svg>
          <span
            className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full border-2"
            style={{ background: 'var(--gold)', borderColor: 'var(--bg)' }}
          />
        </button>

        {/* Avatar */}
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center text-sm cursor-pointer"
          style={{ background: 'linear-gradient(135deg, var(--gold), #7B5EEA)' }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="5" r="3"/><path d="M2 14c0-3.314 2.686-6 6-6s6 2.686 6 6"/></svg>
        </div>
      </div>
    </header>
  )
}
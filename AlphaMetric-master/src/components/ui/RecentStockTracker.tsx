'use client'
import { useEffect } from 'react'

const RECENT_KEY = 'alphametrics-recent-stocks'

export default function RecentStockTracker({ symbol, name }: { symbol: string; name: string }) {
  useEffect(() => {
    try {
      const saved = localStorage.getItem(RECENT_KEY)
      const existing: Array<{ symbol: string; name: string }> = saved ? JSON.parse(saved) : []
      const updated = [{ symbol, name }, ...existing.filter(r => r.symbol !== symbol)].slice(0, 6)
      localStorage.setItem(RECENT_KEY, JSON.stringify(updated))
    } catch { /* ignore */ }
  }, [symbol, name])

  return null
}
'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { PortfolioHolding, DCFInputs, ReportType } from '@/types'

// ─── Portfolio Store ──────────────────────────────────────
interface PortfolioStore {
  holdings:    PortfolioHolding[]
  setHoldings: (h: PortfolioHolding[]) => void
  addHolding:  (h: PortfolioHolding) => void
  removeHolding: (id: string) => void
}

export const usePortfolioStore = create<PortfolioStore>((set) => ({
  holdings:    [],
  setHoldings: (holdings) => set({ holdings }),
  addHolding:  (h) => set((s) => ({ holdings: [...s.holdings, h] })),
  removeHolding: (id) => set((s) => ({ holdings: s.holdings.filter(h => h.id !== id) })),
}))

// ─── Watchlist Store ──────────────────────────────────────
interface WatchlistStore {
  symbols:    string[]
  toggle:     (symbol: string) => void
  isWatched:  (symbol: string) => boolean
}

export const useWatchlistStore = create<WatchlistStore>()(
  persist(
    (set, get) => ({
      symbols:   [],
      toggle:    (symbol) => set((s) => ({
        symbols: s.symbols.includes(symbol)
          ? s.symbols.filter(sym => sym !== symbol)
          : [...s.symbols, symbol],
      })),
      isWatched: (symbol) => get().symbols.includes(symbol),
    }),
    { name: 'alphametric-watchlist' }
  )
)

// ─── DCF Store ────────────────────────────────────────────
const DEFAULT_DCF: DCFInputs = {
  fcf: 94.1, cash: 162.5, debt: 101.3, shares: 15.43,
  growth1: 9.2, growth2: 5.5, termGrowth: 3.5, wacc: 8.5,
  mos: 15, years: 10,
}

interface DCFStore {
  inputs:    DCFInputs
  setInputs: (i: Partial<DCFInputs>) => void
  reset:     () => void
}

export const useDCFStore = create<DCFStore>()(
  persist(
    (set) => ({
      inputs:    DEFAULT_DCF,
      setInputs: (i) => set((s) => ({ inputs: { ...s.inputs, ...i } })),
      reset:     () => set({ inputs: DEFAULT_DCF }),
    }),
    { name: 'alphametric-dcf' }
  )
)

// ─── AI Reports Store ────────────────────────────────────
interface ReportHistoryItem {
  id:        string
  symbol:    string
  type:      ReportType
  content:   string
  verdict:   string
  createdAt: string
}

interface ReportsStore {
  history:      ReportHistoryItem[]
  activeReport: ReportHistoryItem | null
  addReport:    (r: ReportHistoryItem) => void
  setActive:    (r: ReportHistoryItem | null) => void
}

export const useReportsStore = create<ReportsStore>()(
  persist(
    (set) => ({
      history:      [],
      activeReport: null,
      addReport:    (r) => set((s) => ({ history: [r, ...s.history].slice(0, 50) })),
      setActive:    (r) => set({ activeReport: r }),
    }),
    { name: 'alphametric-reports' }
  )
)

// ─── UI Store ────────────────────────────────────────────
interface UIStore {
  sidebarOpen:    boolean
  searchOpen:     boolean
  toggleSidebar:  () => void
  openSearch:     () => void
  closeSearch:    () => void
}

export const useUIStore = create<UIStore>((set) => ({
  sidebarOpen:   true,
  searchOpen:    false,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  openSearch:    () => set({ searchOpen: true }),
  closeSearch:   () => set({ searchOpen: false }),
}))
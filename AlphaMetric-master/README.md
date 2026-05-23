# AlphaMetric

> Institutional-grade stock research & personal finance platform — built with Next.js 15, TypeScript, Tailwind CSS, Recharts, and Supabase.

![AlphaMetric](https://img.shields.io/badge/Next.js-15-black?logo=next.js) ![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript) ![Tailwind](https://img.shields.io/badge/Tailwind-3-38bdf8?logo=tailwindcss)

---

## What It Does

AlphaMetric is a full personal finance + stock research dashboard with eight main tabs:

| Tab | What It Does |
|---|---|
| **Dashboard** | Market overview, news feed, portfolio snapshot |
| **My Portfolio** | Holdings tracker with scenario analysis, DCF estimates, growth DNA, risk scorecard |
| **Watchlist** | Multi-list watchlist with health score, earnings radar, analyst consensus, insider activity |
| **Wealth Planner** | FIRE calculator, net worth tracker, budget, Monte Carlo, AI Wealth Coach |
| **Radar** | AI-driven stock discovery with Growth+Value / Deep Value / Pure Accelerators screens |
| **Portfolio Compare** | Side-by-side your portfolio vs S&P 500, ARK, QQQ, Dow Jones |
| **Market Comparison** | Broad market metrics and sector performance |
| **Stock Comparison** | Compare any two stocks head-to-head |

Plus research tools: Valuation Score, AI Reports, DCF Calculator, Insider Trades, Analyst Targets, News Feed, Stock Screener.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 App Router (`'use client'` pages) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS + CSS custom properties (`var(--gold)`, `var(--green)`, etc.) |
| Charts | Recharts (BarChart, AreaChart, LineChart, PieChart, RadarChart) |
| Auth | Supabase (email + OAuth) |
| Data API | Financial Modeling Prep (FMP) — real quotes, profiles, financials |
| State | React `useState` / `useEffect` / `useMemo` — no external state library |
| Storage | `localStorage` for watchlists, transactions, wealth profile |

---

## File Structure

```
src/
├── app/                          # Next.js App Router pages
│   ├── layout.tsx                # Root layout (fonts, theme, AppShell)
│   ├── globals.css               # Design tokens, card styles, animations
│   ├── page.tsx                  # Landing page (redirects to /dashboard)
│   │
│   ├── dashboard/page.tsx        # Market overview dashboard
│   ├── portfolio/page.tsx        # My Portfolio — holdings, scenario analysis, DCF
│   ├── watchlist/page.tsx        # Watchlist — multi-list, analysis panels, CSV export
│   ├── wealth/page.tsx           # Wealth Planner — FIRE, net worth, budget, AI coach
│   ├── radar/page.tsx            # Radar — AI stock discovery, screen types, sector tabs
│   ├── portfolio-compare/page.tsx# Portfolio Compare — your holdings vs benchmarks
│   ├── market/page.tsx           # Market Comparison
│   ├── compare/page.tsx          # Stock Comparison (two stocks)
│   ├── screener/page.tsx         # Stock Screener (1000+ equities)
│   │
│   ├── stock/[symbol]/           # Stock deep-dive pages
│   │   ├── page.tsx              # Overview (price, key stats, news)
│   │   ├── financials/           # Income statement, balance sheet, cash flow
│   │   ├── valuation/            # Valuation multiples + score
│   │   └── dcf/                  # DCF calculator for a specific stock
│   │
│   ├── dcf/page.tsx              # Standalone DCF calculator
│   ├── reports/page.tsx          # AI-generated reports
│   ├── news/page.tsx             # News feed
│   ├── market/page.tsx           # Market data
│   ├── super-investors/page.tsx  # Super-investor tracker
│   └── auth/                     # Login / signup pages
│       ├── login/page.tsx
│       └── signup/page.tsx
│
├── components/
│   ├── layout/
│   │   ├── AppShell.tsx          # Sidebar + main content wrapper
│   │   ├── Sidebar.tsx           # Navigation sidebar with search (⌘K)
│   │   └── Topbar.tsx            # Top bar (theme toggle, notifications)
│   │
│   ├── ui/
│   │   ├── StockLogo.tsx         # Stock ticker logo with fallback initials
│   │   ├── StockSearch.tsx       # Global search input
│   │   ├── SymbolAutocomplete.tsx# Autocomplete dropdown for stock symbols
│   │   ├── CountUp.tsx           # Animated number counter
│   │   ├── ProGate.tsx           # Pro-plan feature gate component
│   │   └── RecentStockTracker.tsx# Recently viewed stocks tracker
│   │
│   └── stock/
│       ├── DCFCalculator.tsx     # Reusable DCF calculator component
│       ├── StockOverviewCard.tsx  # Stock summary card
│       ├── StockIntelCard.tsx    # Intelligence card (news, signals)
│       ├── StockPriceChart.tsx   # Price chart component
│       └── InvestmentThesis.tsx  # AI investment thesis generator
│
└── hooks/
    └── usePlan.ts                # Pro plan detection hook (Supabase)
```

---

## localStorage Keys

The app uses `localStorage` to bridge data between tabs — no backend needed for personal data:

| Key | Used By | Contents |
|---|---|---|
| `am_watchlists_v2` | Watchlist, Radar, Portfolio Compare | Array of `WatchlistDef` — `{ id, name, isPaper?, items[] }` |
| `am_transactions` | My Portfolio, Portfolio Compare, Wealth Planner | Array of `{ sym, name, type, shares, price, date }` |
| `am_wealth_profile` | Wealth Planner | `{ age, currentVal, annualIncome, ... }` |
| `am_portfolio_framework` | My Portfolio | Active investment style tab (`'Value'`, `'Growth'`, etc.) |

---

## Getting Started

### 1. Clone & install

```bash
git clone https://github.com/YOUR_USERNAME/AlphaMetric.git
cd AlphaMetric
npm install
```

### 2. Set up environment variables

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
# Financial Modeling Prep — get a free key at https://financialmodelingprep.com
FMP_API_KEY=your_fmp_key_here

# Supabase — create a project at https://supabase.com
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Optional — Anthropic for AI features
ANTHROPIC_API_KEY=your_anthropic_key
```

> **Note:** The app works without API keys — all pages fall back to rich mock data so you can explore every feature immediately.

### 3. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Design System

All colors are CSS custom properties defined in `globals.css`:

```css
--gold:        #C9A84C   /* primary accent */
--green:       #1DB954   /* positive / gain */
--red:         #E8394D   /* negative / loss */
--surface:     ...       /* card background */
--bg2:         ...       /* page background */
--text:        ...       /* primary text */
--text-dim:    ...       /* secondary text */
--text-faint:  ...       /* tertiary / labels */
--border-dim:  ...       /* subtle borders */
```

Card hover uses a `2px` gold ring: `box-shadow: 0 0 0 2px rgba(212,175,55,0.32)`.

---

## Deploying

### Vercel (recommended)

```bash
npm install -g vercel
vercel
```

Add the environment variables in the Vercel dashboard under **Settings → Environment Variables**.

### Other platforms

```bash
npm run build
npm start
```

---

## License

MIT — fork it, build on it, make it yours.

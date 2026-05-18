# AlphaMetric

Institutional-grade stock research platform built with Next.js 15, TypeScript, and the Financial Modeling Prep API.

---

## Core Features

### Dynamic Segment Engine
The KPIs & Segments tab automatically discovers and renders a company's revenue breakdown — no hardcoded segment names.

- Fetches `/revenue-product-segmentation` and `/revenue-geographic-segmentation` from FMP
- Dynamically extracts segment keys at request time (works for any ticker FMP covers)
- Handles FMP's nested `data` response format and flat arrays interchangeably
- Cleans FMP label noise at render time ("Americas Segment" → "Americas", "iPhone Revenue" → "iPhone")
- Renders collapsible **Product Segments** and **Geographic Segments** sections with trend sparklines and YoY % change
- Graceful empty state for companies that don't report segments

Works out of the box for AAPL (iPhone/Mac/Services/iPad/Wearables), MELI (Product/Service × Argentina/Brazil/Mexico), MSFT (Intelligent Cloud/Productivity/More Personal Computing), GOOGL, AMZN, and hundreds more.

### Metrics & Ratios Tab
Seven collapsible sections pulling from three FMP endpoints merged on date:

| Section | Source |
|---|---|
| Valuation | `/stable/ratios` + `/stable/key-metrics` |
| Profitability & Returns | `/stable/ratios` + `/stable/key-metrics` |
| Liquidity & Leverage | `/stable/ratios` + `/stable/key-metrics` |
| Efficiency | `/stable/ratios` + `/stable/key-metrics` |
| Capital Allocation | `/stable/key-metrics` |
| Per Share | `/stable/key-metrics` |
| Growth Rates | `/stable/financial-growth` |

### Financial Statements
Full Income Statement, Balance Sheet, and Cash Flow Statement with:
- Annual / QoQ / TTM period switching
- YoY % Change overlay
- Sparkline trend indicators
- Multi-row chart comparison (select up to 5 metrics)

### Stock Screener
Filterable table of 1,000+ US-listed equities with real-time price data and 9 sortable fundamental columns (Market Cap, P/E, Net Margin, Gross Margin, ROE, ROIC, D/E).

### DCF Valuation
Interactive discounted cash flow model with editable assumptions and scenario analysis.

---

## Tech Stack

- **Framework**: Next.js 15 App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS + CSS custom properties
- **Data**: Financial Modeling Prep (FMP) Stable API
- **Auth**: Supabase
- **Charts**: Recharts

## Getting Started

```bash
cp .env.example .env.local
# Add FMP_API_KEY and Supabase credentials to .env.local

npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

| Variable | Description |
|---|---|
| `FMP_API_KEY` | Financial Modeling Prep API key |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server only) |

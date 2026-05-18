import AppShell from '@/components/layout/AppShell'
import StockPriceChart from '@/components/stock/StockPriceChart'
import StockOverviewCard from '@/components/stock/StockOverviewCard'
import InvestmentThesis from '@/components/stock/InvestmentThesis'
import StockLogo from '@/components/ui/StockLogo'
import RecentStockTracker from '@/components/ui/RecentStockTracker'
import Link from 'next/link'
import { Suspense } from 'react'
import { Metadata } from 'next'
import {
  getQuote, getProfile, getRatiosTTM, getDCFValuation,
  getAnalystEstimates, getStockNews,
} from '@/lib/fmp'

interface Props { params: Promise<{ symbol: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { symbol } = await params
  return { title: `${symbol.toUpperCase()} — Stock Analysis · AlphaMetric` }
}

// ── helpers ──────────────────────────────────────────────────────────────────

function fmtCap(v?: number | null): string {
  if (!v) return '—'
  if (v >= 1e12) return `$${(v / 1e12).toFixed(2)}T`
  if (v >= 1e9)  return `$${(v / 1e9).toFixed(1)}B`
  return `$${(v / 1e6).toFixed(0)}M`
}

// ── sub-components ────────────────────────────────────────────────────────────

function MetricCard({ label, value, sub, subColor }: { label: string; value: string; sub?: string; subColor?: string }) {
  return (
    <div className="card p-3">
      <div className="text-[9px] uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-faint)' }}>{label}</div>
      <div className="font-mono text-[14px] font-semibold" style={{ color: 'var(--text)' }}>{value}</div>
      {sub && <div className="text-[10px] mt-0.5 font-mono" style={{ color: subColor ?? 'var(--text-faint)' }}>{sub}</div>}
    </div>
  )
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[9px] uppercase tracking-wide mb-0.5" style={{ color: 'var(--text-faint)' }}>{label}</div>
      <div className="text-[12px]" style={{ color: 'var(--text-dim)' }}>{value}</div>
    </div>
  )
}

function BullBearSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 animate-pulse">
      {[0, 1].map(i => (
        <div key={i} className="card p-5" style={{ minHeight: 220 }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-2 h-2 rounded-full" style={{ background: 'var(--border-dim)' }} />
            <div className="h-3 w-20 rounded" style={{ background: 'var(--surface2)' }} />
          </div>
          <div className="space-y-2 mb-4">
            <div className="h-3 rounded w-full" style={{ background: 'var(--surface2)' }} />
            <div className="h-3 rounded w-4/5" style={{ background: 'var(--surface2)' }} />
          </div>
          <div className="space-y-2">
            {[0,1,2,3].map(j => <div key={j} className="h-2.5 rounded w-full" style={{ background: 'var(--surface2)' }} />)}
          </div>
        </div>
      ))}
    </div>
  )
}

// ── page ─────────────────────────────────────────────────────────────────────

export default async function StockPage({ params }: Props) {
  const { symbol } = await params
  const sym = symbol.toUpperCase()

  const [quoteRes, profileRes, ratiosRes, dcfRes, estimatesRes, newsRes] =
    await Promise.allSettled([
      getQuote(sym),
      getProfile(sym),
      getRatiosTTM(sym),
      getDCFValuation(sym),
      getAnalystEstimates(sym, 'annual', 6),
      getStockNews(sym, 6),
    ])

  const quote     = quoteRes.status     === 'fulfilled' ? quoteRes.value     : null
  const profile   = profileRes.status   === 'fulfilled' ? profileRes.value   : null
  const ratiosTTM = ratiosRes.status    === 'fulfilled' ? ratiosRes.value     : null
  const dcfVal    = dcfRes.status       === 'fulfilled' ? dcfRes.value        : null
  const estimates = estimatesRes.status === 'fulfilled' ? (estimatesRes.value ?? []) : []
  const news      = newsRes.status      === 'fulfilled' ? (newsRes.value    ?? []) : []

  const name     = profile?.companyName ?? sym
  const sector   = profile?.sector      ?? ''
  const industry = profile?.industry    ?? ''

  // ── Ribbon metrics ────────────────────────────────────────────────────────

  const mktCap = fmtCap(quote?.marketCap)

  // EPS TTM and P/E TTM from ratios-ttm (quote doesn't return these)
  const epsTTM = ratiosTTM?.netIncomePerShareTTM
  const peTTM  = ratiosTTM?.priceToEarningsRatioTTM
  const eps    = epsTTM != null ? `$${epsTTM.toFixed(2)}`  : '—'
  const pe     = peTTM  != null ? `${peTTM.toFixed(1)}x`  : '—'

  // Forward P/E: nearest future fiscal-year estimate
  const today   = new Date().toISOString().slice(0, 10)
  const nextFY  = estimates
    .filter(e => e.date > today && e.epsAvg > 0)
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  const fwdPE   = (nextFY && quote?.price)
    ? `${(quote.price / nextFY.epsAvg).toFixed(1)}x`
    : '—'
  const fwdEps  = nextFY ? `NTM ${nextFY.date.slice(0, 4)} Est.` : undefined

  // 52W Range
  const yLow  = quote?.yearLow  ?? 0
  const yHigh = quote?.yearHigh ?? 0
  const cur   = quote?.price    ?? 0
  const rangePct     = yHigh > yLow ? Math.max(0, Math.min(100, ((cur - yLow) / (yHigh - yLow)) * 100)) : 0
  const yearRangeStr = yLow && yHigh ? `$${yLow.toFixed(0)} – $${yHigh.toFixed(0)}` : '—'

  // DCF Value (replaces unavailable analyst price target)
  const dcf         = dcfVal?.dcf ?? null
  const dcfStr      = dcf ? `$${dcf.toFixed(2)}` : '—'
  const dcfUpside   = dcf && cur > 0 ? ((dcf - cur) / cur) * 100 : null
  const dcfSub      = dcfUpside != null ? `${dcfUpside >= 0 ? '+' : ''}${dcfUpside.toFixed(1)}% vs price` : undefined
  const dcfSubColor = dcfUpside != null ? (dcfUpside >= 0 ? 'var(--green)' : 'var(--red)') : undefined

  // PEG Ratio (replaces unavailable analyst consensus)
  const peg       = ratiosTTM?.priceToEarningsGrowthRatioTTM ?? null
  const pegStr    = peg != null ? peg.toFixed(2) : '—'
  const pegSub    = peg != null ? (peg < 1 ? 'Under 1× growth' : peg > 2 ? 'Over 2× growth' : 'Near fair value') : undefined
  const pegColor  = peg != null ? (peg < 1 ? 'var(--green)' : peg > 2 ? 'var(--red)' : '#F59E0B') : undefined

  // AI context
  const metricsStr = [
    mktCap !== '—' ? `Market Cap: ${mktCap}` : null,
    pe  !== '—'    ? `P/E (TTM): ${pe}` : null,
    eps !== '—'    ? `EPS (TTM): ${eps}` : null,
    fwdPE !== '—'  ? `Forward P/E: ${fwdPE}` : null,
    dcf            ? `DCF Value: ${dcfStr}` : null,
    peg != null    ? `PEG Ratio: ${pegStr}` : null,
  ].filter(Boolean).join(', ')

  const newsCtx = news.slice(0, 5).map(n => n.title).join('\n') || 'none available'

  // HQ
  const hq = [profile?.city, profile?.state, profile?.country].filter(Boolean).join(', ')

  return (
    <AppShell symbol={sym} price={quote?.price} change={quote?.changePercentage}>
      <RecentStockTracker symbol={sym} name={name} />
      <div className="max-w-6xl">

        {/* ── Header ── */}
        <div className="mb-5 flex items-start gap-4 flex-wrap">
          <StockLogo symbol={sym} size={52} rounded="rounded-xl" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap mb-1">
              <h1 className="font-serif text-2xl font-bold">{name}</h1>
              <span className="font-mono text-[13px] px-2 py-0.5 rounded-md font-semibold"
                style={{ background: 'var(--surface2)', color: 'var(--gold)' }}>{sym}</span>
              {sector && (
                <span className="text-[11px] px-2 py-0.5 rounded-md"
                  style={{ background: 'var(--surface)', color: 'var(--text-dim)', border: '1px solid var(--border-dim)' }}>
                  {sector}
                </span>
              )}
            </div>
            {industry && <div className="text-[12px]" style={{ color: 'var(--text-faint)' }}>{industry}</div>}
          </div>
          <div className="flex gap-2 flex-wrap flex-shrink-0">
            {[
              { href: `/stock/${sym}/financials`, label: 'Financials' },
              { href: `/stock/${sym}/valuation`,  label: 'Valuation'  },
              { href: `/dcf/${sym}`,              label: 'DCF'        },
              { href: `/reports`,                 label: 'AI Report'  },
            ].map(l => (
              <Link key={l.href} href={l.href}
                className="px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all hover:border-[var(--gold)]"
                style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)', color: 'var(--text-dim)' }}>
                {l.label}
              </Link>
            ))}
          </div>
        </div>

        {/* ── Ribbon — 7 metrics ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mb-5">
          <MetricCard label="Market Cap"  value={mktCap} />
          <MetricCard label="EPS (TTM)"   value={eps} />
          <MetricCard label="P/E (TTM)"   value={pe} />
          <MetricCard label="Forward P/E" value={fwdPE} sub={fwdEps} />

          {/* 52W Range with progress bar */}
          <div className="card p-3 col-span-2 sm:col-span-1">
            <div className="text-[9px] uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-faint)' }}>52W Range</div>
            <div className="font-mono text-[13px] font-semibold mb-2" style={{ color: 'var(--text)' }}>{yearRangeStr}</div>
            {yHigh > yLow && (
              <div className="h-1 rounded-full overflow-hidden" style={{ background: 'var(--surface2)' }}>
                <div className="h-full rounded-full" style={{ width: `${rangePct}%`, background: 'var(--gold)' }} />
              </div>
            )}
          </div>

          <MetricCard
            label="DCF Value"
            value={dcfStr}
            sub={dcfSub}
            subColor={dcfSubColor}
          />

          {/* PEG Ratio */}
          <div className="card p-3">
            <div className="text-[9px] uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-faint)' }}>PEG Ratio</div>
            <div className="font-mono text-[14px] font-semibold" style={{ color: pegColor ?? 'var(--text)' }}>{pegStr}</div>
            {pegSub && <div className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>{pegSub}</div>}
          </div>
        </div>

        {/* ── Chart ── */}
        <div className="mb-5">
          <StockPriceChart symbol={sym} livePrice={quote?.price} />
        </div>

        {/* ── Company Profile ── */}
        {profile && (
          <div className="card p-6 mb-5">
            <div className="text-[9px] uppercase tracking-[2px] mb-5" style={{ color: 'var(--gold)' }}>Company Profile</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-4">
                {profile.ceo                && <ProfileRow label="CEO"          value={profile.ceo} />}
                {profile.fullTimeEmployees  && <ProfileRow label="Employees"    value={Number(profile.fullTimeEmployees).toLocaleString()} />}
                {hq                         && <ProfileRow label="Headquarters" value={hq} />}
                {profile.exchange           && <ProfileRow label="Exchange"     value={profile.exchange} />}
                {profile.ipoDate            && <ProfileRow label="IPO Date"     value={profile.ipoDate} />}
                {profile.website && (
                  <div>
                    <div className="text-[9px] uppercase tracking-wide mb-0.5" style={{ color: 'var(--text-faint)' }}>Investor Relations</div>
                    <a href={profile.website} target="_blank" rel="noopener noreferrer"
                      className="text-[12px] break-all hover:underline"
                      style={{ color: 'var(--gold)' }}>
                      {profile.website.replace(/^https?:\/\/(www\.)?/, '')} ↗
                    </a>
                  </div>
                )}
              </div>
              <div className="md:col-span-2">
                <div className="text-[9px] uppercase tracking-wide mb-2" style={{ color: 'var(--text-faint)' }}>About</div>
                <p className="text-[13px] leading-7" style={{ color: 'var(--text-dim)' }}>
                  {profile.description || 'No description available.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ── Investment Thesis ── */}
        <Suspense fallback={<BullBearSkeleton />}>
          <InvestmentThesis
            symbol={sym}
            companyName={name}
            sector={sector}
            metricsStr={metricsStr}
            newsCtx={newsCtx}
          />
        </Suspense>

        {/* ── AI Business Intelligence ── */}
        <StockOverviewCard
          symbol={sym}
          companyName={name}
          sector={sector}
          industry={industry}
          description={profile?.description}
          marketCap={mktCap}
          pe={pe}
          eps={eps}
        />

      </div>
    </AppShell>
  )
}

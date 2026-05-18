import AppShell from '@/components/layout/AppShell'
import { Metadata } from 'next'
import StockLogo from '@/components/ui/StockLogo'

export const metadata: Metadata = { title: 'News Feed' }

const news = [
  { sym:'AAPL', title:'Apple Intelligence adoption surpasses 100M users in first quarter', source:'Bloomberg', ago:'2h ago', sentiment:'bullish', summary:'Apple reported that its AI feature suite has crossed 100 million active users, significantly ahead of analyst expectations of 60-70 million.' },
  { sym:'NVDA', title:'NVIDIA H200 supply constraints ease as TSMC ramps production', source:'Reuters',    ago:'4h ago', sentiment:'bullish', summary:'Taiwan Semiconductor Manufacturing said it has successfully ramped H200 GPU production, which should alleviate the significant supply backlog that has persisted since Q3.' },
  { sym:'MSFT', title:'Microsoft Azure revenue grows 31% YoY, beats estimates by 2 points', source:'WSJ',        ago:'6h ago', sentiment:'bullish', summary:'Microsoft reported cloud revenue comfortably ahead of the Street, driven by Copilot enterprise adoption and continued AI infrastructure investment.' },
  { sym:'TSLA', title:'Tesla Q4 deliveries miss consensus by 8%, margin pressure continues', source:'FT',         ago:'8h ago', sentiment:'bearish', summary:'Tesla delivered 484,507 vehicles in Q4 2025, below the consensus estimate of 526,000. Gross margins contracted 80bps to 16.3% amid ongoing price competition.' },
  { sym:'META', title:'Meta\'s Llama 4 outperforms GPT-4o on key benchmarks', source:'TechCrunch', ago:'10h ago',sentiment:'bullish', summary:'Meta Platforms released benchmark results for Llama 4, showing performance advantages in reasoning and coding tasks versus OpenAI\'s GPT-4o.' },
  { sym:'GOOGL',title:'DOJ antitrust ruling threatens Google\'s $20B Apple search deal', source:'NYT',       ago:'12h ago',sentiment:'bearish', summary:'A federal judge indicated the DOJ\'s antitrust case targeting Google\'s default search engine payments to Apple and others has merit, potentially threatening a key revenue stream for both companies.' },
  { sym:'AMZN', title:'Amazon AWS operating income hits record $10.6B in Q4', source:'CNBC',       ago:'1d ago', sentiment:'bullish', summary:'Amazon Web Services posted record operating income of $10.6 billion in Q4, with operating margin expanding to 37.4% — the highest in the division\'s history.' },
  { sym:'JPM',  title:'JPMorgan raises dividend 15%, announces $30B buyback program', source:'Reuters',    ago:'1d ago', sentiment:'bullish', summary:'JPMorgan Chase announced a 15% increase to its quarterly dividend and authorized a new $30 billion share repurchase program following strong stress test results.' },
]

const sentimentStyle = (s: string) => s === 'bullish'
  ? { bg: 'rgba(34,200,122,0.12)', color: 'var(--green)' }
  : { bg: 'rgba(255,79,106,0.12)', color: 'var(--red)' }

export default function NewsPage() {
  return (
    <AppShell>
      <div className="max-w-4xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <div className="text-[9px] uppercase tracking-[2px] mb-1" style={{ color: 'var(--gold)' }}>Market Intelligence</div>
            <h1 className="font-serif text-3xl mb-1">News Feed</h1>
            <p className="text-[13px]" style={{ color: 'var(--text-dim)' }}>AI-tagged headlines across your watchlist</p>
          </div>
          <div className="flex gap-2">
            {['All','Bullish','Bearish'].map(f => (
              <button key={f} className="px-3 py-1.5 rounded-lg text-[12px] font-medium" style={{ background: f === 'All' ? 'var(--gold-dim)' : 'var(--surface)', border: '1px solid rgba(255,255,255,0.06)', color: f === 'All' ? 'var(--gold)' : 'var(--text-dim)' }}>{f}</button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {news.map((n, i) => {
            const ss = sentimentStyle(n.sentiment)
            return (
              <div key={i} className="card p-6 hover:border-white/[0.1] transition-all cursor-pointer">
                <div className="flex items-start gap-4">
                  <StockLogo symbol={n.sym} size={40} rounded="rounded-xl" className="mt-0.5" />
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2 flex-wrap">
                      <span className="font-mono text-[11px] font-bold" style={{ color: 'var(--gold)' }}>{n.sym}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: ss.bg, color: ss.color }}>
                        {n.sentiment === 'bullish' ? '+' : '–'} {n.sentiment}
                      </span>
                      <span className="text-[11px]" style={{ color: 'var(--text-faint)' }}>{n.source}</span>
                      <span className="text-[11px]" style={{ color: 'var(--text-faint)' }}>{n.ago}</span>
                    </div>
                    <div className="font-semibold text-[14px] mb-2 leading-snug">{n.title}</div>
                    <div className="text-[13px] leading-relaxed" style={{ color: 'var(--text-dim)' }}>{n.summary}</div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </AppShell>
  )
}
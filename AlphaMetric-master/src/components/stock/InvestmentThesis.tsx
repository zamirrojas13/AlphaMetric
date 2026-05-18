import { getAIBullBear } from '@/lib/bullBear'

interface Props {
  symbol: string
  companyName: string
  sector: string
  metricsStr: string
  newsCtx: string
}

export default async function InvestmentThesis({ symbol, companyName, sector, metricsStr, newsCtx }: Props) {
  const today = new Date().toISOString().slice(0, 10)
  const data  = await getAIBullBear(symbol, companyName, sector, today, metricsStr, newsCtx)
  if (!data) return null

  return (
    <div className="mb-6">
      <div className="text-[9px] uppercase tracking-[2px] mb-3" style={{ color: 'var(--gold)' }}>Investment Thesis</div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Bull Case */}
        <div className="card p-5" style={{ borderColor: 'rgba(29,185,106,0.3)' }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: 'var(--green)' }} />
            <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--green)' }}>Bull Case</span>
          </div>
          <p className="text-[12px] leading-6 mb-3" style={{ color: 'var(--text-dim)' }}>{data.bull.thesis}</p>
          <ul className="space-y-2">
            {data.bull.points.map((pt, i) => (
              <li key={i} className="flex gap-2 text-[12px] leading-5" style={{ color: 'var(--text-dim)' }}>
                <span className="mt-1.5 w-1 h-1 rounded-full flex-shrink-0" style={{ background: 'var(--green)' }} />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Bear Case */}
        <div className="card p-5" style={{ borderColor: 'rgba(232,57,77,0.3)' }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: 'var(--red)' }} />
            <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--red)' }}>Bear Case</span>
          </div>
          <p className="text-[12px] leading-6 mb-3" style={{ color: 'var(--text-dim)' }}>{data.bear.thesis}</p>
          <ul className="space-y-2">
            {data.bear.points.map((pt, i) => (
              <li key={i} className="flex gap-2 text-[12px] leading-5" style={{ color: 'var(--text-dim)' }}>
                <span className="mt-1.5 w-1 h-1 rounded-full flex-shrink-0" style={{ background: 'var(--red)' }} />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

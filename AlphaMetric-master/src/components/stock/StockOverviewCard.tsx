'use client'
import { useEffect, useState } from 'react'

interface Props {
  symbol:      string
  companyName: string
  sector?:     string
  industry?:   string
  description?: string
  marketCap?:  string
  pe?:         string
  eps?:        string
}

const SECTIONS = [
  'Business Overview',
  'Economic Moat & Competitive Advantages',
  'Pricing Power & Margin Dynamics',
  'Revenue Segments & Business Mix',
  'Forward Outlook & Growth Catalysts',
  'Key Risk Factors',
  'Recent Earnings Highlights',
]

const SECTION_ICONS: Record<string, string> = {}

type ParsedSection = { title: string; body: string }

function parseMarkdown(text: string): ParsedSection[] {
  const sections: ParsedSection[] = []
  const parts = text.split(/^## /m).filter(Boolean)
  for (const part of parts) {
    const nl = part.indexOf('\n')
    if (nl === -1) continue
    const title = part.slice(0, nl).trim()
    const body  = part.slice(nl + 1).trim()
    sections.push({ title, body })
  }
  return sections
}

function RenderBody({ text }: { text: string }) {
  const lines = text.split('\n')
  const elements: React.ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) { i++; continue }

    if (line.trimStart().startsWith('- ')) {
      const items: string[] = []
      while (i < lines.length && lines[i].trimStart().startsWith('- ')) {
        items.push(lines[i].replace(/^\s*-\s*/, ''))
        i++
      }
      elements.push(
        <ul key={i} className="space-y-1.5 mt-2">
          {items.map((item, j) => (
            <li key={j} className="flex gap-2 text-[13px] leading-6" style={{ color: 'var(--text-dim)' }}>
              <span className="mt-1.5 w-1 h-1 rounded-full flex-shrink-0" style={{ background: 'var(--gold)' }} />
              <span dangerouslySetInnerHTML={{ __html: renderInline(item) }} />
            </li>
          ))}
        </ul>
      )
    } else {
      elements.push(
        <p key={i} className="text-[13px] leading-7 mb-2" style={{ color: 'var(--text-dim)' }}
          dangerouslySetInnerHTML={{ __html: renderInline(line) }} />
      )
      i++
    }
  }
  return <>{elements}</>
}

function renderInline(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '<strong style="color:var(--text);font-weight:600">$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
}

function Skeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      {SECTIONS.map(s => (
        <div key={s} className="rounded-xl p-5" style={{ background: 'var(--surface)' }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="h-4 w-40 rounded" style={{ background: 'var(--border)' }} />
          </div>
          <div className="space-y-2">
            <div className="h-3 rounded w-full"  style={{ background: 'var(--border)' }} />
            <div className="h-3 rounded w-5/6"   style={{ background: 'var(--border)' }} />
            <div className="h-3 rounded w-4/6"   style={{ background: 'var(--border)' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function StockOverviewCard(props: Props) {
  const [raw,    setRaw]    = useState('')
  const [done,   setDone]   = useState(false)
  const [error,  setError]  = useState('')

  useEffect(() => {
    setRaw(''); setDone(false); setError('')

    fetch('/api/stock-overview', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(props),
    }).then(async res => {
      if (!res.ok) { setError('Failed to load analysis.'); return }
      const reader  = res.body!.getReader()
      const decoder = new TextDecoder()
      let buf = ''

      while (true) {
        const { done: d, value } = await reader.read()
        if (d) break
        buf += decoder.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const payload = line.slice(6)
          if (payload === '[DONE]') { setDone(true); return }
          try {
            const parsed = JSON.parse(payload)
            if (parsed.text)  setRaw(prev => prev + parsed.text)
            if (parsed.error) setError(parsed.error)
          } catch { /* ignore partial JSON */ }
        }
      }
    }).catch(() => setError('Network error loading analysis.'))
  }, [props.symbol]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return (
    <div className="card p-5 text-[13px]" style={{ color: 'var(--text-faint)' }}>{error}</div>
  )

  const sections = parseMarkdown(raw)

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <div className="text-[10px] uppercase tracking-[2px] mb-0.5" style={{ color: 'var(--gold)' }}>AI-Powered</div>
          <h2 className="font-serif text-lg">Business Intelligence</h2>
        </div>
        {done && (
          <div className="text-[10px] px-2.5 py-1 rounded-full font-semibold"
            style={{ background: 'rgba(34,200,122,0.12)', color: 'var(--green)' }}>
            Analysis complete
          </div>
        )}
        {!done && !error && (
          <div className="text-[10px] px-2.5 py-1 rounded-full font-semibold flex items-center gap-1.5"
            style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--gold)' }}>
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--gold)] animate-pulse inline-block" />
            Analyzing…
          </div>
        )}
      </div>

      {sections.length === 0 && !done ? (
        <Skeleton />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {sections.map(sec => (
            <div key={sec.title} className="rounded-xl p-5" style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)' }}>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>{sec.title}</span>
              </div>
              <RenderBody text={sec.body} />
            </div>
          ))}
          {/* Remaining skeleton tiles while streaming */}
          {!done && sections.length < SECTIONS.length && (
            <div className="space-y-3">
              {SECTIONS.slice(sections.length).map(s => (
                <div key={s} className="rounded-xl p-5 animate-pulse" style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)' }}>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="h-3.5 w-36 rounded" style={{ background: 'var(--border)' }} />
                  </div>
                  <div className="space-y-2">
                    <div className="h-3 rounded w-full"  style={{ background: 'var(--border)' }} />
                    <div className="h-3 rounded w-5/6"   style={{ background: 'var(--border)' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
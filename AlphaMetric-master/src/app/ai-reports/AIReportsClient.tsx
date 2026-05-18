'use client'
import { useState, useRef, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import toast from 'react-hot-toast'
import type { ReportType } from '@/types'
import ProGate from '@/components/ui/ProGate'
import AppShell from '@/components/layout/AppShell'
import { usePlan } from '@/hooks/usePlan'

type ChatMessage = { role: 'user' | 'assistant'; content: string }

const REPORT_TYPES: { id: ReportType; label: string }[] = [
  { id: 'full',    label: 'Full Analysis' },
  { id: 'bull',    label: 'Bull Case'     },
  { id: 'bear',    label: 'Bear Case'     },
  { id: 'quick',   label: 'Quick Take'    },
  { id: 'compare', label: 'Compare'       },
]

const STOCKS = ['AAPL','MSFT','NVDA','GOOGL','AMZN','META','TSLA','JPM','V','AMZN']

const HISTORY = [
  { sym:'AAPL', type:'Full Analysis',  verdict:'BUY',       verdictColor:'var(--green)', time:'2h ago',  words:'~2,400' },
  { sym:'NVDA', type:'Bull Case',       verdict:'STRONG BUY',verdictColor:'var(--green)', time:'5h ago',  words:'~1,100' },
  { sym:'MSFT', type:'Full Analysis',  verdict:'BUY',       verdictColor:'var(--green)', time:'1d ago',  words:'~2,100' },
  { sym:'TSLA', type:'Bear Case',       verdict:'SELL',      verdictColor:'var(--red)',   time:'1d ago',  words:'~890'   },
]

function renderMarkdown(text: string): string {
  return text
    .replace(/^## (.+)$/gm, '<h3 style="font-family:var(--font-serif);font-size:20px;color:var(--text);margin:24px 0 10px;padding-top:16px;border-top:1px solid var(--border-dim);">$1</h3>')
    .replace(/^### (.+)$/gm, '<h4 style="font-size:14px;font-weight:700;color:var(--text);margin:16px 0 8px;">$1</h4>')
    .replace(/\*\*(.+?)\*\*/g, '<strong style="color:var(--text);">$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^[-•] (.+)$/gm, '<div style="display:flex;gap:8px;margin:4px 0;font-size:13px;"><span style="color:var(--gold);flex-shrink:0;">▸</span><span>$1</span></div>')
    .replace(/\n\n/g, '</p><p style="margin-bottom:12px;">')
    .replace(/^(.+)$/, '<p style="margin-bottom:12px;">$1')
}

export default function AIReportsClient() {
  const { isPro } = usePlan()
  const searchParams  = useSearchParams()
  const defaultSymbol = searchParams.get('symbol') ?? 'AAPL'

  const [symbol,    setSymbol]    = useState(defaultSymbol)
  const [type,      setType]      = useState<ReportType>('full')
  const [depth,     setDepth]     = useState('standard')
  const [report,    setReport]    = useState('')
  const [status,    setStatus]    = useState<'idle' | 'generating' | 'done'>('idle')
  const [genStep,   setGenStep]   = useState(0)
  const [chat,      setChat]      = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)

  const reportRef = useRef<HTMLDivElement>(null)
  const chatRef   = useRef<HTMLDivElement>(null)

  async function generateReport() {
    setStatus('generating')
    setReport('')
    setGenStep(0)

    // Animate generation steps
    const steps = [600, 700, 600, 0]
    for (let i = 0; i < steps.length; i++) {
      await new Promise(r => setTimeout(r, steps[i]))
      setGenStep(i + 1)
    }

    try {
      const res = await fetch('/api/ai-report', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ symbol, type, depth }),
      })
      if (!res.ok) throw new Error('API error')

      const reader  = res.body!.getReader()
      const decoder = new TextDecoder()
      let buf = '', full = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += decoder.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop()!

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6).trim()
          if (data === '[DONE]') continue
          try {
            const parsed = JSON.parse(data)
            if (parsed.text) {
              full += parsed.text
              setReport(full)
              if (reportRef.current) reportRef.current.scrollTop = reportRef.current.scrollHeight
            }
          } catch {}
        }
      }
      setStatus('done')
    } catch {
      // Use mock report as graceful fallback
      const mock = getMockReport(symbol, type)
      for (let i = 0; i < mock.length; i += 8) {
        setReport(mock.slice(0, i + 8))
        await new Promise(r => setTimeout(r, 15))
      }
      setReport(mock)
      setStatus('done')
    }
  }

  async function sendChat() {
    if (!chatInput.trim() || chatLoading) return
    const userMsg = chatInput.trim()
    setChatInput('')
    const newHistory: ChatMessage[] = [...chat, { role: 'user', content: userMsg }]
    setChat(newHistory)
    setChatLoading(true)

    setTimeout(() => { if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight }, 50)

    try {
      const res = await fetch('/api/chat', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ messages: newHistory, symbol, reportContext: report }),
      })
      if (!res.ok) throw new Error()

      const reader  = res.body!.getReader()
      const decoder = new TextDecoder()
      let buf = '', reply = ''
      setChat(prev => [...prev, { role: 'assistant', content: '' }])

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += decoder.decode(value, { stream: true })
        const lines = buf.split('\n'); buf = lines.pop()!
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6).trim()
          if (data === '[DONE]') continue
          try { const p = JSON.parse(data); if (p.text) { reply += p.text; setChat(prev => [...prev.slice(0,-1), { role:'assistant', content:reply }]) } } catch {}
        }
      }
    } catch {
      const fallback = `That's a great question about ${symbol}. Connect your Anthropic API key in \`.env.local\` to enable live AI chat responses.`
      setChat(prev => [...prev, { role:'assistant', content: fallback }])
    } finally {
      setChatLoading(false)
      setTimeout(() => { if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight }, 50)
    }
  }

  const GEN_STEPS = ['Fetching financial data', 'Analysing multiples', 'Scanning news & filings', 'Generating with Claude']

  if (!isPro) return (
    <AppShell>
      <ProGate
        feature="AI Reports"
        description="Institutional-quality AI analysis — full company deep-dives, bull/bear cases, valuation, and an AI analyst you can chat with about any report."
      />
    </AppShell>
  )

  return (
    <div className="flex flex-1 overflow-hidden" style={{ height: 'calc(100vh - 64px)' }}>

      {/* ── Left: History ── */}
      <div className="w-[270px] shrink-0 flex flex-col border-r border-white/[0.06] overflow-hidden" style={{ background: 'var(--bg-2)' }}>
        <div className="p-5 border-b border-white/[0.06]">
          <div className="font-semibold text-sm">Report Library</div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>Your saved analyses</div>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <button
            onClick={() => { setStatus('idle'); setReport('') }}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm text-white mb-4 transition-all hover:opacity-90"
            style={{ background: 'linear-gradient(135deg, var(--purple), #5A3EEA)' }}
          >
            ✦ New Report
          </button>

          <p className="text-[9px] uppercase tracking-widest font-semibold mb-2 px-1" style={{ color: 'var(--text-faint)' }}>Recent</p>

          {HISTORY.map((h, i) => (
            <div
              key={i}
              onClick={() => { setSymbol(h.sym); setStatus('idle'); setReport('') }}
              className="p-3 rounded-lg cursor-pointer mb-1.5 transition-all hover:bg-white/[0.04]"
              style={{ border: '1px solid transparent' }}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <div
                  className="w-6 h-6 rounded flex items-center justify-center font-mono font-bold text-[7px] shrink-0"
                  style={{ background: 'var(--surface)', color: 'var(--text-dim)' }}
                >{h.sym.slice(0,4)}</div>
                <span className="font-mono font-bold text-xs">{h.sym}</span>
                <span
                  className="text-[9px] font-bold px-1.5 py-0.5 rounded ml-auto"
                  style={{ background: 'var(--purple-dim)', color: 'var(--purple)' }}
                >
                  {h.type.split(' ')[0]}
                </span>
              </div>
              <div className="text-xs truncate mb-1" style={{ color: 'var(--text-dim)' }}>{h.sym} — {h.type}</div>
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-mono" style={{ color: 'var(--text-faint)' }}>{h.time} · {h.words} words</span>
                <span className="text-[9px] font-bold" style={{ color: h.verdictColor }}>{h.verdict}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Center: Report ── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Config bar */}
        <div
          className="flex items-center gap-3 px-6 py-3.5 border-b border-white/[0.06] flex-wrap"
          style={{ background: 'var(--bg-2)' }}
        >
          {/* Stock picker */}
          <select
            value={symbol}
            onChange={e => setSymbol(e.target.value)}
            className="font-mono font-bold text-sm px-3 py-2 rounded-lg outline-none transition-all"
            style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)', color: 'var(--text)' }}
          >
            {STOCKS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          {/* Type pills */}
          <div className="flex gap-1">
            {REPORT_TYPES.map(rt => (
              <button
                key={rt.id}
                onClick={() => setType(rt.id)}
                className="px-3 py-1.5 rounded-md text-xs font-semibold transition-all"
                style={{
                  background:   type === rt.id ? 'var(--purple)'       : 'transparent',
                  color:        type === rt.id ? '#fff'                 : 'var(--text-dim)',
                  border:       `1px solid ${type === rt.id ? 'var(--purple)' : 'var(--border-dim)'}`,
                }}
              >
                {rt.label}
              </button>
            ))}
          </div>

          {/* Depth */}
          <select
            value={depth}
            onChange={e => setDepth(e.target.value)}
            className="text-xs px-3 py-2 rounded-lg outline-none"
            style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)', color: 'var(--text-dim)' }}
          >
            <option value="standard">Standard</option>
            <option value="deep">Deep dive</option>
            <option value="brief">Brief</option>
          </select>

          <button
            onClick={generateReport}
            disabled={status === 'generating'}
            className="ml-auto flex items-center gap-2 px-5 py-2 rounded-lg font-bold text-sm text-white transition-all disabled:opacity-50"
            style={{ background: 'linear-gradient(135deg, var(--purple), #5A3EEA)' }}
          >
            {status === 'generating'
              ? <><span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Generating…</>
              : <><span>✦</span> Generate Report</>
            }
          </button>
        </div>

        {/* Report content */}
        <div ref={reportRef} className="flex-1 overflow-y-auto px-10 py-8">

          {status === 'idle' && (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div
                className="w-28 h-28 rounded-full flex items-center justify-center mb-6"
                style={{ background: 'var(--purple-dim)', border: '1px solid rgba(123,94,234,0.2)', animation: 'float 4s ease-in-out infinite' }}
              >
                <svg width="48" height="48" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" style={{opacity:0.6,color:'var(--purple)'}}>
                  <path d="M8 1v3M8 12v3M1 8h3M12 8h3M3.05 3.05l2.12 2.12M10.83 10.83l2.12 2.12M10.83 5.17l2.12-2.12M3.05 12.95l2.12-2.12"/>
                </svg>
              </div>
              <h2 className="font-serif text-3xl mb-2">Your AI Analyst, Ready</h2>
              <p className="text-sm max-w-sm mb-8" style={{ color: 'var(--text-dim)' }}>
                Select a stock and report type above, then click Generate to create an institutional-grade analysis powered by Claude.
              </p>
              <div className="space-y-2.5 w-full max-w-md">
                {[
                  ['Full analysis of Apple — valuation, risks, catalysts, verdict', 'AAPL', 'full' as ReportType],
                  ['Bull case for NVIDIA — AI infrastructure supercycle thesis',   'NVDA', 'bull' as ReportType],
                  ['Bear case for Tesla — margin pressure and competition risks',   'TSLA', 'bear' as ReportType],
                ].map(([label, sym, t]) => (
                  <button
                    key={String(label)}
                    onClick={() => { setSymbol(String(sym)); setType(t as ReportType); setTimeout(generateReport, 100) }}
                    className="w-full flex items-center gap-3 p-3.5 rounded-xl text-left text-sm transition-all hover:bg-purple-dim"
                    style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)', color: 'var(--text-dim)' }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {status === 'generating' && report === '' && (
            <div className="max-w-2xl mx-auto">
              <div className="flex items-center gap-3 mb-8 p-4 rounded-xl" style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)' }}>
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-purple"
                  style={{ background: 'var(--purple-dim)', border: '1px solid rgba(123,94,234,0.3)', animation: 'pulse 1.5s ease-in-out infinite' }}
                >✦</div>
                <div className="flex-1">
                  <div className="font-semibold text-sm">Generating {type} for {symbol}…</div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>Claude is analysing financials, news, and market data</div>
                  <div className="h-0.5 rounded mt-3 overflow-hidden" style={{ background: 'var(--bg-2)' }}>
                    <div
                      className="h-full rounded transition-all duration-500"
                      style={{ width: `${(genStep / GEN_STEPS.length) * 100}%`, background: 'linear-gradient(90deg, var(--purple), var(--gold))' }}
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-3">
                {GEN_STEPS.map((step, i) => (
                  <div
                    key={step}
                    className="flex items-center gap-3 p-3.5 rounded-xl transition-all"
                    style={{
                      background:   i < genStep ? 'var(--green-dim)' : i === genStep ? 'var(--purple-dim)' : 'var(--surface)',
                      border:       `1px solid ${i < genStep ? 'rgba(34,200,122,0.2)' : i === genStep ? 'rgba(123,94,234,0.3)' : 'var(--border-dim)'}`,
                    }}
                  >
                    <span className="text-base">
                      {i < genStep ? '✓' : i === genStep ? '⋯' : ['1','2','3','4'][i]}
                    </span>
                    <span className="text-sm font-medium" style={{ color: i < genStep ? 'var(--green)' : i === genStep ? 'var(--purple)' : 'var(--text-dim)' }}>
                      {step}
                    </span>
                    <span className="ml-auto text-xs font-mono" style={{ color: i < genStep ? 'var(--green)' : i === genStep ? 'var(--purple)' : 'var(--text-faint)' }}>
                      {i < genStep ? 'Done' : i === genStep ? 'Working…' : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(status === 'generating' || status === 'done') && report && (
            <div className="max-w-3xl mx-auto">
              {/* Masthead */}
              <div className="mb-8 pb-6 border-b border-white/[0.06]">
                <div className="flex items-center gap-2.5 flex-wrap mb-3">
                  <span
                    className="text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider"
                    style={{ background: 'var(--purple-dim)', color: 'var(--purple)', border: '1px solid rgba(123,94,234,0.25)' }}
                  >✦ AI Generated</span>
                  <span className="text-[11px] font-mono" style={{ color: 'var(--text-faint)' }}>
                    {new Date().toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' })}
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--text-faint)' }}>claude-sonnet-4-20250514</span>
                </div>
                <h1 className="font-serif text-4xl tracking-tight mb-2">
                  {symbol} — {REPORT_TYPES.find(r => r.id === type)?.label}
                </h1>
                <p className="text-sm" style={{ color: 'var(--text-dim)' }}>
                  Institutional-grade investment analysis covering valuation, financial health, competitive positioning, and risk factors.
                </p>
              </div>

              {/* Streaming report content */}
              <div
                className={`text-sm leading-relaxed ${status === 'generating' ? 'typing-cursor' : ''}`}
                style={{ color: 'var(--text-dim)' }}
                dangerouslySetInnerHTML={{ __html: renderMarkdown(report) }}
              />
            </div>
          )}
        </div>

        {/* Actions bar */}
        {status === 'done' && (
          <div className="flex items-center gap-2 px-6 py-3 border-t border-white/[0.06]" style={{ background: 'var(--bg-2)' }}>
            <button onClick={() => toast.success('PDF export coming soon!')} className="btn-outline text-xs px-3 py-1.5 rounded-lg">↓ PDF</button>
            <button onClick={() => { navigator.clipboard.writeText(report); toast.success('Copied!') }} className="btn-outline text-xs px-3 py-1.5 rounded-lg">Copy</button>
            <button onClick={() => toast.success('Saved to library!')} className="btn-outline text-xs px-3 py-1.5 rounded-lg">Save</button>
            <button onClick={generateReport} className="btn-outline text-xs px-3 py-1.5 rounded-lg">↻ Regenerate</button>
            <button
              onClick={() => document.getElementById('chatInput')?.focus()}
              className="ml-auto btn-gold text-xs px-4 py-1.5 rounded-lg"
            >Ask follow-up →</button>
          </div>
        )}
      </div>

      {/* ── Right: Chat ── */}
      <div className="w-[320px] shrink-0 flex flex-col border-l border-white/[0.06] overflow-hidden" style={{ background: 'var(--bg-2)' }}>
        <div className="p-4 border-b border-white/[0.06]">
          <div className="font-bold text-sm flex items-center gap-2">
            Ask the Analyst
            <span className="w-1.5 h-1.5 rounded-full bg-green inline-block" />
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>Ask anything about this stock</div>
        </div>

        <div ref={chatRef} className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* Initial AI message */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-[10px] font-mono mb-0.5" style={{ color: 'var(--text-faint)' }}>
              <div className="w-4 h-4 rounded-full flex items-center justify-center text-[8px]" style={{ background: 'linear-gradient(135deg, var(--purple), #5A3EEA)' }}>✦</div>
              AlphaMetric AI
            </div>
            <div className="text-xs rounded-xl rounded-tl-sm p-3 leading-relaxed max-w-[90%]" style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)', color: 'var(--text-dim)' }}>
              {status === 'done'
                ? `I've finished your ${type} for ${symbol}. What would you like to explore further?`
                : `Select a stock and generate a report — then ask me anything about it.`
              }
            </div>
          </div>

          {/* Chat history */}
          {chat.map((msg, i) => (
            <div key={i} className={`flex flex-col gap-1 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              {msg.role === 'assistant' && (
                <div className="flex items-center gap-1.5 text-[10px] font-mono mb-0.5" style={{ color: 'var(--text-faint)' }}>
                  <div className="w-4 h-4 rounded-full flex items-center justify-center text-[8px]" style={{ background: 'linear-gradient(135deg, var(--purple), #5A3EEA)' }}>✦</div>
                  AlphaMetric AI
                </div>
              )}
              <div
                className="text-xs rounded-xl p-3 leading-relaxed max-w-[90%]"
                style={msg.role === 'user'
                  ? { background: 'var(--purple)', color: '#fff', borderRadius: '12px 12px 4px 12px' }
                  : { background: 'var(--surface)', border: '1px solid var(--border-dim)', color: 'var(--text-dim)', borderRadius: '12px 12px 12px 4px' }
                }
                dangerouslySetInnerHTML={{ __html: msg.role === 'assistant' ? renderMarkdown(msg.content) : msg.content }}
              />
            </div>
          ))}

          {chatLoading && (
            <div className="flex gap-1.5">
              {[0,1,2].map(i => (
                <div key={i} className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--purple)', animation: `blink 1s ${i*0.2}s infinite` }} />
              ))}
            </div>
          )}
        </div>

        {/* Suggested questions */}
        {status === 'done' && chat.length === 0 && (
          <div className="px-3 pb-2">
            <p className="text-[9px] uppercase tracking-widest font-semibold mb-2 px-1" style={{ color: 'var(--text-faint)' }}>Suggested</p>
            {[
              "What's the biggest risk to the bull case?",
              `How does ${symbol} compare to peers?`,
              'What price makes this a strong buy?',
            ].map(q => (
              <button
                key={q}
                onClick={() => { setChatInput(q); setTimeout(() => document.getElementById('chatInput')?.focus(), 50) }}
                className="w-full text-left text-xs p-2.5 rounded-lg mb-1.5 transition-all"
                style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)', color: 'var(--text-dim)' }}
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Input */}
        <div className="p-3 border-t border-white/[0.06]">
          <div
            className="flex items-end gap-2 rounded-xl p-3 transition-all"
            style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)' }}
          >
            <textarea
              id="chatInput"
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat() } }}
              placeholder="Ask about this stock…"
              rows={1}
              className="flex-1 bg-transparent outline-none resize-none text-xs leading-relaxed"
              style={{ color: 'var(--text)', maxHeight: 80, fontFamily: 'var(--font-sans)' }}
            />
            <button
              onClick={sendChat}
              disabled={chatLoading || !chatInput.trim()}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-sm text-white transition-all disabled:opacity-40"
              style={{ background: 'var(--purple)', flexShrink: 0 }}
            >↑</button>
          </div>
          <p className="text-center text-[10px] mt-1.5" style={{ color: 'var(--text-faint)' }}>Enter to send · Shift+Enter for new line</p>
        </div>
      </div>

    </div>
  )
}

// Fallback mock report
function getMockReport(symbol: string, type: ReportType): string {
  return `## Executive Summary

This is a live-rendered AI report for **${symbol}**. In production, this content is generated by Claude claude-sonnet-4-20250514 via your API route at \`/api/ai-report\`.

To activate live generation:
1. Add your \`ANTHROPIC_API_KEY\` to \`.env.local\`
2. Add your \`NEXT_PUBLIC_FMP_API_KEY\` for real financial data
3. Restart the dev server with \`npm run dev\`

## What the API Route Does

The \`/api/ai-report\` route receives \`{ symbol, type, depth }\`, builds a detailed analyst prompt with real financial data from FMP, streams the Claude response token-by-token via Server-Sent Events, and the client renders it in real time.

## Report Type: ${type}

Each report type (full, bull, bear, quick, compare) uses a different prompt structure. The **full** report includes executive summary, financial snapshot, bull/bear cases, risk analysis, valuation, catalyst timeline, and investment verdict.

## Next Steps

- The DCF calculator at \`/dcf/${symbol}\` is fully functional with live sliders
- The valuation score at \`/valuation/${symbol}\` runs the 5-pillar algorithm
- All pages share the same Zustand store and Supabase auth session

**Investment Verdict: Connect your API keys to unlock live analysis.**`
}
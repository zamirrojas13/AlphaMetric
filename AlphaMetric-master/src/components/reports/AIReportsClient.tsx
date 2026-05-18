'use client'
import { useState, useRef, useCallback } from 'react'
import type { ReportType, AIChatMessage } from '@/types'
import { buildStockContext } from '@/lib/utils'

const HISTORY = [
  { id:'1', symbol:'AAPL', type:'full',  title:'Apple Inc. — Full Investment Analysis', verdict:'BUY',        ago:'2h ago', words:2400 },
  { id:'2', symbol:'NVDA', type:'bull',  title:'NVIDIA — Bull Case Analysis',            verdict:'STRONG BUY',ago:'5h ago', words:1100 },
  { id:'3', symbol:'MSFT', type:'full',  title:'Microsoft — Cloud & AI Growth Thesis',  verdict:'BUY',        ago:'1d ago', words:2100 },
  { id:'4', symbol:'TSLA', type:'bear',  title:'Tesla — Bear Case Risk Assessment',      verdict:'SELL',       ago:'1d ago', words:890 },
  { id:'5', symbol:'META', type:'quick', title:'Meta — Earnings Quick Take',             verdict:'BUY',        ago:'3d ago', words:420 },
]

const TYPE_LABELS: Record<string, string> = {
  full:'Full Analysis', bull:'Bull Case', bear:'Bear Case', quick:'Quick Take', compare:'Compare'
}

function renderMd(text: string): string {
  return text
    .replace(/^## (.+)$/gm, '<h3 style="font-family:DM Serif Display,serif;font-size:20px;color:var(--text);margin:24px 0 10px;padding-top:16px;border-top:1px solid rgba(255,255,255,0.06)">$1</h3>')
    .replace(/^### (.+)$/gm, '<h4 style="font-size:14px;font-weight:700;color:var(--text);margin:14px 0 6px">$1</h4>')
    .replace(/\*\*(.+?)\*\*/g, '<strong style="color:var(--text)">$1</strong>')
    .replace(/^[-•] (.+)$/gm, '<div style="display:flex;gap:8px;margin:4px 0;font-size:13px;"><span style="color:var(--gold);flex-shrink:0;margin-top:2px">▸</span><span>$1</span></div>')
    .replace(/\n\n/g, '</p><p style="margin-bottom:12px">')
    .replace(/\n/g, '<br>')
}

export default function AIReportsClient() {
  const [activeHistId, setActiveHistId] = useState<string | null>(null)
  const [reportType,   setReportType]   = useState<ReportType>('full')
  const [symbol,       setSymbol]       = useState('AAPL')
  const [depth,        setDepth]        = useState('standard')
  const [isGenerating, setIsGenerating] = useState(false)
  const [reportHtml,   setReportHtml]   = useState<string | null>(null)
  const [chatMsgs,     setChatMsgs]     = useState<AIChatMessage[]>([
    { role:'assistant', content:'Hi! I\'m ready to help you analyse any stock. Generate a report above or ask me anything.' }
  ])
  const [chatInput,    setChatInput]    = useState('')
  const [isChatLoading,setIsChatLoading]= useState(false)
  const chatRef = useRef<HTMLDivElement>(null)

  const scrollChat = () => setTimeout(() => { chatRef.current?.scrollTo(0, chatRef.current.scrollHeight) }, 50)

  const generate = useCallback(async (sym = symbol, type = reportType) => {
    if (isGenerating) return
    setIsGenerating(true)
    setReportHtml('<div style="color:var(--text-dim);font-size:14px;padding:16px 0"><span class="typing-cursor"></span></div>')

    try {
      const res = await fetch('/api/ai-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol: sym, reportType: type, depth, stockContext: '' }),
      })

      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let buf = '', full = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += decoder.decode(value, { stream: true })
        const lines = buf.split('\n'); buf = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6).trim()
          if (data === '[DONE]') continue
          try {
            const p = JSON.parse(data)
            if (p.text) { full += p.text; setReportHtml(renderMd(full) + '<span class="typing-cursor"></span>') }
          } catch {}
        }
      }
      setReportHtml(renderMd(full))
    } catch {
      setReportHtml('<p style="color:var(--text-dim);font-size:14px">Connect your <code>ANTHROPIC_API_KEY</code> in <code>.env.local</code> to enable live report generation. See the README for setup instructions.</p>')
    } finally {
      setIsGenerating(false)
    }
  }, [symbol, reportType, depth, isGenerating])

  const sendChat = useCallback(async () => {
    const text = chatInput.trim()
    if (!text || isChatLoading) return
    setChatInput('')
    const userMsg: AIChatMessage = { role: 'user', content: text }
    setChatMsgs(prev => [...prev, userMsg])
    setIsChatLoading(true)
    scrollChat()

    const aiPlaceholder: AIChatMessage = { role: 'assistant', content: '' }
    setChatMsgs(prev => [...prev, aiPlaceholder])

    try {
      const res = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol, messages: [...chatMsgs, userMsg], stockContext: '' }),
      })

      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let buf = '', full = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += decoder.decode(value, { stream: true })
        const lines = buf.split('\n'); buf = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6).trim()
          if (data === '[DONE]') continue
          try {
            const p = JSON.parse(data)
            if (p.text) {
              full += p.text
              setChatMsgs(prev => [...prev.slice(0, -1), { role: 'assistant', content: full }])
              scrollChat()
            }
          } catch {}
        }
      }
    } catch {
      setChatMsgs(prev => [...prev.slice(0, -1), { role:'assistant', content:'Connect your `ANTHROPIC_API_KEY` to enable live chat.' }])
    } finally {
      setIsChatLoading(false)
      scrollChat()
    }
  }, [chatInput, chatMsgs, isChatLoading, symbol])

  const verdictColor = (v: string) =>
    v === 'SELL' || v === 'STRONG SELL' ? 'var(--red)' :
    v === 'HOLD' ? 'var(--gold)' : 'var(--green)'

  return (
    <div style={{ display:'grid', gridTemplateColumns:'280px 1fr 320px', flex:1, overflow:'hidden', height:'calc(100vh - 64px)' }}>

      {/* LEFT: History */}
      <div style={{ borderRight:'1px solid rgba(255,255,255,0.06)', background:'var(--bg2)', display:'flex', flexDirection:'column', overflow:'hidden' }}>
        <div style={{ padding:'20px', borderBottom:'1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ fontWeight:700, fontSize:13, marginBottom:2 }}>Report Library</div>
          <div style={{ fontSize:11, color:'var(--text-dim)' }}>Your saved analyses</div>
        </div>
        <div style={{ flex:1, overflowY:'auto', padding:12 }}>
          <button
            onClick={() => { setActiveHistId(null); setReportHtml(null) }}
            style={{ width:'100%', padding:'12px', background:'linear-gradient(135deg,var(--ai),#5A3EEA)', color:'#fff', border:'none', borderRadius:10, fontFamily:'Poppins,sans-serif', fontSize:13, fontWeight:700, cursor:'pointer', marginBottom:16 }}
          >
            ✦ New Report
          </button>
          <div style={{ fontSize:9, textTransform:'uppercase', letterSpacing:'1.5px', color:'var(--text-faint)', fontWeight:600, padding:'0 4px', marginBottom:8 }}>Recent</div>
          {HISTORY.map(h => (
            <div
              key={h.id}
              onClick={() => { setActiveHistId(h.id); setSymbol(h.symbol); generate(h.symbol, h.type as ReportType) }}
              style={{
                padding:'10px 12px', borderRadius:8, cursor:'pointer', marginBottom:3,
                background: activeHistId === h.id ? 'var(--ai-dim)' : 'transparent',
                border: `1px solid ${activeHistId === h.id ? 'rgba(123,94,234,0.3)' : 'transparent'}`,
              }}
            >
              <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
                <span style={{ fontFamily:'DM Mono,monospace', fontSize:12, fontWeight:600, color:'var(--text)' }}>{h.symbol}</span>
                <span style={{
                  fontSize:9, padding:'2px 6px', borderRadius:3, fontWeight:600,
                  background: h.type==='bull' ? 'var(--green-dim,rgba(34,200,122,0.12))' : h.type==='bear' ? 'var(--red-dim,rgba(255,79,106,0.12))' : 'var(--ai-dim)',
                  color: h.type==='bull' ? 'var(--green)' : h.type==='bear' ? 'var(--red)' : 'var(--ai)',
                }}>{h.type}</span>
              </div>
              <div style={{ fontSize:11, color:'var(--text-dim)', marginBottom:3, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{h.title}</div>
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:9, color:'var(--text-faint)' }}>
                <span>{h.ago} · ~{h.words} words</span>
                <span style={{ fontWeight:700, color: verdictColor(h.verdict) }}>{h.verdict}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* CENTER: Report */}
      <div style={{ display:'flex', flexDirection:'column', overflow:'hidden' }}>
        {/* Config bar */}
        <div style={{ padding:'12px 24px', borderBottom:'1px solid rgba(255,255,255,0.06)', background:'var(--bg2)', display:'flex', alignItems:'center', gap:10, flexWrap:'wrap', flexShrink:0 }}>
          <select
            value={symbol}
            onChange={e => setSymbol(e.target.value)}
            style={{ padding:'7px 12px', background:'var(--surface)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:8, color:'var(--text)', fontSize:13, fontFamily:'Poppins,sans-serif', outline:'none' }}
          >
            {['AAPL','MSFT','GOOGL','NVDA','AMZN','META','TSLA'].map(s => <option key={s}>{s}</option>)}
          </select>

          <div style={{ display:'flex', gap:4 }}>
            {(['full','bull','bear','quick'] as ReportType[]).map(t => (
              <button
                key={t}
                onClick={() => setReportType(t)}
                style={{
                  padding:'6px 14px', borderRadius:6, fontSize:11, fontWeight:600, cursor:'pointer', fontFamily:'Poppins,sans-serif',
                  background: reportType===t ? 'var(--ai)' : 'transparent',
                  color: reportType===t ? '#fff' : 'var(--text-dim)',
                  border: `1px solid ${reportType===t ? 'var(--ai)' : 'rgba(255,255,255,0.06)'}`,
                }}
              >{TYPE_LABELS[t]}</button>
            ))}
          </div>

          <select
            value={depth}
            onChange={e => setDepth(e.target.value)}
            style={{ padding:'7px 12px', background:'var(--surface)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:7, color:'var(--text)', fontSize:12, fontFamily:'Poppins,sans-serif', outline:'none' }}
          >
            <option value="standard">Standard</option>
            <option value="deep">Deep dive</option>
            <option value="brief">Brief</option>
          </select>

          <button
            onClick={() => generate()}
            disabled={isGenerating}
            style={{
              marginLeft:'auto', padding:'9px 22px', background:'linear-gradient(135deg,var(--ai),#5A3EEA)', color:'#fff',
              border:'none', borderRadius:8, fontFamily:'Poppins,sans-serif', fontSize:13, fontWeight:700, cursor: isGenerating ? 'not-allowed' : 'pointer',
              opacity: isGenerating ? 0.7 : 1, display:'flex', alignItems:'center', gap:7
            }}
          >
            {isGenerating
              ? <><span style={{ width:14, height:14, border:'2px solid rgba(255,255,255,0.3)', borderTopColor:'#fff', borderRadius:'50%', display:'inline-block', animation:'spin 0.8s linear infinite' }} /> Generating…</>
              : <><span>✦</span> Generate Report</>
            }
          </button>
        </div>

        {/* Report scroll area */}
        <div style={{ flex:1, overflowY:'auto', padding:'32px 40px' }}>
          {reportHtml ? (
            <div>
              <div style={{ marginBottom:24, paddingBottom:20, borderBottom:'1px solid rgba(255,255,255,0.06)' }}>
                <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:12, flexWrap:'wrap' }}>
                  <span style={{ display:'inline-flex', alignItems:'center', gap:5, padding:'4px 12px', background:'var(--ai-dim)', border:'1px solid rgba(123,94,234,0.25)', borderRadius:100, fontSize:10, fontWeight:700, color:'var(--ai)', textTransform:'uppercase', letterSpacing:1 }}>✦ AI Generated</span>
                  <span style={{ fontSize:11, color:'var(--text-faint)', fontFamily:'DM Mono,monospace' }}>
                    {new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})}
                  </span>
                  <span style={{ fontSize:11, color:'var(--text-faint)' }}>claude-sonnet-4-20250514</span>
                </div>
                <div className="font-serif" style={{ fontSize:30, letterSpacing:-1, lineHeight:1.15, marginBottom:6 }}>
                  {symbol} — {TYPE_LABELS[reportType]}
                </div>
              </div>
              <div
                style={{ fontSize:14, color:'var(--text-dim)', lineHeight:1.9 }}
                dangerouslySetInnerHTML={{ __html: reportHtml }}
              />
            </div>
          ) : (
            <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:'100%', textAlign:'center', padding:40 }}>
              <div style={{ fontSize:64, marginBottom:20, animation:'float 4s ease-in-out infinite', width:64, height:64, display:'flex', alignItems:'center', justifyContent:'center', borderRadius:'50%', background:'var(--surface)', border:'1px solid var(--border-dim)' }}><svg width="32" height="32" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" style={{opacity:0.5}}><path d="M8 1v3M8 12v3M1 8h3M12 8h3M3.05 3.05l2.12 2.12M10.83 10.83l2.12 2.12M10.83 5.17l2.12-2.12M3.05 12.95l2.12-2.12"/></svg></div>
              <div className="font-serif" style={{ fontSize:28, marginBottom:8 }}>Your AI Analyst, Ready</div>
              <p style={{ fontSize:14, color:'var(--text-dim)', maxWidth:360, lineHeight:1.7 }}>
                Select a stock and report type above, then click Generate to create an institutional-grade investment analysis powered by Claude.
              </p>
            </div>
          )}
        </div>

        {/* Actions bar */}
        {reportHtml && !isGenerating && (
          <div style={{ padding:'10px 40px', borderTop:'1px solid rgba(255,255,255,0.06)', background:'var(--bg2)', display:'flex', gap:8, flexShrink:0 }}>
            {['↓ PDF','Share','Save','↻ Regenerate'].map(a => (
              <button key={a} style={{ padding:'7px 14px', borderRadius:7, fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:'Poppins,sans-serif', background:'transparent', border:'1px solid rgba(255,255,255,0.06)', color:'var(--text-dim)' }}
                onClick={() => generate()}>{a}</button>
            ))}
          </div>
        )}
      </div>

      {/* RIGHT: Chat */}
      <div style={{ borderLeft:'1px solid rgba(255,255,255,0.06)', display:'flex', flexDirection:'column', background:'var(--bg2)', overflow:'hidden' }}>
        <div style={{ padding:'16px 20px', borderBottom:'1px solid rgba(255,255,255,0.06)', flexShrink:0 }}>
          <div style={{ fontWeight:700, fontSize:13, display:'flex', alignItems:'center', gap:8 }}>
            Ask the Analyst
            <span style={{ width:7, height:7, borderRadius:'50%', background:'var(--green)', display:'inline-block' }} />
          </div>
          <div style={{ fontSize:11, color:'var(--text-dim)', marginTop:2 }}>Ask anything about this stock</div>
        </div>

        <div ref={chatRef} style={{ flex:1, overflowY:'auto', padding:16, display:'flex', flexDirection:'column', gap:12 }}>
          {chatMsgs.map((m, i) => (
            <div key={i} style={{ display:'flex', flexDirection:'column', alignItems: m.role==='user' ? 'flex-end' : 'flex-start', gap:4, animation:'fadeUp 0.3s ease' }}>
              {m.role === 'assistant' && (
                <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:2 }}>
                  <div style={{ width:18, height:18, borderRadius:'50%', background:'linear-gradient(135deg,var(--ai),#5A3EEA)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:9 }}>✦</div>
                  <span style={{ fontSize:10, color:'var(--text-faint)' }}>AlphaMetric AI</span>
                </div>
              )}
              <div
                style={{
                  maxWidth:'88%', padding:'10px 13px', borderRadius: m.role==='user' ? '12px 12px 4px 12px' : '12px 12px 12px 4px',
                  fontSize:12, lineHeight:1.6,
                  background: m.role==='user' ? 'var(--ai)' : 'var(--surface)',
                  border: m.role==='assistant' ? '1px solid rgba(255,255,255,0.06)' : 'none',
                  color: m.role==='user' ? '#fff' : 'var(--text-dim)',
                }}
                dangerouslySetInnerHTML={{ __html: m.content ? renderMd(m.content) + (isChatLoading && i === chatMsgs.length-1 && m.role==='assistant' ? '<span class="typing-cursor"></span>' : '') : '<span class="typing-cursor"></span>' }}
              />
            </div>
          ))}
        </div>

        <div style={{ padding:'12px 16px', borderTop:'1px solid rgba(255,255,255,0.06)', flexShrink:0 }}>
          <div style={{ display:'flex', alignItems:'flex-end', gap:8, background:'var(--surface)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:12, padding:'10px 14px' }}>
            <textarea
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat() } }}
              placeholder="Ask about this stock or report…"
              rows={1}
              style={{ flex:1, background:'none', border:'none', outline:'none', fontFamily:'Poppins,sans-serif', fontSize:13, color:'var(--text)', resize:'none', maxHeight:80, lineHeight:1.5 }}
            />
            <button
              onClick={sendChat}
              disabled={isChatLoading}
              style={{ width:30, height:30, borderRadius:8, background:'var(--ai)', border:'none', cursor: isChatLoading ? 'not-allowed' : 'pointer', fontSize:14, flexShrink:0, opacity: isChatLoading ? 0.5 : 1 }}
            >↑</button>
          </div>
          <div style={{ fontSize:10, color:'var(--text-faint)', textAlign:'center', marginTop:6 }}>Enter to send · Shift+Enter for new line</div>
        </div>
      </div>
    </div>
  )
}
'use client'
import AppShell from '@/components/layout/AppShell'
import ProGate from '@/components/ui/ProGate'
import { usePlan } from '@/hooks/usePlan'
import { useState, useRef, useEffect, useMemo } from 'react'
import {
  AreaChart, Area, LineChart, Line, BarChart, Bar, Cell, Legend,
  CartesianGrid, XAxis, YAxis, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from 'recharts'

// ── Types ─────────────────────────────────────────────────────────────────────
interface Message { role: 'user' | 'assistant'; content: string }

interface WealthProfile {
  age: number
  currentVal: number
  annualContrib: number
  annualIncome: number
  returnRate: number
  target: number
  annualExpenses: number   // basis for FIRE calculation
  emergencyMonths: number  // months of expenses currently covered
}

const PROFILE_DEFAULTS: WealthProfile = {
  age: 28, currentVal: 60000, annualContrib: 24000,
  annualIncome: 69000, returnRate: 10, target: 1000000,
  annualExpenses: 36000, emergencyMonths: 0,
}

type ProfileProps = { profile: WealthProfile; onProfileChange: (k: keyof WealthProfile, v: number) => void }
type WriteBackProps = { onProfileChange: (k: keyof WealthProfile, v: number) => void }

// ── Math helpers ──────────────────────────────────────────────────────────────
function proj(sv: number, ac: number, r: number, y: number) {
  const a: { year: number; value: number; contributed: number }[] = []
  let v = sv, t = sv
  a.push({ year: 0, value: v, contributed: sv })
  for (let i = 1; i <= y; i++) {
    v = v * (1 + r) + ac
    t += ac
    a.push({ year: i, value: Math.round(v), contributed: Math.round(t) })
  }
  return a
}

function findY(sv: number, ac: number, r: number, tgt: number): number | null {
  let v = sv
  for (let i = 1; i <= 60; i++) {
    v = v * (1 + r) + ac
    if (v >= tgt) return i
  }
  return null
}

function solveR(sv: number, ac: number, y: number, tgt: number) {
  let lo = -0.05, hi = 2
  for (let i = 0; i < 100; i++) {
    const m = (lo + hi) / 2
    let v = sv
    for (let j = 0; j < y; j++) v = v * (1 + m) + ac
    if (v < tgt) lo = m; else hi = m
  }
  return (lo + hi) / 2 * 100
}

const fmt$ = (n: number) => {
  const abs = Math.round(Math.abs(n)).toLocaleString('en-US')
  return (n < 0 ? '-$' : '$') + abs
}
const fmtK = (n: number) =>
  n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}K` : `$${Math.round(n)}`

// ── Shared chart tooltip ───────────────────────────────────────────────────────
function ChartTip({ active, payload }: { active?: boolean; payload?: { color?: string; name: string; value: number; payload: { age?: number; month?: string } }[] }) {
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload
  return (
    <div className="card-sm p-3 font-mono text-[11px]" style={{ minWidth: 140 }}>
      <div className="mb-1.5" style={{ color: 'var(--text-faint)' }}>
        {d?.age != null ? `Age ${d.age}` : d?.month ?? ''}
      </div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color ?? 'var(--text)' }} className="mb-0.5">
          {p.name}: {fmt$(p.value)}
        </div>
      ))}
    </div>
  )
}

// ── Shared label ──────────────────────────────────────────────────────────────
function Label({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <div className="text-[9px] uppercase tracking-[2px] font-mono mb-3"
      style={{ color: color ?? 'var(--text-faint)' }}>
      {children}
    </div>
  )
}

// ── Number input ──────────────────────────────────────────────────────────────
function NumInput({ label, value, onChange, prefix = '$', suffix, min = 0, max = 999999999 }: {
  label: string; value: number; onChange: (v: number) => void
  prefix?: string; suffix?: string; min?: number; max?: number
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const editing = draft !== null
  return (
    <div className="mb-4">
      <div className="text-[9px] uppercase tracking-[2px] font-mono mb-1.5" style={{ color: 'var(--text-faint)' }}>
        {label}
      </div>
      <div className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl"
        style={{ background: 'var(--bg2)', border: `1px solid ${editing ? 'var(--gold)' : 'var(--border-dim)'}` }}>
        {prefix && <span className="font-mono text-[13px]" style={{ color: 'var(--text-faint)' }}>{prefix}</span>}
        <input
          type="text" inputMode="numeric"
          value={editing ? draft! : String(value)}
          onFocus={() => setDraft(String(value))}
          onChange={e => { const v = e.target.value; if (v === '' || /^-?\d*\.?\d*$/.test(v)) setDraft(v) }}
          onBlur={() => { const n = Number(draft); if (!isNaN(n) && draft !== '') onChange(Math.max(min, Math.min(max, n))); setDraft(null) }}
          onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
          className="bg-transparent border-none outline-none font-mono text-base font-bold w-full"
          style={{ color: 'var(--text)' }}
        />
        {suffix && <span className="font-mono text-[11px]" style={{ color: 'var(--text-faint)' }}>{suffix}</span>}
      </div>
    </div>
  )
}

// ── Profile pill field (inline editable chip) ────────────────────────────────
function PillField({ field, value, onChange }: {
  field: { label: string; prefix: string; suffix: string; tip: string }
  value: number; onChange: (v: number) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const editing = draft !== null
  const isInt = field.suffix === '' && field.prefix === '$'
  const display = editing
    ? draft!
    : isInt ? Math.round(value).toLocaleString('en-US') : String(value)

  return (
    <div title={field.tip}
      className="flex items-center gap-1 px-2 py-1.5 rounded-lg shrink-0"
      style={{ background: 'var(--bg2)', border: `1px solid ${editing ? 'var(--gold)' : 'var(--border-dim)'}` }}>
      <span className="text-[9px] font-mono" style={{ color: 'var(--text-faint)' }}>{field.label}</span>
      {field.prefix && <span className="font-mono text-[10px]" style={{ color: 'var(--text-faint)' }}>{field.prefix}</span>}
      <input
        type="text" inputMode="numeric"
        value={display}
        onFocus={() => setDraft(String(value))}
        onChange={e => { const v = e.target.value.replace(/,/g, ''); if (v === '' || /^-?\d*\.?\d*$/.test(v)) setDraft(v) }}
        onBlur={() => { const n = Number((draft ?? '').replace(/,/g, '')); if (!isNaN(n) && draft !== '') onChange(n); setDraft(null) }}
        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
        className="bg-transparent border-none outline-none font-mono text-[11px] font-bold"
        style={{ color: 'var(--gold)', width: Math.max(display.length, 2) + 'ch' }}
      />
      {field.suffix && <span className="font-mono text-[9px]" style={{ color: 'var(--text-faint)' }}>{field.suffix}</span>}
    </div>
  )
}

// ── Slider input ──────────────────────────────────────────────────────────────
function SliderInput({ label, value, onChange, min = 0, max, step, format, color = 'var(--gold)' }: {
  label: string; value: number; onChange: (v: number) => void
  min?: number; max: number; step: number; format: (v: number) => string; color?: string
}) {
  return (
    <div className="mb-5">
      <div className="flex justify-between items-center mb-2">
        <span className="text-[9px] uppercase tracking-[2px] font-mono" style={{ color: 'var(--text-faint)' }}>{label}</span>
        <span className="font-mono text-base font-bold" style={{ color }}>{format(value)}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))}
        style={{ accentColor: color }} />
      <div className="flex justify-between font-mono text-[9px] mt-1" style={{ color: 'var(--text-faint)' }}>
        <span>{format(min)}</span><span>{format(max)}</span>
      </div>
    </div>
  )
}

// ── Difficulty tag colors ─────────────────────────────────────────────────────
const TAG: Record<string, { bg: string; text: string; label: string }> = {
  extreme:         { bg: 'rgba(232,57,77,0.12)',    text: 'var(--red)',   label: 'Unrealistic'      },
  very_aggressive: { bg: 'rgba(251,146,60,0.12)',   text: '#fb923c',      label: 'Very Aggressive'  },
  aggressive:      { bg: 'rgba(250,204,21,0.12)',   text: '#facc15',      label: 'Aggressive'       },
  achievable:      { bg: 'rgba(201,168,76,0.15)',   text: 'var(--gold)',  label: 'Achievable'       },
  realistic:       { bg: 'rgba(29,185,106,0.12)',   text: 'var(--green)', label: 'Realistic'        },
  conservative:    { bg: 'rgba(56,189,248,0.12)',   text: '#38bdf8',      label: 'Conservative'     },
}

// ── Asset / Debt row: text input + dynamic slider ────────────────────────────
function BalanceRow({ item, onChange }: {
  item: { name: string; value: number; color: string; icon: string }
  onChange: (v: number) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const editing = draft !== null
  const displayVal = editing ? draft! : item.value === 0 ? '' : item.value.toLocaleString('en-US')

  return (
    <div className="flex items-center gap-2 mb-3">
      <span className="text-[13px]">{item.icon}</span>
      <span className="font-mono text-[10px]" style={{ color: 'var(--text-dim)' }}>{item.name}</span>
      <div className="ml-auto flex items-center gap-1 px-2 py-1.5 rounded-lg"
        style={{ background: 'var(--bg2)', border: `1px solid ${editing ? item.color : 'var(--border-dim)'}`, minWidth: 130 }}>
        <span className="font-mono text-[10px]" style={{ color: 'var(--text-faint)' }}>$</span>
        <input
          type="text" inputMode="numeric"
          value={displayVal}
          placeholder="Enter amount"
          onFocus={() => setDraft(item.value === 0 ? '' : String(item.value))}
          onChange={e => { const v = e.target.value.replace(/,/g, ''); if (v === '' || /^\d*$/.test(v)) setDraft(v) }}
          onBlur={() => { onChange(Number((draft ?? '').replace(/,/g, '') || 0)); setDraft(null) }}
          onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
          className="bg-transparent border-none outline-none font-mono text-[12px] font-bold w-28 text-right"
          style={{ color: item.value > 0 ? item.color : 'var(--text-faint)' }}
        />
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// NET WORTH SECTION
// ══════════════════════════════════════════════════════════════════════════════
function NetWorthSection({ onProfileChange }: WriteBackProps) {
  const onPCRef = useRef(onProfileChange)
  onPCRef.current = onProfileChange
  const [assets, setAssets] = useState([
    { name: 'Brokerage',  value: 0, color: 'var(--green)', icon: '📈' },
    { name: 'Crypto',     value: 0, color: 'var(--gold)',  icon: '₿'  },
    { name: '401(k)',     value: 0, color: '#6366f1',      icon: '🏦' },
    { name: 'Roth IRA',  value: 0, color: '#3b82f6',      icon: '🛡️' },
    { name: 'HYSA',       value: 0, color: '#06b6d4',      icon: '💰' },
    { name: 'Other',      value: 0, color: '#8b5cf6',      icon: '🏠' },
  ])
  const [debts, setDebts] = useState([
    { name: 'Car Loan',      value: 0, color: 'var(--red)', icon: '🚗' },
    { name: 'Student Loans', value: 0, color: '#f87171',    icon: '🎓' },
    { name: 'Credit Cards',  value: 0, color: '#dc2626',    icon: '💳' },
    { name: 'Other',         value: 0, color: '#b91c1c',    icon: '📋' },
  ])

  const totalAssets = assets.reduce((s, a) => s + a.value, 0)
  const totalDebts  = debts.reduce((s, d) => s + d.value, 0)
  const netWorth    = totalAssets - totalDebts
  const positive    = netWorth >= 0
  const hasAny      = totalAssets > 0 || totalDebts > 0

  const mounted = useRef(false)
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return }
    if (hasAny) onPCRef.current('currentVal', Math.max(0, netWorth))
  }, [netWorth, hasAny])

  const nwColor    = positive ? 'var(--green)' : 'var(--red)'
  const heroBorder = positive ? 'rgba(29,185,106,0.25)' : 'rgba(232,57,77,0.25)'
  const heroBg     = positive ? 'rgba(29,185,106,0.06)' : 'rgba(232,57,77,0.06)'
  // Scale font down for long numbers so they never overflow the card
  const nwLen      = fmt$(netWorth).length
  const nwSize     = nwLen <= 8 ? 52 : nwLen <= 11 ? 44 : nwLen <= 14 ? 36 : 28

  return (
    <div className="space-y-4">
      {/* Hero — net worth number always clearly visible */}
      <div className="card p-8 text-center" style={{
        background: `linear-gradient(135deg, var(--surface), ${heroBg})`,
        borderColor: heroBorder,
      }}>
        <Label>Total Net Worth</Label>
        <div className="font-mono font-bold mt-1 transition-all duration-200" style={{ fontSize: nwSize, color: nwColor, lineHeight: 1.1 }}>
          {hasAny ? fmt$(netWorth) : '—'}
        </div>
        {hasAny && (
          <div className="font-mono text-[11px] mt-2 flex justify-center gap-4" style={{ color: 'var(--text-faint)' }}>
            <span style={{ color: 'var(--green)' }}>↑ {fmt$(totalAssets)} assets</span>
            {totalDebts > 0 && <span style={{ color: 'var(--red)' }}>↓ {fmt$(totalDebts)} debts</span>}
          </div>
        )}
        {!hasAny && (
          <p className="text-[12px] mt-2" style={{ color: 'var(--text-faint)' }}>
            Enter your balances below to calculate your net worth
          </p>
        )}
      </div>

      {/* Assets & Debts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Assets */}
        <div className="card p-5">
          <div className="flex justify-between items-center mb-4">
            <Label color="var(--green)">Assets</Label>
            <span className="font-mono text-base font-bold" style={{ color: 'var(--green)' }}>
              {fmt$(totalAssets)}
            </span>
          </div>
          {assets.map((a, i) => (
            <BalanceRow key={i} item={a}
              onChange={v => { const n = [...assets]; n[i] = { ...n[i], value: v }; setAssets(n) }} />
          ))}
        </div>

        {/* Debts */}
        <div className="card p-5">
          <div className="flex justify-between items-center mb-4">
            <Label color="var(--red)">Debts</Label>
            <span className="font-mono text-base font-bold"
              style={{ color: totalDebts > 0 ? 'var(--red)' : 'var(--text-faint)' }}>
              {totalDebts > 0 ? fmt$(-totalDebts) : '$0'}
            </span>
          </div>
          {debts.map((d, i) => (
            <BalanceRow key={i} item={d}
              onChange={v => { const n = [...debts]; n[i] = { ...n[i], value: v }; setDebts(n) }} />
          ))}
        </div>
      </div>

      {/* Asset allocation — only non-zero assets, min 2 to be meaningful */}
      {assets.filter(a => a.value > 0).length >= 2 && (
        <div className="card p-5">
          <Label>Asset Allocation</Label>
          <div className="flex h-7 rounded-lg overflow-hidden mb-4">
            {assets.filter(a => a.value > 0).map((a, i) => {
              const pct = (a.value / totalAssets) * 100
              return (
                <div key={i} style={{ width: `${pct}%`, background: a.color }}
                  className="flex items-center justify-center font-mono text-[8px] font-bold text-white min-w-[3px]">
                  {pct >= 8 ? `${pct.toFixed(0)}%` : ''}
                </div>
              )
            })}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {assets.filter(a => a.value > 0).map((a, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-sm flex-shrink-0" style={{ background: a.color }} />
                <span className="font-mono text-[10px]" style={{ color: 'var(--text-dim)' }}>{a.name}</span>
                <span className="font-mono text-[10px] font-bold ml-auto" style={{ color: 'var(--text)' }}>
                  {fmtK(a.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// CALCULATOR SECTION
// ══════════════════════════════════════════════════════════════════════════════
function CalculatorSection({ profile, onProfileChange }: ProfileProps) {
  const [inputs, setInputs] = useState({ ...profile })
  const set = (k: string, v: number) => {
    setInputs(p => ({ ...p, [k]: v }))
    onProfileChange(k as keyof WealthProfile, v)
  }

  const r    = inputs.returnRate / 100
  const yrs  = useMemo(() => findY(inputs.currentVal, inputs.annualContrib, r, inputs.target), [inputs])
  const tAge = yrs ? inputs.age + yrs : null

  const multiProj = useMemo(() => {
    const rates = [0.08, 0.10, 0.12, 0.15]
    const maxY = 35
    const data: Record<string, number>[] = []
    for (let y = 0; y <= maxY; y++) {
      const pt: Record<string, number> = { age: inputs.age + y }
      rates.forEach((rt, j) => {
        const p = proj(inputs.currentVal, inputs.annualContrib, rt, maxY)
        pt[`r${j}`] = p[y]?.value || 0
      })
      data.push(pt)
    }
    return data
  }, [inputs.currentVal, inputs.annualContrib, inputs.age])

  const milestones = useMemo(() =>
    [100000, 250000, 500000, 750000, 1000000, 2000000, 5000000]
      .filter(m => m <= inputs.target * 5)
      .map(m => ({
        amount: m,
        label: fmtK(m),
        years: findY(inputs.currentVal, inputs.annualContrib, r, m),
        reached: inputs.currentVal >= m,
      }))
  , [inputs])

  const reqReturns = useMemo(() => {
    const res: { targetAge: number; years: number; rate: string; tag: string }[] = []
    for (let a = inputs.age + 3; a <= inputs.age + 30 && a <= 80; a++) {
      const y  = a - inputs.age
      const rt = solveR(inputs.currentVal, inputs.annualContrib, y, inputs.target)
      if (rt > 0 && rt < 100) {
        const tag = rt > 40 ? 'extreme' : rt > 25 ? 'very_aggressive' : rt > 15 ? 'aggressive'
          : rt > 10 ? 'achievable' : rt > 7 ? 'realistic' : 'conservative'
        res.push({ targetAge: a, years: y, rate: rt.toFixed(1), tag })
      }
    }
    return res
  }, [inputs])

  const matrix = useMemo(() =>
    [12000, 24000, 36000, 48000, 60000].map(c => ({
      contrib: c,
      results: [6, 8, 10, 12, 15, 20].map(rt => {
        const y = findY(inputs.currentVal, c, rt / 100, inputs.target)
        return { rate: rt, years: y, age: y ? inputs.age + y : null }
      }),
    }))
  , [inputs])

  const icons = ['🥉', '🥈', '🥇', '💎', '👑', '🚀', '⭐']

  return (
    <div className="space-y-4">
      {/* Inputs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-5">
          <Label color="var(--text-dim)">Profile</Label>
          <NumInput label="Age"               value={inputs.age}          onChange={v => set('age', v)}          prefix="" suffix="yrs" min={10} max={99} />
          <NumInput label="Current Portfolio"  value={inputs.currentVal}   onChange={v => set('currentVal', v)}   />
          <NumInput label="Annual Income"      value={inputs.annualIncome} onChange={v => set('annualIncome', v)} />
        </div>
        <div className="card p-5">
          <Label color="var(--text-dim)">Plan</Label>
          <NumInput label="Target" value={inputs.target} onChange={v => set('target', v)} />
          <SliderInput label="Annual Investment" value={inputs.annualContrib} onChange={v => set('annualContrib', v)}
            max={500000} step={1000} format={fmt$} color="var(--green)" />
          <SliderInput label="Expected Return" value={inputs.returnRate} onChange={v => set('returnRate', v)}
            max={40} step={0.5} format={v => `${v}%`} color="var(--gold)" />
        </div>
      </div>

      {/* Result hero */}
      <div className="card p-8 text-center" style={{
        background: 'linear-gradient(135deg, var(--surface), var(--bg2))',
        borderColor: tAge && tAge <= 65 ? 'rgba(29,185,106,0.25)' : 'rgba(232,57,77,0.25)',
      }}>
        <Label>Target {fmt$(inputs.target)} at</Label>
        <div className="font-mono text-5xl font-bold mt-1" style={{
          background: tAge && tAge <= 80
            ? 'linear-gradient(135deg, var(--green), #34d399)'
            : 'linear-gradient(135deg, var(--red), #f87171)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
        }}>
          {tAge && tAge <= 80 ? `Age ${tAge}` : '65+'}
        </div>
        <div className="font-mono text-[12px] mt-2" style={{ color: 'var(--text-faint)' }}>
          {yrs
            ? `${yrs} years · ${fmt$(Math.round(inputs.annualContrib / 12))}/mo`
            : 'Adjust inputs to reach your target'}
        </div>
      </div>

      {/* Projection scenarios */}
      <div className="card p-5">
        <Label>Projection Scenarios</Label>
        <div className="flex gap-4 flex-wrap mb-3">
          {[
            { c: '#6366f1', n: '8% return' },
            { c: '#3b82f6', n: '10% return' },
            { c: '#1DB96A', n: '12% return' },
            { c: '#C9A84C', n: '15% return' },
          ].map((x, i) => (
            <div key={i} className="flex items-center gap-1.5 font-mono text-[10px]" style={{ color: 'var(--text-faint)' }}>
              <div className="w-5 h-0.5 rounded" style={{ background: x.c }} />
              {x.n}
            </div>
          ))}
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={multiProj}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-dim)" />
            <XAxis dataKey="age" tick={{ fill: '#5C6E7E', fontSize: 11 }} />
            <YAxis tick={{ fill: '#5C6E7E', fontSize: 10 }} tickFormatter={fmtK} />
            <Tooltip content={<ChartTip />} />
            <ReferenceLine y={inputs.target} stroke="var(--gold)" strokeDasharray="8 4"
              label={{ value: fmtK(inputs.target), fill: '#C9A84C', fontSize: 10, position: 'right' }} />
            {[
              { k: 'r0', c: '#6366f1', n: '8%'  },
              { k: 'r1', c: '#3b82f6', n: '10%' },
              { k: 'r2', c: '#1DB96A', n: '12%' },
              { k: 'r3', c: '#C9A84C', n: '15%' },
            ].map(x => (
              <Line key={x.k} type="monotone" dataKey={x.k} stroke={x.c} strokeWidth={2} dot={false} name={x.n} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Milestones */}
      <div className="card p-5">
        <Label>Milestones</Label>
        <div className="flex gap-2.5 flex-wrap">
          {milestones.filter(m => m.years || m.reached).slice(0, 7).map((m, i) => {
            const pct = Math.min(inputs.currentVal / m.amount * 100, 100)
            return (
              <div key={i} className="card-sm p-3 flex-1 min-w-[90px]"
                style={{ borderColor: m.reached ? 'rgba(29,185,106,0.4)' : 'var(--border-dim)' }}>
                <div className="text-lg mb-1">{icons[i]}</div>
                <div className="font-mono text-[13px] font-bold"
                  style={{ color: m.reached ? 'var(--green)' : 'var(--text)' }}>
                  {m.label}
                </div>
                <div className="font-mono text-[9px] mt-0.5 mb-2" style={{ color: 'var(--text-faint)' }}>
                  {m.reached ? '✓ Reached' : m.years ? `Age ${inputs.age + m.years}` : '50+ yrs'}
                </div>
                <div className="h-1 rounded" style={{ background: 'var(--bg2)' }}>
                  <div className="h-full rounded transition-all duration-500"
                    style={{ width: `${pct}%`, background: m.reached ? 'var(--green)' : '#3b82f6' }} />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Required return by age */}
      <div className="card p-5 overflow-x-auto">
        <Label>Required Return by Target Age</Label>
        <table className="w-full text-[11px] font-mono border-collapse">
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-dim)' }}>
              {['Age', 'Years', 'Rate Needed', 'Difficulty'].map(h => (
                <th key={h} className="py-2 px-2 text-left text-[9px] uppercase tracking-[2px]"
                  style={{ color: 'var(--text-faint)' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {reqReturns.slice(0, 12).map((row, i) => {
              const tc = TAG[row.tag]
              return (
                <tr key={i} style={{ borderBottom: '1px solid var(--border-dim)' }}>
                  <td className="py-2.5 px-2 font-bold" style={{ color: 'var(--text)' }}>{row.targetAge}</td>
                  <td className="py-2.5 px-2" style={{ color: 'var(--text-dim)' }}>{row.years}</td>
                  <td className="py-2.5 px-2 font-bold text-[13px]" style={{ color: 'var(--text)' }}>{row.rate}%</td>
                  <td className="py-2.5 px-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold"
                      style={{ background: tc.bg, color: tc.text }}>
                      {tc.label}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Contribution × Return matrix */}
      <div className="card p-5 overflow-x-auto">
        <Label>Contribution × Return Matrix</Label>
        <p className="font-mono text-[10px] mb-3" style={{ color: 'var(--text-faint)' }}>
          Years to reach {fmt$(inputs.target)} — highlighted row matches your current plan
        </p>
        <table className="w-full text-[10px] font-mono border-collapse">
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-dim)' }}>
              <th className="py-1.5 px-2 text-left text-[9px] uppercase tracking-[2px]"
                style={{ color: 'var(--text-faint)' }}>$/yr</th>
              {[6, 8, 10, 12, 15, 20].map(r2 => (
                <th key={r2} className="py-1.5 px-2 text-center text-[9px] uppercase tracking-[2px]"
                  style={{ color: 'var(--text-faint)' }}>{r2}%</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, i) => (
              <tr key={i} style={{
                borderBottom: '1px solid var(--border-dim)',
                background: row.contrib === inputs.annualContrib ? 'var(--gold-dim)' : 'transparent',
              }}>
                <td className="py-2 px-2 font-bold"
                  style={{ color: row.contrib === inputs.annualContrib ? 'var(--gold)' : 'var(--text)' }}>
                  {fmtK(row.contrib)}
                </td>
                {row.results.map((cell, j) => (
                  <td key={j} className="py-2 px-2 text-center">
                    {cell.years
                      ? <span style={{ color: cell.age && cell.age <= inputs.age + 15 ? 'var(--green)' : 'var(--text)', fontWeight: 600 }}>
                          {cell.years}yr
                        </span>
                      : <span style={{ color: 'var(--text-faint)' }}>50+</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// WHAT IF SECTION
// ══════════════════════════════════════════════════════════════════════════════
interface Scenario {
  id: number; name: string
  deltaContrib: number   // +/- annual contribution
  deltaLumpsum: number   // one-time +/- to starting value
  overrideRate: number   // 0 = use baseline rate
}

function WhatIfSection({ profile, onProfileChange }: ProfileProps) {
  const [base, setBase] = useState({ age: profile.age, currentVal: profile.currentVal, annualContrib: profile.annualContrib, returnRate: profile.returnRate, target: profile.target })
  const setB = (k: string, v: number) => { setBase(p => ({ ...p, [k]: v })); onProfileChange(k as keyof WealthProfile, v) }

  const [scenarios, setScenarios] = useState<Scenario[]>([
    { id: 1, name: 'Max 401k + IRA (+$6K/yr)',    deltaContrib:  6000,  deltaLumpsum:     0, overrideRate:  0 },
    { id: 2, name: 'Side hustle +$12K/yr',         deltaContrib: 12000,  deltaLumpsum:     0, overrideRate:  0 },
    { id: 3, name: 'Market returns 15%/yr',         deltaContrib:     0,  deltaLumpsum:     0, overrideRate: 15 },
    { id: 4, name: '$25K windfall (invest it)',     deltaContrib:     0,  deltaLumpsum: 25000, overrideRate:  0 },
    { id: 5, name: 'Buy $30K car (spend it)',       deltaContrib:     0,  deltaLumpsum:-30000, overrideRate:  0 },
    { id: 6, name: 'Cut expenses −$500/mo',         deltaContrib:  6000,  deltaLumpsum:     0, overrideRate:  0 },
  ])
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ name: '', deltaContrib: 0, deltaLumpsum: 0, overrideRate: 0 })

  const baseYrs = findY(base.currentVal, base.annualContrib, base.returnRate / 100, base.target)
  const baseAge = baseYrs ? base.age + baseYrs : null

  function compute(sc: Scenario) {
    const sv = base.currentVal + sc.deltaLumpsum
    const ac = base.annualContrib + sc.deltaContrib
    const r  = (sc.overrideRate > 0 ? sc.overrideRate : base.returnRate) / 100
    const yrs = findY(Math.max(0, sv), Math.max(0, ac), r, base.target)
    const age  = yrs ? base.age + yrs : null
    const diff = baseYrs && yrs ? yrs - baseYrs : null
    return { yrs, age, diff }
  }

  function addScenario() {
    if (!form.name.trim()) return
    setScenarios(p => [...p, { ...form, id: Date.now() }])
    setForm({ name: '', deltaContrib: 0, deltaLumpsum: 0, overrideRate: 0 })
    setAdding(false)
  }

  return (
    <div className="space-y-4">
      {/* Baseline inputs */}
      <div className="card p-5">
        <Label>Baseline — Your Current Situation</Label>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <NumInput label="Age"           value={base.age}          onChange={v => setB('age', v)}          prefix="" suffix="yrs" min={10} max={99} />
          <NumInput label="Portfolio"     value={base.currentVal}   onChange={v => setB('currentVal', v)}   />
          <NumInput label="Annual Invest" value={base.annualContrib} onChange={v => setB('annualContrib', v)} />
          <NumInput label="Return %"      value={base.returnRate}   onChange={v => setB('returnRate', v)}   prefix="" suffix="%" min={0} max={50} />
          <NumInput label="Target"        value={base.target}       onChange={v => setB('target', v)}       />
        </div>
        <div className="mt-3 px-4 py-3 rounded-xl font-mono text-[12px]"
          style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)' }}>
          Baseline: reach <span style={{ color: 'var(--gold)' }}>{fmt$(base.target)}</span> at{' '}
          <span style={{ color: 'var(--green)' }}>{baseAge ? `Age ${baseAge}` : '65+'}</span>
          {baseYrs && <span style={{ color: 'var(--text-faint)' }}> · {baseYrs} years · {fmt$(Math.round(base.annualContrib / 12))}/mo</span>}
        </div>
      </div>

      {/* Scenario cards */}
      <div className="space-y-2">
        {scenarios.map(sc => {
          const { age, diff } = compute(sc)
          const faster = diff !== null && diff < 0
          const slower  = diff !== null && diff > 0
          return (
            <div key={sc.id} className="card p-4 flex items-center gap-4 flex-wrap">
              <div className="flex-1 min-w-[180px]">
                <div className="text-[13px] font-medium" style={{ color: 'var(--text)' }}>{sc.name}</div>
                <div className="font-mono text-[10px] mt-0.5 flex flex-wrap gap-2" style={{ color: 'var(--text-faint)' }}>
                  {sc.deltaContrib !== 0 && <span style={{ color: sc.deltaContrib > 0 ? 'var(--green)' : 'var(--red)' }}>{sc.deltaContrib > 0 ? '+' : ''}{fmt$(sc.deltaContrib)}/yr contrib</span>}
                  {sc.deltaLumpsum !== 0 && <span style={{ color: sc.deltaLumpsum > 0 ? 'var(--green)' : 'var(--red)' }}>{sc.deltaLumpsum > 0 ? '+' : ''}{fmt$(sc.deltaLumpsum)} lump sum</span>}
                  {sc.overrideRate > 0   && <span style={{ color: 'var(--gold)' }}>{sc.overrideRate}% return</span>}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-xl font-bold" style={{ color: 'var(--text)' }}>
                  {age ? `Age ${age}` : '65+'}
                </div>
                {diff !== null && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded mt-0.5 inline-block"
                    style={{
                      background: faster ? 'rgba(29,185,106,0.12)' : slower ? 'rgba(232,57,77,0.12)' : 'var(--surface2)',
                      color: faster ? 'var(--green)' : slower ? 'var(--red)' : 'var(--text-faint)',
                    }}>
                    {faster ? `${Math.abs(diff)}yr faster` : slower ? `${diff}yr slower` : 'Same pace'}
                  </span>
                )}
              </div>
              <button onClick={() => setScenarios(p => p.filter(s => s.id !== sc.id))}
                className="text-[11px] px-2 py-1 rounded shrink-0"
                style={{ color: 'var(--text-faint)', background: 'var(--bg2)' }}>✕</button>
            </div>
          )
        })}
      </div>

      {/* Add custom */}
      {adding ? (
        <div className="card p-5">
          <Label>Custom Scenario</Label>
          <div className="mb-4">
            <div className="text-[9px] uppercase tracking-[2px] font-mono mb-1.5" style={{ color: 'var(--text-faint)' }}>Scenario Name</div>
            <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Get promoted to $95K"
              className="w-full px-3 py-2.5 rounded-xl text-[13px] outline-none"
              style={{ background: 'var(--bg2)', border: '1px solid var(--gold)', color: 'var(--text)' }} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <NumInput label="Δ Annual Contrib (+/-)" value={form.deltaContrib}  onChange={v => setForm(p => ({ ...p, deltaContrib: v }))}  />
            <NumInput label="Δ Lump Sum (+/-)"        value={form.deltaLumpsum}  onChange={v => setForm(p => ({ ...p, deltaLumpsum: v }))}  />
            <NumInput label="Override Return %"        value={form.overrideRate} onChange={v => setForm(p => ({ ...p, overrideRate: v }))} prefix="" suffix="%" />
          </div>
          <div className="flex gap-2">
            <button onClick={addScenario} className="px-4 py-2 rounded-xl text-[12px] font-semibold" style={{ background: 'var(--gold)', color: '#000' }}>Add Scenario</button>
            <button onClick={() => setAdding(false)} className="px-4 py-2 rounded-xl text-[12px]" style={{ background: 'var(--bg2)', color: 'var(--text-faint)', border: '1px solid var(--border-dim)' }}>Cancel</button>
          </div>
        </div>
      ) : (
        <button onClick={() => setAdding(true)} className="w-full py-3 rounded-xl text-[12px] font-mono"
          style={{ background: 'transparent', border: '1px dashed var(--border-dim)', color: 'var(--text-faint)' }}>
          + Add Custom Scenario
        </button>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// INCOME SECTION
// ══════════════════════════════════════════════════════════════════════════════
interface Milestone { id: number; year: number; salary: number; role: string }

function IncomeSection({ profile, onProfileChange }: ProfileProps) {
  const [age, setAge]             = useState(profile.age)
  const [currentVal, setCurrentVal] = useState(profile.currentVal)
  const [returnRate, setReturnRate] = useState(profile.returnRate)
  const [investPct, setInvestPct]   = useState(35)
  const [milestones, setMilestones] = useState<Milestone[]>([
    { id: 1, year: 0, salary: profile.annualIncome, role: 'Current Role' },
    { id: 2, year: 2, salary: 80000,  role: 'Promotion'       },
    { id: 3, year: 5, salary: 100000, role: 'Senior Level'    },
    { id: 4, year: 8, salary: 130000, role: 'New Opportunity' },
  ])

  const projData = useMemo(() => {
    const r = returnRate / 100
    const data: { age: number; value: number }[] = []
    let v = currentVal
    for (let y = 0; y <= 30; y++) {
      const ms = [...milestones].sort((a, b) => b.year - a.year).find(m => y >= m.year) ?? milestones[0]
      const contrib = Math.round((ms?.salary ?? 0) * investPct / 100)
      if (y > 0) v = v * (1 + r) + contrib
      data.push({ age: age + y, value: Math.round(v) })
    }
    return data
  }, [milestones, investPct, age, currentVal, returnRate])

  const millionaireAge = projData.find(d => d.value >= 1_000_000)?.age

  function update(id: number, key: keyof Milestone, val: string | number) {
    setMilestones(p => p.map(m => m.id === id ? { ...m, [key]: val } : m))
    if (key === 'salary' && id === 1) onProfileChange('annualIncome', Number(val))
  }

  return (
    <div className="space-y-4">
      {/* Hero */}
      <div className="card p-6 text-center" style={{
        background: 'linear-gradient(135deg, var(--surface), var(--bg2))',
        borderColor: millionaireAge ? 'rgba(29,185,106,0.25)' : 'var(--border-dim)',
      }}>
        <Label>Projected Millionaire Age</Label>
        <div className="font-mono font-bold mt-1" style={{ fontSize: 52, color: millionaireAge ? 'var(--green)' : 'var(--text-faint)', lineHeight: 1.1 }}>
          {millionaireAge ? `Age ${millionaireAge}` : '—'}
        </div>
        <div className="font-mono text-[11px] mt-1" style={{ color: 'var(--text-faint)' }}>
          {investPct}% invested · {returnRate}% annual return
        </div>
      </div>

      {/* Settings */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card p-4"><NumInput label="Current Age"    value={age}        onChange={v => { setAge(v);        onProfileChange('age', v)        }} prefix="" suffix="yrs" min={10} max={99} /></div>
        <div className="card p-4"><NumInput label="Portfolio Now"  value={currentVal} onChange={v => { setCurrentVal(v); onProfileChange('currentVal', v) }} /></div>
        <div className="card p-4"><NumInput label="Return Rate"    value={returnRate} onChange={v => { setReturnRate(v); onProfileChange('returnRate', v) }} prefix="" suffix="%" min={0} max={50} /></div>
        <div className="card p-4"><NumInput label="% of Salary Invested" value={investPct} onChange={setInvestPct} prefix="" suffix="%" min={0} max={100} /></div>
      </div>

      {/* Career milestones */}
      <div className="card p-5">
        <div className="flex justify-between items-center mb-4">
          <Label>Career Milestones</Label>
          <button onClick={() => {
            const last = milestones[milestones.length - 1]
            setMilestones(p => [...p, { id: Date.now(), year: (last?.year ?? 0) + 3, salary: last?.salary ?? 70000, role: 'New Role' }])
          }} className="px-3 py-1.5 rounded-lg text-[11px] font-semibold"
            style={{ background: 'var(--gold-dim)', color: 'var(--gold)', border: '1px solid rgba(201,168,76,0.3)' }}>
            + Add Step
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] font-mono border-collapse">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-dim)' }}>
                {['Year', 'Role / Title', 'Annual Salary', 'Monthly Invest', ''].map(h => (
                  <th key={h} className="py-2 px-3 text-left text-[9px] uppercase tracking-[2px]" style={{ color: 'var(--text-faint)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {milestones.map(m => (
                <tr key={m.id} style={{ borderBottom: '1px solid var(--border-dim)' }}>
                  <td className="py-2.5 px-3">
                    <input type="number" value={m.year} min={0} max={40}
                      onChange={e => update(m.id, 'year', Number(e.target.value) || 0)}
                      className="w-14 bg-transparent outline-none font-mono text-[12px] font-bold"
                      style={{ color: 'var(--gold)' }} />
                  </td>
                  <td className="py-2.5 px-3">
                    <input type="text" value={m.role} onChange={e => update(m.id, 'role', e.target.value)}
                      className="bg-transparent outline-none text-[12px] w-full"
                      style={{ color: 'var(--text)', borderBottom: '1px solid var(--border-dim)' }} />
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-1">
                      <span style={{ color: 'var(--text-faint)' }}>$</span>
                      <input type="number" value={m.salary} min={0}
                        onChange={e => update(m.id, 'salary', Number(e.target.value) || 0)}
                        className="w-28 bg-transparent outline-none font-mono text-[12px] font-bold"
                        style={{ color: 'var(--green)' }} />
                    </div>
                  </td>
                  <td className="py-2.5 px-3" style={{ color: 'var(--text-dim)' }}>
                    {fmt$(Math.round(m.salary * investPct / 100 / 12))}/mo
                  </td>
                  <td className="py-2.5 px-3">
                    {milestones.length > 1 && (
                      <button onClick={() => setMilestones(p => p.filter(x => x.id !== m.id))}
                        className="text-[10px] px-1.5 py-0.5 rounded"
                        style={{ color: 'var(--text-faint)', background: 'var(--bg2)' }}>✕</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Projection chart */}
      <div className="card p-5">
        <Label>Portfolio Projection by Career Path</Label>
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={projData}>
            <defs>
              <linearGradient id="gInc" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1DB96A" stopOpacity={0.25} />
                <stop offset="100%" stopColor="#1DB96A" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-dim)" />
            <XAxis dataKey="age" tick={{ fill: '#5C6E7E', fontSize: 11 }} />
            <YAxis tick={{ fill: '#5C6E7E', fontSize: 10 }} tickFormatter={fmtK} />
            <Tooltip content={<ChartTip />} />
            <ReferenceLine y={1_000_000} stroke="var(--gold)" strokeDasharray="8 4"
              label={{ value: '$1M', fill: '#C9A84C', fontSize: 10, position: 'right' }} />
            <Area type="monotone" dataKey="value" stroke="#1DB96A" strokeWidth={2.5} fill="url(#gInc)" name="Portfolio" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// BUDGET SECTION
// ══════════════════════════════════════════════════════════════════════════════
function BudgetSection({ onProfileChange }: WriteBackProps) {
  const onPCRef = useRef(onProfileChange)
  onPCRef.current = onProfileChange
  const [income, setIncome] = useState({ salary: 69000, sideIncome: 0, rental: 0, other: 0 })
  const [fixed, setFixed]   = useState({ housing: 18000, utilities: 1800, insurance: 2400, subscriptions: 600, loanPayments: 0 })
  const [variable, setVar]  = useState({ food: 7200, transport: 3600, entertainment: 2400, shopping: 2400, misc: 1200 })

  const totalIncome   = Object.values(income).reduce((a, b) => a + b, 0)
  const totalFixed    = Object.values(fixed).reduce((a, b) => a + b, 0)
  const totalVariable = Object.values(variable).reduce((a, b) => a + b, 0)
  const totalExpenses = totalFixed + totalVariable
  const surplus       = totalIncome - totalExpenses
  const savingsRate   = totalIncome > 0 ? (surplus / totalIncome) * 100 : 0

  const budgetMounted = useRef(false)
  useEffect(() => {
    if (!budgetMounted.current) { budgetMounted.current = true; return }
    onPCRef.current('annualIncome', totalIncome)
  }, [totalIncome])

  const incomeFields = [
    { key: 'salary',     label: 'Salary / Wages'  },
    { key: 'sideIncome', label: 'Side Income'      },
    { key: 'rental',     label: 'Rental Income'    },
    { key: 'other',      label: 'Other Income'     },
  ]
  const fixedFields = [
    { key: 'housing',       label: 'Rent / Mortgage'  },
    { key: 'utilities',     label: 'Utilities'         },
    { key: 'insurance',     label: 'Insurance'         },
    { key: 'subscriptions', label: 'Subscriptions'     },
    { key: 'loanPayments',  label: 'Loan Payments'     },
  ]
  const varFields = [
    { key: 'food',          label: 'Food & Dining'  },
    { key: 'transport',     label: 'Transport'       },
    { key: 'entertainment', label: 'Entertainment'   },
    { key: 'shopping',      label: 'Shopping'        },
    { key: 'misc',          label: 'Misc'            },
  ]

  const categories = [
    { label: 'Housing',       value: fixed.housing,           color: '#6366f1' },
    { label: 'Utilities',     value: fixed.utilities,         color: '#8b5cf6' },
    { label: 'Insurance',     value: fixed.insurance,         color: '#06b6d4' },
    { label: 'Subscriptions', value: fixed.subscriptions,     color: '#f59e0b' },
    { label: 'Loans',         value: fixed.loanPayments,      color: '#ef4444' },
    { label: 'Food',          value: variable.food,           color: '#1DB96A' },
    { label: 'Transport',     value: variable.transport,      color: '#3b82f6' },
    { label: 'Entertainment', value: variable.entertainment,  color: '#ec4899' },
    { label: 'Shopping',      value: variable.shopping,       color: '#f87171' },
    { label: 'Misc',          value: variable.misc,           color: '#9ca3af' },
  ].filter(c => c.value > 0)

  return (
    <div className="space-y-4">
      {/* Summary stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Annual Income',   value: fmt$(totalIncome),                                            color: 'var(--green)' },
          { label: 'Annual Expenses', value: fmt$(totalExpenses),                                          color: 'var(--red)'   },
          { label: 'Surplus / Gap',   value: fmt$(surplus),                                                color: surplus >= 0 ? 'var(--green)' : 'var(--red)' },
          { label: 'Savings Rate',    value: `${savingsRate.toFixed(1)}%`,                                 color: savingsRate >= 20 ? 'var(--green)' : savingsRate >= 10 ? 'var(--gold)' : 'var(--red)' },
        ].map(s => (
          <div key={s.label} className="card p-5">
            <div className="text-[9px] uppercase tracking-[2px] font-mono mb-2" style={{ color: 'var(--text-faint)' }}>{s.label}</div>
            <div className="font-mono text-xl font-bold" style={{ color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Input columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-5">
          <Label color="var(--green)">Annual Income</Label>
          {incomeFields.map(f => (
            <NumInput key={f.key} label={f.label}
              value={income[f.key as keyof typeof income]}
              onChange={v => setIncome(p => ({ ...p, [f.key]: v }))} />
          ))}
          <div className="pt-3 border-t flex justify-between font-mono text-[11px] font-bold" style={{ borderColor: 'var(--border-dim)', color: 'var(--green)' }}>
            <span>Total</span><span>{fmt$(totalIncome)}</span>
          </div>
        </div>

        <div className="card p-5">
          <Label color="var(--gold)">Fixed Expenses (Annual)</Label>
          {fixedFields.map(f => (
            <NumInput key={f.key} label={f.label}
              value={fixed[f.key as keyof typeof fixed]}
              onChange={v => setFixed(p => ({ ...p, [f.key]: v }))} />
          ))}
          <div className="pt-3 border-t flex justify-between font-mono text-[11px] font-bold" style={{ borderColor: 'var(--border-dim)', color: 'var(--gold)' }}>
            <span>Total</span><span>{fmt$(totalFixed)}</span>
          </div>
        </div>

        <div className="card p-5">
          <Label color="#60a5fa">Variable Expenses (Annual)</Label>
          {varFields.map(f => (
            <NumInput key={f.key} label={f.label}
              value={variable[f.key as keyof typeof variable]}
              onChange={v => setVar(p => ({ ...p, [f.key]: v }))} />
          ))}
          <div className="pt-3 border-t flex justify-between font-mono text-[11px] font-bold" style={{ borderColor: 'var(--border-dim)', color: '#60a5fa' }}>
            <span>Total</span><span>{fmt$(totalVariable)}</span>
          </div>
        </div>
      </div>

      {/* Breakdown bar */}
      {categories.length > 0 && (
        <div className="card p-5">
          <Label>Spending Breakdown</Label>
          <div className="flex h-7 rounded-lg overflow-hidden mb-4">
            {categories.map((c, i) => {
              const pct = totalExpenses > 0 ? (c.value / totalExpenses) * 100 : 0
              return (
                <div key={i} style={{ width: `${pct}%`, background: c.color }}
                  className="flex items-center justify-center font-mono text-[8px] font-bold text-white min-w-[3px]">
                  {pct >= 10 ? `${pct.toFixed(0)}%` : ''}
                </div>
              )
            })}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {categories.map((c, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-sm flex-shrink-0" style={{ background: c.color }} />
                <span className="font-mono text-[9px]" style={{ color: 'var(--text-dim)' }}>{c.label}</span>
                <span className="font-mono text-[9px] font-bold ml-auto" style={{ color: 'var(--text)' }}>{fmtK(c.value)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Monthly view */}
      <div className="card p-5">
        <Label>Monthly Snapshot</Label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Income/mo',   value: fmt$(Math.round(totalIncome / 12)),   color: 'var(--green)' },
            { label: 'Expenses/mo', value: fmt$(Math.round(totalExpenses / 12)),  color: 'var(--red)'   },
            { label: 'Surplus/mo',  value: fmt$(Math.round(surplus / 12)),        color: surplus >= 0 ? 'var(--green)' : 'var(--red)' },
            { label: 'Fixed/mo',    value: fmt$(Math.round(totalFixed / 12)),     color: 'var(--gold)'  },
          ].map(s => (
            <div key={s.label} className="p-3 rounded-xl" style={{ background: 'var(--bg2)' }}>
              <div className="font-mono text-[9px] mb-1" style={{ color: 'var(--text-faint)' }}>{s.label}</div>
              <div className="font-mono text-base font-bold" style={{ color: s.color }}>{s.value}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// GOALS SECTION
// ══════════════════════════════════════════════════════════════════════════════
interface Goal { id: number; name: string; target: number; saved: number; monthlySavings: number; emoji: string; isDebt?: boolean }

interface GoalTemplate { name: string; emoji: string; target?: number; targetMult?: string; isDebt?: boolean }
const GOAL_TEMPLATES: GoalTemplate[] = [
  { name: 'Emergency Fund',    emoji: '🛡️', targetMult: 'expenses6' },
  { name: 'House Down Payment',emoji: '🏠', targetMult: 'income2'   },
  { name: 'New Car',           emoji: '🚗', target: 35000           },
  { name: 'Vacation',          emoji: '✈️', target: 5000            },
  { name: 'College Fund',      emoji: '🎓', target: 100000          },
  { name: 'Investment Target', emoji: '📈', targetMult: 'target'    },
  { name: 'Debt Payoff',       emoji: '💳', target: 0, isDebt: true },
  { name: 'Custom Goal',       emoji: '🎯', target: 0              },
]

function GoalsSection({ profile, onProfileChange }: ProfileProps) {
  const [goals, setGoals] = useState<Goal[]>([
    { id: 1, name: 'Emergency Fund',     target: 25000,   saved: 8000,  monthlySavings: 500,  emoji: '🛡️' },
    { id: 2, name: 'House Down Payment', target: 80000,   saved: 20000, monthlySavings: 1500, emoji: '🏠' },
    { id: 3, name: 'Investment Portfolio', target: 1000000, saved: 60000, monthlySavings: 2000, emoji: '📈' },
  ])
  const [adding, setAdding] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)

  const onPCRef = useRef(onProfileChange)
  onPCRef.current = onProfileChange

  // Sync emergency fund to profile.emergencyMonths
  useEffect(() => {
    const ef = goals.find(g => g.emoji === '🛡️' || g.name.toLowerCase().includes('emergency'))
    if (!ef || !profile.annualExpenses) return
    const monthlyExp = profile.annualExpenses / 12
    const months = monthlyExp > 0 ? ef.saved / monthlyExp : 0
    onPCRef.current('emergencyMonths', Math.round(months * 10) / 10)
  }, [goals, profile.annualExpenses])

  function timeToTarget(g: Goal): { text: string; months: number } {
    const remaining = g.target - g.saved
    if (remaining <= 0) return { text: '✓ Reached!', months: 0 }
    if (g.monthlySavings <= 0) return { text: 'Set monthly savings', months: Infinity }
    const months = Math.ceil(remaining / g.monthlySavings)
    const y = Math.floor(months / 12), m = months % 12
    return { text: y > 0 && m > 0 ? `${y}y ${m}mo` : y > 0 ? `${y}y` : `${m}mo`, months }
  }

  // On-track check: are they saving enough to hit the goal in the implied timeframe?
  function trackStatus(g: Goal): { label: string; color: string } {
    const { months } = timeToTarget(g)
    if (months === 0) return { label: '✓ Reached', color: 'var(--green)' }
    if (!isFinite(months)) return { label: '— No savings set', color: 'var(--text-faint)' }
    const pct = g.target > 0 ? g.saved / g.target : 0
    // "on track" heuristic: progress % ≥ (elapsed share of expected total time)
    // We can't know elapsed time, so just check if monthlySavings * 12 is "reasonable"
    const annualRate = g.monthlySavings * 12
    const yearsLeft  = months / 12
    if (yearsLeft <= 3)  return { label: '✓ On Track', color: 'var(--green)' }
    if (pct >= 0.5)      return { label: '✓ On Track', color: 'var(--green)' }
    if (annualRate >= (g.target - g.saved) / 5) return { label: '~ Close', color: 'var(--gold)' }
    return { label: '⚠ Behind', color: 'var(--red)' }
  }

  function update(id: number, key: keyof Goal, val: string | number) {
    setGoals(p => p.map(g => g.id === id ? { ...g, [key]: val } : g))
  }

  function addFromTemplate(t: GoalTemplate) {
    let target = t.target ?? 0
    if (t.targetMult === 'expenses6') target = Math.round(profile.annualExpenses / 12 * 6)
    if (t.targetMult === 'income2')   target = Math.round(profile.annualIncome * 2)
    if (t.targetMult === 'target')    target = profile.target
    setGoals(p => [...p, { id: Date.now(), name: t.name, target, saved: 0, monthlySavings: 0, emoji: t.emoji, isDebt: t.isDebt }])
    setAdding(false)
  }

  const totalMonthly = goals.reduce((s, g) => s + g.monthlySavings, 0)
  const monthlyInvestable = profile.annualContrib / 12
  const goalOverlap = totalMonthly > monthlyInvestable

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-serif text-xl">Financial Goals</h2>
          <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-faint)' }}>Track progress toward each milestone</p>
        </div>
        <button onClick={() => setAdding(p => !p)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12px] font-semibold transition-all"
          style={{ background: adding ? 'var(--bg2)' : 'var(--green)', color: adding ? 'var(--text-faint)' : '#000', border: adding ? '1px solid var(--border-dim)' : 'none' }}>
          {adding ? '✕ Cancel' : '+ Add Goal'}
        </button>
      </div>

      {/* Monthly commitment warning */}
      {totalMonthly > 0 && (
        <div className="px-4 py-3 rounded-xl font-mono text-[11px]"
          style={{ background: goalOverlap ? 'rgba(232,57,77,0.08)' : 'rgba(29,185,106,0.06)', border: `1px solid ${goalOverlap ? 'rgba(232,57,77,0.3)' : 'rgba(29,185,106,0.2)'}` }}>
          <span style={{ color: goalOverlap ? 'var(--red)' : 'var(--text-dim)' }}>
            Goals use <strong>{fmt$(totalMonthly)}/mo</strong> of your <strong>{fmt$(Math.round(monthlyInvestable))}/mo</strong> investable income.
            {goalOverlap ? ' ⚠ This exceeds your investment budget — consider adjusting.' : ' ✓ Within budget.'}
          </span>
        </div>
      )}

      {/* Add goal — template picker */}
      {adding && (
        <div className="card p-5">
          <Label>Choose a goal type</Label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {GOAL_TEMPLATES.map(t => (
              <button key={t.name} onClick={() => addFromTemplate(t)}
                className="flex flex-col items-center gap-1.5 p-3 rounded-xl text-center transition-all"
                style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)' }}
                onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--gold)')}
                onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border-dim)')}>
                <span className="text-xl">{t.emoji}</span>
                <span className="font-mono text-[10px]" style={{ color: 'var(--text-dim)' }}>{t.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Goal cards */}
      {goals.map(g => {
        const pct    = g.target > 0 ? Math.min((g.saved / g.target) * 100, 100) : 0
        const done   = g.saved >= g.target && g.target > 0
        const tti    = timeToTarget(g)
        const track  = trackStatus(g)
        const editing = editId === g.id
        return (
          <div key={g.id} className="card p-5">
            <div className="flex items-start gap-3 mb-3">
              <span className="text-2xl shrink-0 mt-0.5">{g.emoji}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[14px] font-semibold" style={{ color: 'var(--text)' }}>{g.name}</span>
                  <span className="font-mono text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: `${track.color}18`, color: track.color }}>
                    {track.label}
                  </span>
                </div>
                <div className="font-mono text-[11px] font-semibold mt-1" style={{ color: done ? 'var(--green)' : tti.months < 24 ? 'var(--green)' : tti.months < 60 ? 'var(--gold)' : 'var(--text-dim)' }}>
                  {tti.text}
                  {!done && tti.months < Infinity && <span className="font-normal ml-1" style={{ color: 'var(--text-faint)' }}>· {fmt$(g.saved)} of {fmt$(g.target)}</span>}
                </div>
              </div>
              <span className="font-mono text-[16px] font-bold shrink-0" style={{ color: done ? 'var(--green)' : 'var(--gold)' }}>
                {pct.toFixed(0)}%
              </span>
              <button onClick={() => setEditId(editId === g.id ? null : g.id)}
                className="text-[11px] px-2 py-0.5 rounded shrink-0"
                style={{ color: editing ? 'var(--gold)' : 'var(--text-faint)', background: 'var(--bg2)' }}>✎</button>
              <button onClick={() => setGoals(p => p.filter(x => x.id !== g.id))}
                className="text-[10px] px-1.5 py-0.5 rounded shrink-0"
                style={{ color: 'var(--text-faint)', background: 'var(--bg2)' }}>✕</button>
            </div>

            <div className="h-2 rounded-full mb-3" style={{ background: 'var(--bg2)' }}>
              <div className="h-full rounded-full transition-all duration-500"
                style={{ width: `${pct}%`, background: done ? 'var(--green)' : 'linear-gradient(90deg, var(--gold), var(--green))' }} />
            </div>

            {editing && (
              <div className="grid grid-cols-3 gap-3 mt-3 pt-3" style={{ borderTop: '1px solid var(--border-dim)' }}>
                <NumInput label="Target Amount"  value={g.target}         onChange={v => update(g.id, 'target', v)} />
                <NumInput label="Saved So Far"   value={g.saved}          onChange={v => update(g.id, 'saved', v)} />
                <NumInput label="Monthly Saving" value={g.monthlySavings} onChange={v => update(g.id, 'monthlySavings', v)} />
              </div>
            )}
          </div>
        )
      })}

      {goals.length === 0 && !adding && (
        <div className="text-center py-12" style={{ color: 'var(--text-faint)' }}>
          <div className="text-3xl mb-3">🎯</div>
          <div className="font-mono text-[12px]">No goals yet — click &ldquo;+ Add Goal&rdquo; to start</div>
        </div>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// MONTE CARLO SECTION
// ══════════════════════════════════════════════════════════════════════════════
function MonteCarloSection({ profile, onProfileChange }: ProfileProps) {
  const [sim, setSim] = useState({ age: profile.age, currentVal: profile.currentVal, annualContrib: profile.annualContrib, returnRate: profile.returnRate, target: profile.target })
  const [volatility, setVolatility] = useState(15)
  const setS = (k: string, v: number) => { setSim(p => ({ ...p, [k]: v })); onProfileChange(k as keyof WealthProfile, v) }

  const sims = useMemo(() => {
    const r = sim.returnRate / 100
    const sd = volatility / 100
    const res: number[][] = []
    for (let i = 0; i < 1000; i++) {
      let v = sim.currentVal
      const path = [v]
      for (let y = 0; y < 25; y++) {
        const ret = r + (Math.random() + Math.random() + Math.random() + Math.random() - 2) * sd * 2
        v = Math.max(0, v * (1 + ret) + sim.annualContrib)
        path.push(Math.round(v))
      }
      res.push(path)
    }
    return res
  }, [sim.currentVal, sim.annualContrib, sim.returnRate, volatility])

  const pctls = useMemo(() => {
    const d: { age: number; p10: number; p25: number; p50: number; p75: number; p90: number }[] = []
    for (let y = 0; y <= 25; y++) {
      const vals = sims.map(s => s[y]).sort((a, b) => a - b)
      d.push({ age: sim.age + y, p10: vals[99], p25: vals[249], p50: vals[499], p75: vals[749], p90: vals[899] })
    }
    return d
  }, [sims, sim.age])

  const hitRate = useMemo(() => {
    return (sims.filter(s => s.some(v => v >= sim.target)).length / 10).toFixed(1)
  }, [sims, sim.target])

  const medianAge = useMemo(() => {
    for (let y = 0; y <= 25; y++) {
      if (pctls[y]?.p50 >= 1000000) return sim.age + y
    }
    return null
  }, [pctls, sim.age])

  return (
    <div className="space-y-4">
      {/* Sim inputs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="card p-4"><NumInput label="Age"          value={sim.age}          onChange={v => setS('age', v)}          prefix="" suffix="yrs" min={10} max={80} /></div>
        <div className="card p-4"><NumInput label="Portfolio"    value={sim.currentVal}   onChange={v => setS('currentVal', v)}   /></div>
        <div className="card p-4"><NumInput label="Annual Invest" value={sim.annualContrib} onChange={v => setS('annualContrib', v)} /></div>
        <div className="card p-4"><NumInput label="Return %"     value={sim.returnRate}   onChange={v => setS('returnRate', v)}   prefix="" suffix="%" min={0} max={50} /></div>
        <div className="card p-4"><NumInput label="Target"       value={sim.target}       onChange={v => setS('target', v)}       /></div>
        <div className="card p-4"><NumInput label="Volatility %" value={volatility}       onChange={setVolatility}                prefix="" suffix="%" min={1} max={50} /></div>
      </div>

      {/* Hero stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className="card p-5 text-center">
          <Label>Hit {fmtK(sim.target)} in 25 yrs</Label>
          <div className="font-mono font-bold mt-2" style={{ fontSize: 44, color: Number(hitRate) >= 70 ? 'var(--green)' : 'var(--gold)' }}>{hitRate}%</div>
          <div className="text-[10px] font-mono mt-1" style={{ color: 'var(--text-faint)' }}>of 1,000 simulations</div>
        </div>
        <div className="card p-5 text-center">
          <Label>Median $1M age</Label>
          <div className="font-mono font-bold mt-2" style={{ fontSize: 44, color: 'var(--green)' }}>{medianAge ? `Age ${medianAge}` : '50+'}</div>
          <div className="text-[10px] font-mono mt-1" style={{ color: 'var(--text-faint)' }}>50th percentile path</div>
        </div>
      </div>

      {/* Probability cone chart */}
      <div className="card p-5">
        <Label>Probability Cone — 1,000 Simulations</Label>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={pctls}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-dim)" />
            <XAxis dataKey="age" tick={{ fill: 'var(--text-faint)', fontSize: 10 }} />
            <YAxis tick={{ fill: 'var(--text-faint)', fontSize: 10 }} tickFormatter={fmtK} />
            <Tooltip content={<ChartTip />} />
            <ReferenceLine y={sim.target} stroke="var(--gold)" strokeDasharray="6 3"
              label={{ value: fmtK(sim.target), fill: 'var(--gold)', fontSize: 10, position: 'right' }} />
            <Area type="monotone" dataKey="p90" stroke="none" fill="var(--green)" fillOpacity={0.07} name="90th%" />
            <Area type="monotone" dataKey="p75" stroke="none" fill="var(--green)" fillOpacity={0.10} name="75th%" />
            <Area type="monotone" dataKey="p50" stroke="var(--green)" strokeWidth={2.5} fill="none" name="Median" />
            <Area type="monotone" dataKey="p25" stroke="none" fill="var(--red)" fillOpacity={0.07} name="25th%" />
            <Area type="monotone" dataKey="p10" stroke="var(--red)" strokeWidth={1} strokeDasharray="4 4" fill="none" name="10th%" />
            <Legend wrapperStyle={{ fontFamily: 'monospace', fontSize: 10 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Percentile summary at year 25 */}
      <div className="grid grid-cols-5 gap-3">
        {([
          { label: 'Worst 10%', key: 'p10' as const, color: 'var(--red)' },
          { label: '25th',      key: 'p25' as const, color: 'var(--gold)' },
          { label: 'Median',    key: 'p50' as const, color: '#60a5fa' },
          { label: '75th',      key: 'p75' as const, color: 'var(--green)' },
          { label: 'Best 10%',  key: 'p90' as const, color: 'var(--green)' },
        ]).map(x => (
          <div key={x.label} className="card p-4 text-center">
            <div className="text-[9px] uppercase tracking-[2px] font-mono mb-2" style={{ color: 'var(--text-faint)' }}>{x.label}</div>
            <div className="font-mono font-bold text-[14px]" style={{ color: x.color }}>{fmtK(pctls[25]?.[x.key] ?? 0)}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// BENCHMARKS SECTION
// ══════════════════════════════════════════════════════════════════════════════
const BENCH_INCOME: Record<number, number> = { 23: 40000, 25: 45000, 30: 55000, 35: 68000, 40: 80000 }

function BenchmarksSection({ profile, onProfileChange }: ProfileProps) {
  const [p, setP] = useState({ age: profile.age, currentVal: profile.currentVal, annualContrib: profile.annualContrib, annualIncome: profile.annualIncome, returnRate: profile.returnRate })
  const set = (k: string, v: number) => { setP(prev => ({ ...prev, [k]: v })); onProfileChange(k as keyof WealthProfile, v) }

  const nwPct = useMemo(() => {
    const b: [number, number][] = [[0, 20], [5000, 30], [10000, 40], [25000, 50], [50000, 65], [75000, 75], [100000, 85], [200000, 92], [500000, 97]]
    let pct = 10
    b.forEach(([v, pc]) => { if (p.currentVal >= v) pct = pc })
    return pct
  }, [p.currentVal])

  const srPct = useMemo(() => {
    const sr = p.annualIncome > 0 ? p.annualContrib / p.annualIncome * 100 : 0
    return sr >= 35 ? 95 : sr >= 25 ? 90 : sr >= 20 ? 80 : sr >= 15 ? 65 : sr >= 10 ? 50 : sr >= 5 ? 30 : 10
  }, [p.annualContrib, p.annualIncome])

  const incPct = useMemo(() => {
    const bracket = p.age < 25 ? 23 : p.age < 30 ? 25 : p.age < 35 ? 30 : 35
    const med = BENCH_INCOME[bracket] ?? 50000
    return p.annualIncome >= med * 1.8 ? 90 : p.annualIncome >= med * 1.4 ? 75 : p.annualIncome >= med * 1.1 ? 60 : p.annualIncome >= med * 0.9 ? 50 : 35
  }, [p.annualIncome, p.age])

  const trajData = useMemo(() => {
    const r = p.returnRate / 100
    const d: { age: number; yours: number; median: number }[] = []
    let v = p.currentVal
    for (let a = p.age; a <= 50; a++) {
      d.push({ age: a, yours: Math.round(v), median: a <= 25 ? 10000 : a <= 30 ? 40000 : a <= 35 ? 80000 : a <= 40 ? 150000 : 250000 })
      v = v * (1 + r) + p.annualContrib
    }
    return d
  }, [p])

  const metrics = [
    { label: 'Net Worth',    value: fmt$(p.currentVal),   pct: nwPct, median: fmt$(p.age < 25 ? 10000 : p.age < 30 ? 30000 : 60000), color: 'var(--green)' },
    { label: 'Savings Rate', value: `${p.annualIncome > 0 ? (p.annualContrib / p.annualIncome * 100).toFixed(0) : 0}%`, pct: srPct, median: '6.2%', color: '#60a5fa' },
    { label: 'Income',       value: fmt$(p.annualIncome), pct: incPct, median: fmt$(BENCH_INCOME[p.age < 25 ? 23 : 25] ?? 45000), color: 'var(--gold)' },
  ]

  return (
    <div className="space-y-4">
      <div className="card p-5 text-center">
        <Label>How You Compare — US Adults Age {p.age - 2}–{p.age + 2}</Label>
        <div className="text-[11px] font-mono mt-1" style={{ color: 'var(--text-faint)' }}>Federal Reserve SCF + Census data</div>
      </div>

      {/* Profile inputs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="card p-4"><NumInput label="Age"         value={p.age}          onChange={v => set('age', v)}          prefix="" suffix="yrs" min={18} max={70} /></div>
        <div className="card p-4"><NumInput label="Portfolio"   value={p.currentVal}   onChange={v => set('currentVal', v)}   /></div>
        <div className="card p-4"><NumInput label="Annual Invest" value={p.annualContrib} onChange={v => set('annualContrib', v)} /></div>
        <div className="card p-4"><NumInput label="Annual Income" value={p.annualIncome}  onChange={v => set('annualIncome', v)} /></div>
        <div className="card p-4"><NumInput label="Return %"    value={p.returnRate}   onChange={v => set('returnRate', v)}   prefix="" suffix="%" min={0} max={50} /></div>
      </div>

      {/* Benchmark cards */}
      {metrics.map(m => (
        <div key={m.label} className="card p-5">
          <div className="flex justify-between items-center mb-4">
            <div>
              <Label>{m.label}</Label>
              <div className="font-mono font-bold text-[22px]" style={{ color: m.color }}>{m.value}</div>
            </div>
            <div className="text-right">
              <div className="font-mono font-bold" style={{ fontSize: 34, color: m.pct >= 75 ? 'var(--green)' : m.pct >= 50 ? '#60a5fa' : 'var(--gold)' }}>
                Top {100 - m.pct}%
              </div>
              <div className="text-[10px] font-mono" style={{ color: 'var(--text-faint)' }}>Median: {m.median}</div>
            </div>
          </div>
          <div className="h-3 rounded-full overflow-hidden relative" style={{ background: 'var(--bg2)' }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${m.pct}%`, background: `linear-gradient(90deg, ${m.color}40, ${m.color})` }} />
            <div className="absolute top-0 h-full w-px" style={{ left: '50%', background: 'var(--border-dim)' }} />
          </div>
        </div>
      ))}

      {/* Trajectory chart */}
      <div className="card p-5">
        <Label>Your Trajectory vs US Median</Label>
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={trajData}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-dim)" />
            <XAxis dataKey="age" tick={{ fill: 'var(--text-faint)', fontSize: 10 }} />
            <YAxis tick={{ fill: 'var(--text-faint)', fontSize: 10 }} tickFormatter={fmtK} />
            <Tooltip content={<ChartTip />} />
            <Area type="monotone" dataKey="median" stroke="var(--border-dim)" strokeWidth={2} fill="var(--bg2)" name="US Median" strokeDasharray="4 4" />
            <Area type="monotone" dataKey="yours"  stroke="var(--green)"      strokeWidth={2.5} fill="none" name="You" />
            <Legend wrapperStyle={{ fontFamily: 'monospace', fontSize: 10 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// TAX & DEBT SECTION
// ══════════════════════════════════════════════════════════════════════════════
function TaxDebtSection() {
  const [stGain,  setStGain]  = useState(5000)
  const [ltGain,  setLtGain]  = useState(5000)
  const [debtAmt, setDebtAmt] = useState(10000)
  const [debtRate, setDebtRate] = useState(6.5)
  const [cash,    setCash]    = useState(10000)
  const [returnRate] = useState(10)

  const stTax = Math.round(stGain * 0.22)
  const ltTax = Math.round(ltGain * 0.15)
  const savings = stTax - ltTax

  const mr = debtRate / 100 / 12
  const monthlyPayment = debtAmt > 0 && mr > 0 ? debtAmt * mr / (1 - Math.pow(1 + mr, -60)) : 0
  const interestCost   = monthlyPayment * 60 - debtAmt
  const investedValue  = cash * Math.pow(1 + returnRate / 100, 5)
  const investIsBetter = investedValue - cash > interestCost

  return (
    <div className="space-y-4">
      {/* Tax Simulator */}
      <div className="card p-5">
        <Label>Tax Simulator</Label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-3">
          <div className="space-y-3">
            <NumInput label="Short-term gain (held < 1 yr)" value={stGain} onChange={setStGain} />
            <NumInput label="Long-term gain (held > 1 yr)"  value={ltGain} onChange={setLtGain} />
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl p-4 text-center" style={{ background: 'var(--bg2)', border: '1px solid var(--red)' }}>
                <div className="text-[9px] uppercase tracking-[2px] font-mono mb-2" style={{ color: 'var(--red)' }}>Short-Term (22%)</div>
                <div className="font-mono font-bold text-[22px]" style={{ color: 'var(--red)' }}>{fmt$(stTax)}</div>
              </div>
              <div className="rounded-xl p-4 text-center" style={{ background: 'var(--bg2)', border: '1px solid var(--green)' }}>
                <div className="text-[9px] uppercase tracking-[2px] font-mono mb-2" style={{ color: 'var(--green)' }}>Long-Term (15%)</div>
                <div className="font-mono font-bold text-[22px]" style={{ color: 'var(--green)' }}>{fmt$(ltTax)}</div>
              </div>
            </div>
            <div className="rounded-xl p-4 text-center" style={{ background: 'var(--surface2)', border: '1px solid var(--gold)' }}>
              <div className="font-mono text-[13px]" style={{ color: 'var(--gold)' }}>
                Hold 1+ year → save <span className="font-bold text-[16px]">{fmt$(savings)}</span> in taxes
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Debt vs Invest */}
      <div className="card p-5">
        <Label>Debt vs Invest — Which is Better?</Label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-3">
          <div className="space-y-3">
            <NumInput label="Debt Amount"    value={debtAmt}  onChange={setDebtAmt}  />
            <NumInput label="Interest Rate %" value={debtRate} onChange={setDebtRate} prefix="" suffix="%" min={0} max={30} />
            <NumInput label="Cash Available" value={cash}     onChange={setCash}     />
          </div>
          <div className="grid grid-cols-2 gap-3 content-start">
            <div className="rounded-xl p-5 text-center" style={{
              background: 'var(--bg2)',
              border: `2px solid ${investIsBetter ? 'var(--green)' : 'var(--border-dim)'}`,
            }}>
              <div className="text-[9px] uppercase tracking-[2px] font-mono mb-2" style={{ color: 'var(--green)' }}>Invest 5 yrs</div>
              <div className="font-mono font-bold text-[18px]" style={{ color: 'var(--green)' }}>{fmt$(Math.round(investedValue))}</div>
              <div className="text-[9px] font-mono mt-1" style={{ color: 'var(--text-faint)' }}>@ {returnRate}% return</div>
              {investIsBetter && <div className="text-[10px] font-mono mt-2" style={{ color: 'var(--green)' }}>✓ Better</div>}
            </div>
            <div className="rounded-xl p-5 text-center" style={{
              background: 'var(--bg2)',
              border: `2px solid ${!investIsBetter ? 'var(--red)' : 'var(--border-dim)'}`,
            }}>
              <div className="text-[9px] uppercase tracking-[2px] font-mono mb-2" style={{ color: 'var(--red)' }}>Pay Debt</div>
              <div className="font-mono font-bold text-[18px]" style={{ color: 'var(--red)' }}>{fmt$(Math.round(interestCost))}</div>
              <div className="text-[9px] font-mono mt-1" style={{ color: 'var(--text-faint)' }}>interest saved</div>
              {!investIsBetter && <div className="text-[10px] font-mono mt-2" style={{ color: 'var(--red)' }}>✓ Better</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// FIRE SECTION
// ══════════════════════════════════════════════════════════════════════════════
function FIRESection({ profile, onProfileChange }: ProfileProps) {
  const [age,          setAge]         = useState(profile.age)
  const [currentVal,   setCurrentVal]  = useState(profile.currentVal)
  const [annualContrib,setContrib]     = useState(profile.annualContrib)
  const [returnRate,   setReturnRate]  = useState(profile.returnRate)
  const [target,       setTarget]      = useState(profile.target)
  const [annualIncome, setIncome]      = useState(profile.annualIncome)
  const [retireAge,    setRetireAge]   = useState(50)
  const [annualExp,    setAnnualExp]   = useState(profile.annualExpenses)
  const pc = onProfileChange

  const r = returnRate / 100

  // Coast FIRE
  const coastNum = Math.round(target / Math.pow(1 + r, Math.max(1, retireAge - age)))
  const isCoasted = currentVal >= coastNum
  const coastPct  = Math.min(currentVal / coastNum * 100, 100)

  // FIRE numbers
  const leanFIRE = annualExp * 25
  const fatFIRE  = annualExp * 33
  const leanYrs  = findY(currentVal, annualContrib, r, leanFIRE)
  const fatYrs   = findY(currentVal, annualContrib, r, fatFIRE)

  // Health score
  const sr = annualIncome > 0 ? annualContrib / annualIncome * 100 : 0
  const scores = [
    { label: 'Savings Rate',  score: Math.min(sr / 30 * 100, 100),      color: 'var(--green)' },
    { label: 'Consistency',   score: 85,                                  color: '#60a5fa' },
    { label: 'Diversify',     score: 50,                                  color: 'var(--gold)' },
    { label: 'Tax Strategy',  score: 40,                                  color: 'var(--red)' },
    { label: 'Growth Rate',   score: Math.min(returnRate / 12 * 100, 100), color: '#a78bfa' },
  ]
  const overallScore = Math.round(scores.reduce((s, x) => s + x.score, 0) / scores.length)
  const scoreGrade   = overallScore >= 80 ? 'A' : overallScore >= 65 ? 'B' : overallScore >= 50 ? 'C' : 'D'
  const scoreColor   = overallScore >= 80 ? 'var(--green)' : overallScore >= 65 ? '#a3e635' : overallScore >= 50 ? 'var(--gold)' : 'var(--red)'

  return (
    <div className="space-y-4">
      {/* Profile inputs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="card p-4"><NumInput label="Age"          value={age}          onChange={v => { setAge(v);        pc('age', v)          }} prefix="" suffix="yrs" min={18} max={70} /></div>
        <div className="card p-4"><NumInput label="Portfolio"    value={currentVal}   onChange={v => { setCurrentVal(v); pc('currentVal', v)   }} /></div>
        <div className="card p-4"><NumInput label="Annual Invest" value={annualContrib} onChange={v => { setContrib(v);  pc('annualContrib', v) }} /></div>
        <div className="card p-4"><NumInput label="Annual Income" value={annualIncome}  onChange={v => { setIncome(v);   pc('annualIncome', v)  }} /></div>
        <div className="card p-4"><NumInput label="Return %"     value={returnRate}   onChange={v => { setReturnRate(v); pc('returnRate', v)   }} prefix="" suffix="%" min={0} max={30} /></div>
        <div className="card p-4"><NumInput label="Target"       value={target}       onChange={v => { setTarget(v);    pc('target', v)        }} /></div>
        <div className="card p-4"><NumInput label="Retire Age"   value={retireAge}    onChange={setRetireAge}   prefix="" suffix="yrs" min={age + 1} max={80} /></div>
        <div className="card p-4"><NumInput label="Annual Expenses" value={annualExp}  onChange={v => { setAnnualExp(v); pc('annualExpenses', v) }} /></div>
      </div>

      {/* Coast FIRE */}
      <div className="card p-5">
        <Label>Coast FIRE</Label>
        <div className="text-[11px] font-mono mb-4" style={{ color: 'var(--text-faint)' }}>
          Amount where growth alone reaches {fmt$(target)} by age {retireAge} — no more contributions needed.
        </div>
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="rounded-xl p-4 text-center" style={{ background: isCoasted ? 'color-mix(in srgb, var(--green) 10%, transparent)' : 'var(--bg2)', border: `1px solid ${isCoasted ? 'var(--green)' : 'var(--border-dim)'}` }}>
            <div className="text-[9px] uppercase tracking-[2px] font-mono mb-2" style={{ color: 'var(--text-faint)' }}>Coast Number</div>
            <div className="font-mono font-bold text-[24px]" style={{ color: '#22d3ee' }}>{fmt$(coastNum)}</div>
          </div>
          <div className="rounded-xl p-4 text-center" style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)' }}>
            <div className="text-[9px] uppercase tracking-[2px] font-mono mb-2" style={{ color: 'var(--text-faint)' }}>Progress</div>
            <div className="font-mono font-bold text-[24px]" style={{ color: isCoasted ? 'var(--green)' : 'var(--gold)' }}>{coastPct.toFixed(0)}%</div>
          </div>
        </div>
        <div className="h-2 rounded-full" style={{ background: 'var(--bg2)' }}>
          <div className="h-full rounded-full transition-all" style={{ width: `${coastPct}%`, background: isCoasted ? 'var(--green)' : 'linear-gradient(90deg, var(--gold), var(--green))' }} />
        </div>
      </div>

      {/* FIRE numbers */}
      <div className="card p-5">
        <Label>FIRE Numbers</Label>
        <div className="grid grid-cols-2 gap-4 mt-3">
          <div className="rounded-xl p-4" style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)' }}>
            <div className="text-[9px] uppercase tracking-[2px] font-mono mb-2" style={{ color: 'var(--gold)' }}>Lean FIRE (25×)</div>
            <div className="font-mono font-bold text-[20px]" style={{ color: 'var(--gold)' }}>{fmt$(leanFIRE)}</div>
            <div className="font-mono text-[10px] mt-1" style={{ color: 'var(--text-faint)' }}>{leanYrs ? `Age ${age + leanYrs}` : '>50 yrs'}</div>
          </div>
          <div className="rounded-xl p-4" style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)' }}>
            <div className="text-[9px] uppercase tracking-[2px] font-mono mb-2" style={{ color: 'var(--green)' }}>Fat FIRE (33×)</div>
            <div className="font-mono font-bold text-[20px]" style={{ color: 'var(--green)' }}>{fmt$(fatFIRE)}</div>
            <div className="font-mono text-[10px] mt-1" style={{ color: 'var(--text-faint)' }}>{fatYrs ? `Age ${age + fatYrs}` : '>50 yrs'}</div>
          </div>
        </div>
      </div>

      {/* Health score */}
      <div className="card p-5">
        <Label>Financial Health Score</Label>
        <div className="flex items-center gap-6 mt-3">
          {/* Ring */}
          <div className="shrink-0 relative" style={{ width: 80, height: 80 }}>
            <svg width="80" height="80" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r="32" fill="none" stroke="var(--bg2)" strokeWidth="12" />
              <circle cx="40" cy="40" r="32" fill="none" stroke={scoreColor} strokeWidth="12"
                strokeDasharray={`${overallScore / 100 * 201} 201`} strokeLinecap="round"
                transform="rotate(-90 40 40)" />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center font-mono font-bold text-[22px]" style={{ color: scoreColor }}>{scoreGrade}</div>
          </div>
          <div className="flex-1 space-y-2">
            {scores.map(s => (
              <div key={s.label}>
                <div className="flex justify-between mb-0.5">
                  <span className="font-mono text-[10px]" style={{ color: 'var(--text-dim)' }}>{s.label}</span>
                  <span className="font-mono text-[10px]" style={{ color: s.color }}>{s.score.toFixed(0)}%</span>
                </div>
                <div className="h-1.5 rounded-full" style={{ background: 'var(--bg2)' }}>
                  <div className="h-full rounded-full" style={{ width: `${s.score}%`, background: s.color }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// ACTION PLAN SECTION
// ══════════════════════════════════════════════════════════════════════════════
function ActionPlanSection() {
  const plans = [
    {
      cat: 'Income', icon: '📈', color: 'var(--green)',
      items: ['Target next-level role within 12 months', 'Build side income of $5–10K/yr', 'Invest 50% of every raise', 'Leverage certifications for higher-comp roles'],
    },
    {
      cat: 'Investing', icon: '💎', color: '#60a5fa',
      items: ['Max Roth IRA ($7K/yr)', 'Capture full 401(k) employer match', 'Core 60%+ in broad index funds', 'Keep crypto under 10% of portfolio', 'Enable dividend reinvestment'],
    },
    {
      cat: 'Tax', icon: '🏛️', color: 'var(--gold)',
      items: ['Roth over Traditional while income is lower', 'Max HSA if you qualify — triple tax advantage', 'Tax-loss harvest in December', 'Hold positions 1+ year for 15% LTCG rate'],
    },
    {
      cat: 'Protect', icon: '🛡️', color: '#a78bfa',
      items: ['Build 3-month emergency fund first', 'Avoid lifestyle creep on every raise', 'Eliminate any debt above 6% interest', 'Get term life insurance when you have dependents'],
    },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {plans.map(p => (
        <div key={p.cat} className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-xl">{p.icon}</span>
            <div className="text-[10px] uppercase tracking-[2px] font-mono font-bold" style={{ color: p.color }}>{p.cat}</div>
          </div>
          <div className="space-y-2">
            {p.items.map((item, i) => (
              <div key={i} className="flex gap-2">
                <span className="shrink-0 font-mono text-[11px] mt-0.5" style={{ color: p.color }}>▸</span>
                <span className="text-[12px] leading-relaxed" style={{ color: 'var(--text-dim)' }}>{item}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ══════════════════════════════════════════════════════════════════════════════
const TABS = ['Overview', 'Net Worth', 'Calculator', 'What If', 'Income', 'Budget', 'Goals', 'Monte Carlo', 'Benchmarks', 'Tax & Debt', 'FIRE', 'Action Plan'] as const
type Tab = typeof TABS[number]

export default function WealthPage() {
  const { isPro } = usePlan()
  const [tab, setTab]           = useState<Tab>('Overview')
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput]       = useState('')
  const [streaming, setStreaming] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const tabBarRef = useRef<HTMLDivElement>(null)
  const activeTabRef = useRef<HTMLButtonElement>(null)

  // ── Shared profile state ────────────────────────────────────────────────────
  const [profile, setProfile] = useState<WealthProfile>(PROFILE_DEFAULTS)
  const [portfolioImport, setPortfolioImport] = useState<{ value: number; ready: boolean } | null>(null)
  const [importDismissed, setImportDismissed] = useState(false)

  const updateProfile = (k: keyof WealthProfile, v: number) => {
    setProfile(p => {
      const next = { ...p, [k]: v }
      try { localStorage.setItem('am_wealth_profile', JSON.stringify(next)) } catch {}
      return next
    })
  }

  useEffect(() => {
    // Load saved profile
    try {
      const saved = localStorage.getItem('am_wealth_profile')
      if (saved) setProfile({ ...PROFILE_DEFAULTS, ...JSON.parse(saved) })
    } catch {}

    // Detect portfolio from am_transactions + am_dashboard_cash
    try {
      const txRaw = localStorage.getItem('am_transactions')
      if (!txRaw) return
      const txs: { sym: string; type: string; shares: number; price: number; date: string }[] = JSON.parse(txRaw)
      if (!txs.length) return
      const map: Record<string, { shares: number; totalCost: number }> = {}
      for (const tx of [...txs].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())) {
        if (!map[tx.sym]) map[tx.sym] = { shares: 0, totalCost: 0 }
        if (tx.type === 'buy') { map[tx.sym].totalCost += tx.shares * tx.price; map[tx.sym].shares += tx.shares }
        else { const avg = map[tx.sym].shares > 0 ? map[tx.sym].totalCost / map[tx.sym].shares : 0; map[tx.sym].totalCost -= avg * tx.shares; map[tx.sym].shares -= tx.shares }
      }
      const holdings = Object.entries(map).filter(([, h]) => h.shares > 0.0001)
      if (!holdings.length) return
      setPortfolioImport({ value: 0, ready: false })
      const cash = parseFloat(localStorage.getItem('am_dashboard_cash') || '0') || 0
      const symbols = holdings.map(([sym]) => sym).join(',')
      fetch(`/api/quotes?symbols=${symbols}`)
        .then(r => r.json())
        .then((quotes: { symbol: string; price: number }[]) => {
          let total = cash
          for (const [sym, h] of holdings) {
            const q = quotes.find(q => q.symbol === sym)
            total += h.shares * (q?.price ?? (h.totalCost / h.shares))
          }
          const val = Math.round(total)
          setPortfolioImport({ value: val, ready: true })
          // Auto-populate currentVal only if no saved profile has been customized
          try {
            const savedStr = localStorage.getItem('am_wealth_profile')
            const savedProfile = savedStr ? JSON.parse(savedStr) as { currentVal?: number } : null
            if (!savedProfile || savedProfile.currentVal === PROFILE_DEFAULTS.currentVal) {
              setProfile(p => {
                const next = { ...p, currentVal: val }
                try { localStorage.setItem('am_wealth_profile', JSON.stringify(next)) } catch {}
                return next
              })
            }
          } catch {}
        })
        .catch(() => {
          const costBasis = holdings.reduce((s, [, h]) => s + h.totalCost, 0) + cash
          const val = Math.round(costBasis)
          setPortfolioImport({ value: val, ready: true })
          try {
            const savedStr = localStorage.getItem('am_wealth_profile')
            const savedProfile = savedStr ? JSON.parse(savedStr) as { currentVal?: number } : null
            if (!savedProfile || savedProfile.currentVal === PROFILE_DEFAULTS.currentVal) {
              setProfile(p => {
                const next = { ...p, currentVal: val }
                try { localStorage.setItem('am_wealth_profile', JSON.stringify(next)) } catch {}
                return next
              })
            }
          } catch {}
        })
    } catch {}
  }, [])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  async function send(text?: string) {
    const content = (text ?? input).trim()
    if (!content || streaming) return
    setInput('')
    const next: Message[] = [...messages, { role: 'user', content }]
    setMessages(next)
    setStreaming(true)
    try {
      const res = await fetch('/api/wealth-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next }),
      })
      if (!res.body) throw new Error('No body')
      const reader  = res.body.getReader()
      const decoder = new TextDecoder()
      let buf = '', assistantText = ''
      setMessages(m => [...m, { role: 'assistant', content: '' }])
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += decoder.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const payload = line.slice(6)
          if (payload === '[DONE]') break
          try {
            const parsed = JSON.parse(payload)
            if (parsed.text) {
              assistantText += parsed.text
              setMessages(m => { const u = [...m]; u[u.length - 1] = { role: 'assistant', content: assistantText }; return u })
            }
          } catch { /* ignore */ }
        }
      }
    } catch {
      setMessages(m => [...m, { role: 'assistant', content: 'Sorry, I had trouble responding. Please try again.' }])
    }
    setStreaming(false)
  }

  // ── Scroll active tab into view ──────────────────────────────────────────────
  useEffect(() => {
    const btn = activeTabRef.current
    const bar = tabBarRef.current
    if (!btn || !bar) return
    const { offsetLeft, offsetWidth } = btn
    const { scrollLeft, clientWidth } = bar
    if (offsetLeft < scrollLeft) bar.scrollTo({ left: offsetLeft - 8, behavior: 'smooth' })
    else if (offsetLeft + offsetWidth > scrollLeft + clientWidth) bar.scrollTo({ left: offsetLeft + offsetWidth - clientWidth + 8, behavior: 'smooth' })
  }, [tab])

  // ── Live-computed KPI values ─────────────────────────────────────────────────
  const fireNumber   = profile.annualExpenses > 0 ? Math.round(profile.annualExpenses / 0.04) : Math.round(profile.annualIncome * 0.7 / 0.04)
  const savingsRate  = profile.annualIncome > 0 ? (profile.annualContrib / profile.annualIncome * 100) : 0
  const yearsToFIRE  = useMemo(() => findY(profile.currentVal, profile.annualContrib, profile.returnRate / 100, fireNumber), [profile, fireNumber])
  const fireAge      = yearsToFIRE ? profile.age + yearsToFIRE : null
  const srScore      = Math.min((savingsRate || 0) / 30 * 100, 100)
  const emScore      = Math.min((profile.emergencyMonths || 0) / 6 * 100, 100)
  const fireProgress = fireNumber > 0 ? Math.min((profile.currentVal || 0) / fireNumber * 100, 100) : 0
  const healthScore  = Math.round(srScore * 0.4 + emScore * 0.3 + fireProgress * 0.3)
  const healthGrade  = healthScore >= 80 ? 'Excellent' : healthScore >= 65 ? 'Good' : healthScore >= 50 ? 'Fair' : 'Needs Work'
  const healthColor  = healthScore >= 80 ? 'var(--green)' : healthScore >= 65 ? 'var(--gold)' : healthScore >= 50 ? '#fb923c' : 'var(--red)'
  const [showHealthBreakdown, setShowHealthBreakdown] = useState(false)
  const [openTip, setOpenTip] = useState<string | null>(null)
  const [resetPending, setResetPending] = useState(false)

  const kpiCards = [
    {
      label: 'Health Score', value: String(healthScore), sub: healthGrade, color: healthColor,
      tip: 'Weighted score: Savings Rate (40%) + Emergency Fund (30%) + FIRE Progress (30%). Click ⓘ to see your full breakdown and what to improve.', isHealth: true,
    },
    {
      label: 'Net Worth', value: fmtK(profile.currentVal), sub: 'Total assets − debts', color: 'var(--green)',
      tip: `Formula: Total Assets − Total Debts\nGo to the Net Worth tab to enter your accounts and debts — it will auto-update this number.`,
    },
    {
      label: 'FIRE Number', value: fmtK(fireNumber), sub: 'Expenses × 25', color: '#60a5fa',
      tip: `Formula: Annual Expenses ÷ 4% = ${fmtK(fireNumber)}\nBased on the 4% rule: a portfolio this size lets you withdraw your annual expenses every year indefinitely. Update "Expenses" in your profile to recalculate.`,
    },
    {
      label: 'Savings Rate', value: `${savingsRate.toFixed(1)}%`, sub: savingsRate >= 25 ? 'On track — great work' : savingsRate >= 15 ? 'Good — aim for 25%+' : 'Low — target 15%+', color: savingsRate >= 25 ? 'var(--green)' : savingsRate >= 15 ? 'var(--gold)' : 'var(--red)',
      tip: `Formula: Annual Investments ÷ Annual Income × 100\n= ${fmt$(profile.annualContrib)} ÷ ${fmt$(profile.annualIncome)} × 100 = ${savingsRate.toFixed(1)}%\nTarget: 25%+ for early retirement. Update "Invest/yr" or "Income" in your profile.`,
    },
    {
      label: 'Retire In', value: yearsToFIRE ? `${yearsToFIRE}y` : '—', sub: fireAge ? `Reach FI at age ${fireAge}` : 'Adjust inputs', color: fireAge && fireAge <= 65 ? 'var(--green)' : 'var(--gold)',
      tip: `How many years until your portfolio hits your FIRE Number at the current savings rate and return.\nRight now: ${fmtK(profile.currentVal)} growing at ${profile.returnRate}% + ${fmt$(profile.annualContrib)}/yr → ${fmtK(fireNumber)} target.\nAdjust contributions or return rate in the Calculator tab to explore scenarios.`,
    },
  ]

  const starters = useMemo(() => [
    `At ${fmt$(profile.annualContrib)}/yr invested, when do I hit ${fmtK(profile.target)}?`,
    `My savings rate is ${savingsRate.toFixed(0)}% — what if I pushed it to 25%?`,
    `I have ${fmtK(profile.currentVal)} now. Can I retire by ${profile.age + 20}?`,
    `How can I improve my Health Score from ${healthScore} to 80+?`,
  ], [profile, savingsRate, healthScore])

  if (!isPro) return (
    <AppShell>
      <ProGate
        feature="Wealth Planner"
        description="AI-powered financial coaching — FIRE calculator, net worth tracking, savings rate analysis, and a personalized coach that learns your financial history."
      />
    </AppShell>
  )

  return (
    <AppShell>
      <div>
        {/* Header + stats + tabs */}
        <div className="mb-6">
          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full mb-2"
              style={{ background: 'rgba(201,168,76,0.12)', border: '1px solid rgba(201,168,76,0.3)' }}>
              <svg width="9" height="9" viewBox="0 0 16 16" fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 1v3M8 12v3M1 8h3M12 8h3M3.05 3.05l2.12 2.12M10.83 10.83l2.12 2.12M10.83 5.17l2.12-2.12M3.05 12.95l2.12-2.12" />
              </svg>
              <span className="text-[9px] uppercase tracking-[2px] font-mono" style={{ color: 'var(--gold)' }}>AI-Powered by Claude</span>
            </div>
            <h1 className="font-serif text-3xl">Wealth Planner</h1>
            <p className="text-[13px] mt-1" style={{ color: 'var(--text-dim)' }}>
              Your personal financial coach — net worth tracking, projections, and AI coaching.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
            {kpiCards.map(s => {
              const tipOpen = s.isHealth ? showHealthBreakdown : openTip === s.label
              return (
                <div key={s.label} className="card p-4 flex flex-col">
                  <div className="flex items-center gap-1 mb-2">
                    <div className="text-[9px] uppercase tracking-[2px] font-mono" style={{ color: 'var(--text-faint)' }}>{s.label}</div>
                    <button
                      onClick={() => {
                        if (s.isHealth) { setShowHealthBreakdown(p => !p); setOpenTip(null) }
                        else { setOpenTip(openTip === s.label ? null : s.label); setShowHealthBreakdown(false) }
                      }}
                      className="text-[10px] ml-auto cursor-pointer transition-colors"
                      style={{ color: tipOpen ? s.color : 'var(--text-faint)', background: 'none', border: 'none', padding: 0 }}>
                      ⓘ
                    </button>
                  </div>
                  <div className="font-mono text-[18px] font-bold mb-0.5 transition-all" style={{ color: s.color }}>{s.value}</div>
                  <div className="text-[10px] font-mono mt-auto" style={{ color: 'var(--text-faint)' }}>{s.sub}</div>
                  {tipOpen && !s.isHealth && (
                    <div className="mt-3 pt-2 text-[10px] font-mono leading-relaxed whitespace-pre-line"
                      style={{ borderTop: `1px solid ${s.color}30`, color: 'var(--text-dim)' }}>
                      {s.tip}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Health Score breakdown */}
          {showHealthBreakdown && (() => {
            const breakdown = [
              {
                label: 'Savings Rate', score: srScore, weight: 0.4, color: 'var(--green)',
                points: Math.round(srScore * 0.4),
                status: savingsRate >= 30 ? '✓ Target reached (30%+)' : `${savingsRate.toFixed(1)}% saved — target 30%`,
                fix: savingsRate < 15 ? 'Increase your annual investment amount' : savingsRate < 30 ? 'Push toward 30% savings rate to max this component' : null,
              },
              {
                label: 'Emergency Fund', score: emScore, weight: 0.3, color: '#60a5fa',
                points: Math.round(emScore * 0.3),
                status: profile.emergencyMonths >= 6 ? '✓ 6+ months covered' : `${(profile.emergencyMonths || 0).toFixed(1)} mo covered — target 6 mo`,
                fix: profile.emergencyMonths < 6 ? `Save ${fmtK((6 - (profile.emergencyMonths || 0)) * (profile.annualExpenses / 12))} more to reach 6 months` : null,
              },
              {
                label: 'FIRE Progress', score: fireProgress, weight: 0.3, color: 'var(--gold)',
                points: Math.round(fireProgress * 0.3),
                status: `${fireProgress.toFixed(1)}% of ${fmtK(fireNumber)} goal`,
                fix: fireProgress < 20 ? 'Increase contributions or set a realistic FIRE target' : null,
              },
            ]
            return (
              <div className="card p-4 mb-4" style={{ border: `1px solid ${healthColor}30` }}>
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono text-[10px] uppercase tracking-[2px]" style={{ color: 'var(--text-faint)' }}>Score Breakdown</span>
                  <span className="font-mono text-[11px] font-bold" style={{ color: healthColor }}>{healthScore}/100 — {healthGrade}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {breakdown.map(b => (
                    <div key={b.label} className="p-3 rounded-xl" style={{ background: 'var(--bg2)' }}>
                      <div className="flex justify-between items-start mb-2">
                        <span className="font-mono text-[10px] font-semibold" style={{ color: 'var(--text-dim)' }}>{b.label}</span>
                        <span className="font-mono text-[11px] font-bold" style={{ color: b.color }}>+{b.points} pts</span>
                      </div>
                      <div className="h-1.5 rounded-full mb-2" style={{ background: 'var(--border-dim)' }}>
                        <div className="h-full rounded-full" style={{ width: `${b.score}%`, background: b.color }} />
                      </div>
                      <div className="font-mono text-[9px] mb-1" style={{ color: 'var(--text-dim)' }}>{b.status}</div>
                      {b.fix && <div className="font-mono text-[9px]" style={{ color: 'var(--gold)' }}>→ {b.fix}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )
          })()}

          {/* FIRE goal progress bar */}
          <div className="card px-4 py-3 mb-4">
            <div className="flex justify-between items-center mb-2">
              <span className="font-mono text-[10px]" style={{ color: 'var(--text-faint)' }}>Progress to FIRE Goal</span>
              <span className="font-mono text-[11px] font-bold" style={{ color: '#fff' }}>{fireProgress.toFixed(1)}%</span>
            </div>
            <div className="h-2 rounded-full" style={{ background: 'var(--bg2)' }}>
              <div className="h-full rounded-full transition-all duration-500" style={{ width: `${fireProgress}%`, background: 'linear-gradient(90deg, var(--gold), var(--green))' }} />
            </div>
            <div className="flex justify-between font-mono text-[9px] mt-1" style={{ color: 'var(--text-faint)' }}>
              <span>{fmtK(profile.currentVal)}</span>
              <span>{fmtK(fireNumber)}</span>
            </div>
          </div>

          {/* Portfolio import banner */}
          {portfolioImport?.ready && !importDismissed && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl mb-4"
              style={{ background: 'rgba(201,168,76,0.07)', borderLeft: '3px solid var(--gold)', border: '1px solid rgba(201,168,76,0.25)', borderLeftWidth: '3px', borderLeftColor: 'var(--gold)' }}>
              <div className="flex items-center gap-2">
                <span className="text-[13px]">📊</span>
                <span className="font-mono text-[11px]" style={{ color: 'var(--text-dim)' }}>
                  Portfolio value auto-imported from My Portfolio —{' '}
                  <span className="font-bold" style={{ color: 'var(--gold)' }}>{fmt$(portfolioImport.value)}</span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => { updateProfile('currentVal', portfolioImport.value); setImportDismissed(true) }}
                  className="px-3 py-1 rounded-lg text-[11px] font-semibold"
                  style={{ background: 'rgba(201,168,76,0.18)', border: '1px solid rgba(201,168,76,0.4)', color: 'var(--gold)' }}>
                  Override Value
                </button>
                <button onClick={() => setImportDismissed(true)}
                  className="text-[11px] px-2 py-1 rounded-lg"
                  style={{ color: 'var(--text-faint)', background: 'var(--bg2)' }}>✕</button>
              </div>
            </div>
          )}

          {/* Shared profile pill — editable, pre-fills all planning tabs */}
          <div className="overflow-x-auto mb-4">
            <div className="flex gap-2 items-center px-3 py-2 rounded-xl" style={{ background: 'var(--surface2)', border: '1px solid var(--border-dim)', width: 'max-content', minWidth: '100%' }}>
              <span className="text-[9px] uppercase tracking-[2px] font-mono shrink-0 mr-1" style={{ color: 'var(--text-faint)' }}>Profile</span>
              {([
                { k: 'age'             as const, label: 'Age',        suffix: 'yrs', prefix: '',  tip: 'Your current age' },
                { k: 'currentVal'      as const, label: 'Portfolio',  suffix: '',    prefix: '$', tip: 'Current invested portfolio. Auto-updates from Net Worth tab.' },
                { k: 'annualIncome'    as const, label: 'Income',     suffix: '',    prefix: '$', tip: 'Gross annual income. Auto-updates from Budget tab.' },
                { k: 'annualContrib'   as const, label: 'Invest/yr',  suffix: '',    prefix: '$', tip: 'Amount invested per year' },
                { k: 'annualExpenses'  as const, label: 'Expenses',   suffix: '',    prefix: '$', tip: 'Annual living expenses — used to calculate your FIRE number' },
                { k: 'returnRate'      as const, label: 'Return %',   suffix: '%',   prefix: '',  tip: '10% = historical S&P 500 average. Conservative: 5–6%.' },
                { k: 'emergencyMonths' as const, label: 'Emerg. Fund',suffix: 'mo',  prefix: '',  tip: 'Months of expenses in emergency savings. Target: 6+' },
                { k: 'target'          as const, label: 'Target',     suffix: '',    prefix: '$', tip: 'Portfolio value you are working toward' },
              ] as { k: keyof WealthProfile; label: string; suffix: string; prefix: string; tip: string }[]).map(f => (
                <PillField key={f.k} field={f} value={profile[f.k] as number} onChange={v => updateProfile(f.k, v)} />
              ))}
              <button onClick={() => setResetPending(true)}
                className="text-[9px] font-mono px-2 py-1 rounded-lg ml-2 shrink-0"
                style={{ color: 'var(--text-faint)', background: 'transparent' }}>↺ Reset</button>
            </div>
          </div>

          {/* Reset confirmation */}
          {resetPending && (
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl mb-4"
              style={{ background: 'rgba(232,57,77,0.08)', border: '1px solid rgba(232,57,77,0.25)' }}>
              <span className="font-mono text-[12px]" style={{ color: 'var(--red)' }}>Reset all profile data?</span>
              <button onClick={() => { setProfile(PROFILE_DEFAULTS); try { localStorage.removeItem('am_wealth_profile') } catch {} setResetPending(false) }}
                className="px-3 py-1 rounded-lg text-[11px] font-semibold" style={{ background: 'var(--red)', color: '#fff' }}>Yes, reset</button>
              <button onClick={() => setResetPending(false)}
                className="px-3 py-1 rounded-lg text-[11px]" style={{ background: 'var(--bg2)', color: 'var(--text-faint)' }}>Cancel</button>
            </div>
          )}

          <div className="relative mb-2">
            <div ref={tabBarRef} className="flex gap-1 p-1 rounded-xl overflow-x-auto scrollbar-none" style={{ background: 'var(--surface2)', whiteSpace: 'nowrap' }}>
              {TABS.map(t => (
                <button key={t} ref={t === tab ? activeTabRef : undefined} onClick={() => setTab(t)}
                  className="px-4 py-2 rounded-lg text-[12px] font-medium transition-all shrink-0"
                  style={{
                    background:   tab === t ? 'var(--surface)' : 'transparent',
                    color:        tab === t ? 'var(--text)' : 'var(--text-faint)',
                    border:       tab === t ? '1px solid var(--border-dim)' : '1px solid transparent',
                    borderBottom: tab === t ? '2px solid var(--gold)' : '2px solid transparent',
                    fontWeight:   tab === t ? 600 : 400,
                  }}>
                  {t}
                </button>
              ))}
            </div>
            <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-6 rounded-l-xl"
              style={{ background: 'linear-gradient(to left, transparent, var(--surface2))' }} />
            <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-6 rounded-r-xl"
              style={{ background: 'linear-gradient(to right, transparent, var(--surface2))' }} />
          </div>
        </div>{/* /max-w-4xl */}

        {/* Overview — AI Wealth Coach */}
        {tab === 'Overview' && (
          <div className="max-w-4xl">
          <div className="card flex flex-col" style={{ minHeight: 500 }}>
            <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: 'var(--border-dim)' }}>
              <div className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: 'var(--ai)' }}>
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 1v3M8 12v3M1 8h3M12 8h3M3.05 3.05l2.12 2.12M10.83 10.83l2.12 2.12M10.83 5.17l2.12-2.12M3.05 12.95l2.12-2.12" />
                </svg>
              </div>
              <div>
                <div className="text-[13px] font-semibold">AI Wealth Coach</div>
                <div className="text-[10px]" style={{ color: 'var(--text-faint)' }}>Powered by Claude AI</div>
              </div>
              <div className="ml-auto flex items-center gap-1.5 text-[10px]" style={{ color: 'var(--green)' }}>
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse inline-block" />
                Online
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4" style={{ minHeight: 340 }}>
              {messages.length === 0 && (
                <div className="pt-6">
                  {/* Welcome message from the AI */}
                  <div className="flex justify-start mb-6">
                    <div className="max-w-[85%] px-4 py-3 rounded-2xl text-[13px] leading-relaxed"
                      style={{ background: 'var(--surface2)', border: '1px solid var(--border-dim)', color: 'var(--text)' }}>
                      Hi! I&apos;m your AI Wealth Coach. Based on your profile, I can see you&apos;re working toward a <strong style={{ color: 'var(--gold)' }}>{fmtK(profile.target)}</strong> goal with <strong style={{ color: 'var(--green)' }}>{fmtK(profile.currentVal)}</strong> invested so far.<br /><br />
                      Your current health score is <strong style={{ color: healthColor }}>{healthScore}/100 ({healthGrade})</strong>. Ask me anything — or pick a question below.
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-lg">
                    {starters.map(s => (
                      <button key={s} onClick={() => send(s)}
                        className="px-4 py-3 rounded-xl text-left text-[12px] transition-all"
                        style={{ background: 'var(--surface2)', border: '1px solid var(--border-dim)', color: 'var(--text-dim)' }}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className="max-w-[80%] px-4 py-3 rounded-2xl text-[13px] leading-relaxed whitespace-pre-wrap"
                    style={{
                      background: m.role === 'user' ? 'var(--gold)' : 'var(--surface2)',
                      color:      m.role === 'user' ? '#000' : 'var(--text)',
                      border:     m.role === 'assistant' ? '1px solid var(--border-dim)' : 'none',
                    }}>
                    {m.content || (streaming && i === messages.length - 1
                      ? <span className="inline-flex gap-1 items-center">
                          {[0, 1, 2].map(j => (
                            <span key={j} className="w-1.5 h-1.5 rounded-full bg-current animate-bounce"
                              style={{ animationDelay: `${j * 0.15}s` }} />
                          ))}
                        </span>
                      : null)}
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>

            <div className="px-4 py-3 border-t" style={{ borderColor: 'var(--border-dim)' }}>
              <form onSubmit={e => { e.preventDefault(); send() }} className="flex gap-3">
                <input value={input} onChange={e => setInput(e.target.value)}
                  placeholder="Ask about retirement, FIRE, savings rate, net worth…"
                  className="flex-1 px-4 py-2.5 rounded-xl text-[13px] outline-none"
                  style={{ background: 'var(--bg2)', border: '1px solid var(--border-dim)', color: 'var(--text)', fontFamily: 'Poppins, sans-serif' }}
                  disabled={streaming} />
                <button type="submit" disabled={streaming || !input.trim()}
                  className="px-5 py-2.5 rounded-xl text-[13px] font-semibold"
                  style={{ background: 'var(--gold)', color: '#000', opacity: (streaming || !input.trim()) ? 0.5 : 1 }}>
                  Send
                </button>
              </form>
            </div>
          </div>
          </div>
        )}

        {tab === 'Net Worth'  && <NetWorthSection  onProfileChange={updateProfile} />}
        {tab === 'Calculator' && <CalculatorSection profile={profile} onProfileChange={updateProfile} />}
        {tab === 'What If'    && <WhatIfSection     profile={profile} onProfileChange={updateProfile} />}
        {tab === 'Income'     && <IncomeSection     profile={profile} onProfileChange={updateProfile} />}
        {tab === 'Budget'     && <BudgetSection     onProfileChange={updateProfile} />}
        {tab === 'Goals'      && <GoalsSection profile={profile} onProfileChange={updateProfile} />}
        {tab === 'Monte Carlo'&& <MonteCarloSection profile={profile} onProfileChange={updateProfile} />}
        {tab === 'Benchmarks' && <BenchmarksSection profile={profile} onProfileChange={updateProfile} />}
        {tab === 'Tax & Debt' && <TaxDebtSection />}
        {tab === 'FIRE'       && <FIRESection       profile={profile} onProfileChange={updateProfile} />}
        {tab === 'Action Plan'&& <ActionPlanSection />}
      </div>
    </AppShell>

  )
}

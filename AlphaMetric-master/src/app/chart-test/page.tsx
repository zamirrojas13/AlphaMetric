'use client'
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend } from 'recharts'

const testMetricData = [
  { year: '2019', value: 58896000000, projected: false },
  { year: '2020', value: 73365000000, projected: false },
  { year: '2021', value: 92953000000, projected: false },
  { year: '2022', value: 111443000000, projected: false },
  { year: '2023', value: 99584000000, projected: false },
  { year: '2024', value: 108807000000, projected: false },
  { year: '2025', value: 125000000000, projected: true },
  { year: '2026', value: 143000000000, projected: true },
  { year: '2027', value: 164000000000, projected: true },
  { year: '2028', value: 188000000000, projected: true },
  { year: '2029', value: 216000000000, projected: true },
]

const testPriceData = [
  { year: '2024', price: 250 },
  { year: '2029', price: 680 },
]

export default function ChartTest() {
  return (
    <div style={{ padding: 40, background: '#080A0E', minHeight: '100vh' }}>
      <h2 style={{ color: '#C9A84C', marginBottom: 20 }}>Chart Test</h2>
      
      <div style={{ background: '#141A24', padding: 20, borderRadius: 12, marginBottom: 20 }}>
        <p style={{ color: '#fff', marginBottom: 10 }}>FCF Historical & Projected</p>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={testMetricData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="year" tick={{ fill: '#454D60', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#454D60', fontSize: 11 }} axisLine={false} tickLine={false}
              tickFormatter={v => '$' + (v/1e9).toFixed(0) + 'B'} />
            <Tooltip
              contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, fontSize: 13, color: 'var(--text)', boxShadow: '0 4px 24px rgba(0,0,0,0.18)', padding: '8px 14px' }}
              formatter={(v: number) => ['$' + (v/1e9).toFixed(1) + 'B', 'FCF']}
            />
            <Bar dataKey="value" radius={[3,3,0,0]}>
              {testMetricData.map((entry, index) => (
                <Cell key={index} fill={entry.projected ? '#C9A84C' : '#3B4D6B'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div style={{ background: '#141A24', padding: 20, borderRadius: 12 }}>
        <p style={{ color: '#fff', marginBottom: 10 }}>Stock Price Today vs Target</p>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={testPriceData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="year" tick={{ fill: '#454D60', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#454D60', fontSize: 11 }} axisLine={false} tickLine={false}
              tickFormatter={v => '$' + v} />
            <Tooltip
              contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, fontSize: 13, color: 'var(--text)', boxShadow: '0 4px 24px rgba(0,0,0,0.18)', padding: '8px 14px' }}
              formatter={(v: number) => ['$' + v.toFixed(2), 'Price']}
            />
            <Line type="monotone" dataKey="price" stroke="#C9A84C" strokeWidth={3}
              dot={{ r: 6, fill: '#C9A84C', stroke: '#080A0E', strokeWidth: 2 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
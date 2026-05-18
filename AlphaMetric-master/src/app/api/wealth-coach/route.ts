import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

interface HistorySession {
  analyzedAt:      number
  healthScore:     number
  headline:        string
  insights:        { type: string; category: string }[]
  optimizedContrib:number
  snapshot: {
    savingsRate:     number
    monthlyContrib:  number
    totalExpenses:   number
    monthlyTakeHome: number
    netWorth:        number
    startingValue:   number
  }
}

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function delta(prev: number, curr: number, prefix = '$') {
  const diff = curr - prev
  const sign = diff >= 0 ? '↑' : '↓'
  const abs  = Math.abs(diff)
  return `${sign} ${prefix === '%' ? abs.toFixed(1) + '%' : '$' + Math.round(abs).toLocaleString()}`
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { inputs, monthlyTakeHome, totalExpenses, monthlySurplus, savingsRate, history = [] } = body
  const prevSessions: HistorySession[] = (history as HistorySession[]).slice(0, 3)

  const expenseLines = [
    inputs.rent           > 0 ? `  Rent/Mortgage: $${inputs.rent}/mo` : null,
    inputs.utilities      > 0 ? `  Utilities: $${inputs.utilities}/mo` : null,
    inputs.otherHousing   > 0 ? `  Other housing: $${inputs.otherHousing}/mo` : null,
    inputs.carPayment     > 0 ? `  Car payment: $${inputs.carPayment}/mo` : null,
    inputs.carInsurance   > 0 ? `  Car insurance: $${inputs.carInsurance}/mo` : null,
    inputs.gas            > 0 ? `  Gas: $${inputs.gas}/mo` : null,
    inputs.groceries      > 0 ? `  Groceries: $${inputs.groceries}/mo` : null,
    inputs.diningOut      > 0 ? `  Dining out: $${inputs.diningOut}/mo` : null,
    inputs.healthInsurance> 0 ? `  Health insurance: $${inputs.healthInsurance}/mo` : null,
    inputs.otherHealthcare> 0 ? `  Other healthcare: $${inputs.otherHealthcare}/mo` : null,
    inputs.phone          > 0 ? `  Phone: $${inputs.phone}/mo` : null,
    inputs.subscriptions  > 0 ? `  Subscriptions: $${inputs.subscriptions}/mo` : null,
    inputs.entertainment  > 0 ? `  Entertainment: $${inputs.entertainment}/mo` : null,
    inputs.otherLifestyle > 0 ? `  Other lifestyle: $${inputs.otherLifestyle}/mo` : null,
  ].filter(Boolean).join('\n')

  // ── History context ─────────────────────────────────────────────────────────
  const historyBlock = prevSessions.length > 0 ? `
COACHING HISTORY — ${prevSessions.length} previous session${prevSessions.length > 1 ? 's' : ''} (newest first):
${prevSessions.map(s => {
    const issues = s.insights.filter(i => i.type !== 'positive').map(i => i.category).join(', ')
    return `[${formatDate(s.analyzedAt)}] Score: ${s.healthScore} — "${s.headline}"
  Issues flagged: ${issues || 'none'}
  Was saving: $${s.snapshot.monthlyContrib}/mo (${s.snapshot.savingsRate.toFixed(1)}% rate), net worth: $${Math.round(s.snapshot.netWorth).toLocaleString()}`
  }).join('\n\n')}

Changes since last session (${formatDate(prevSessions[0].analyzedAt)}):
  Savings rate:   ${prevSessions[0].snapshot.savingsRate.toFixed(1)}% → ${savingsRate.toFixed(1)}%  ${delta(prevSessions[0].snapshot.savingsRate, savingsRate, '%')}
  Contribution:   $${prevSessions[0].snapshot.monthlyContrib} → $${inputs.monthlyContrib}  ${delta(prevSessions[0].snapshot.monthlyContrib, inputs.monthlyContrib)}
  Take-home:      $${Math.round(prevSessions[0].snapshot.monthlyTakeHome)} → $${Math.round(monthlyTakeHome)}  ${delta(prevSessions[0].snapshot.monthlyTakeHome, monthlyTakeHome)}
  Net worth:      $${Math.round(prevSessions[0].snapshot.netWorth).toLocaleString()} → $${Math.round(inputs.startingValue + (inputs.homeValue || 0) + (inputs.otherAssets || 0) - (inputs.mortgageBalance || 0) - (inputs.carLoanBalance || 0) - (inputs.studentLoans || 0) - (inputs.creditCardDebt || 0) - (inputs.otherLiabilities || 0)).toLocaleString()}
  Expenses:       $${Math.round(prevSessions[0].snapshot.totalExpenses)} → $${Math.round(totalExpenses)}  ${delta(prevSessions[0].snapshot.totalExpenses, totalExpenses)}
` : ''

  const isFirstSession = prevSessions.length === 0

  const prompt = `You are a sharp, direct financial coach with memory of past sessions. Analyze this investor's wealth plan and return ONLY a raw JSON object — no markdown, no code fences, no text outside the JSON.
${historyBlock}
CURRENT SNAPSHOT:
- Gross income: $${inputs.annualSalary.toLocaleString()}/yr (${inputs.taxRate}% tax) → $${Math.round(monthlyTakeHome).toLocaleString()}/mo take-home
${inputs.otherMonthlyIncome > 0 ? `- Other income: $${inputs.otherMonthlyIncome}/mo` : ''}
${inputs.salaryGrowth > 0 ? `- Salary grows ${inputs.salaryGrowth}%/yr` : ''}

Monthly expenses — $${Math.round(totalExpenses).toLocaleString()} total:
${expenseLines || '  (none entered yet)'}

Portfolio:
- Current value: $${inputs.startingValue.toLocaleString()}
- Contributing: $${inputs.monthlyContrib}/mo (${savingsRate.toFixed(1)}% savings rate)
- Expected return: ${inputs.annualReturn}%/yr over ${inputs.years} years
- Inflation: ${inputs.inflationRate}%/yr
- Available surplus after all expenses: $${Math.round(monthlySurplus).toLocaleString()}/mo

Return exactly this JSON shape:
{
  "healthScore": <integer 0–100>,
  "headline": "<10 words max — their single biggest opportunity or strength>",
  "summary": "<2 sharp sentences about their financial picture using specific dollar figures>",
  "progressNote": ${isFirstSession ? 'null' : '"<1 sentence specifically about what changed since the last session — mention the actual numbers that improved or worsened. Be specific: savings rate, contributions, expenses, net worth.>"'},
  "insights": [
    {
      "type": "warning" | "opportunity" | "positive",
      "category": "<expense category label — use the SAME category names as previous sessions for recurring issues>",
      "title": "<specific finding, include the actual dollar amount>",
      "body": "<1–2 sentences. Be direct. Use their actual numbers. If this was flagged before, say so.>",
      "recommendedCut": <monthly dollar amount to redirect to investments, or null>
    }
  ],
  "optimizedContrib": <total recommended monthly investment contribution as integer>,
  "optimizedNote": "<one sentence: which specific changes drive the optimized contribution>"
}

Scoring guide (start at 50):
+15 if savings rate ≥ 20%, +8 if savings rate 10–19%, -15 if savings rate < 10%
+10 if expenses < 50% of take-home, -10 if expenses > 75% of take-home
+8 if starting portfolio > $50K, +5 if salary growth > 0
-5 if no lump sums and years > 15
Cap between 5 and 98.

Rules:
- Include 3–5 insights. Only mention expense categories where the user entered a value > 0.
- Always include one insight about savings rate.
- optimizedContrib must be ≤ (monthlySurplus + current monthlyContrib).
- ${isFirstSession
    ? 'This is their first session — no history to reference.'
    : 'Reference the history. Explicitly acknowledge improvements. Call out regressions. Use phrases like "Since your last check-in..." or "You\'ve improved..." or "Your [category] spending has risen since we last spoke."'}
- Be analytical, specific, and empathetic. Do not moralize.`

  try {
    const message = await client.messages.create({
      model:      'claude-sonnet-4-6',
      max_tokens: 1600,
      messages:   [{ role: 'user', content: prompt }],
    })

    const text  = message.content[0].type === 'text' ? message.content[0].text : ''
    const match = text.match(/\{[\s\S]*\}/)
    if (!match) throw new Error('No JSON in response')
    const analysis = JSON.parse(match[0])
    return NextResponse.json(analysis)
  } catch (e) {
    console.error('wealth-coach error:', e)
    return NextResponse.json({ error: 'Analysis failed' }, { status: 500 })
  }
}
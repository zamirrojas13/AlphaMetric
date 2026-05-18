import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'

const anthropic = new Anthropic()

export async function POST(req: NextRequest) {
  const { holdings, metrics } = await req.json()

  const rows = (holdings as Array<{
    sym: string; name: string; shares: number; avgCost: number
    price: number; value: number; pct: number; gainPct: number
  }>)
    .map(h =>
      `• ${h.sym} (${h.name}): ${h.shares} shares | Avg cost $${h.avgCost.toFixed(2)} → Current $${h.price.toFixed(2)} | Value $${h.value.toLocaleString('en-US', { maximumFractionDigits: 0 })} | Weight ${h.pct.toFixed(1)}% | Return ${h.gainPct >= 0 ? '+' : ''}${h.gainPct.toFixed(1)}%`
    )
    .join('\n')

  const prompt = `You are a senior portfolio analyst preparing a detailed professional analysis for a retail investor. This is for informational and educational purposes only — not investment advice.

PORTFOLIO HOLDINGS:
${rows}

PORTFOLIO METRICS:
- Total Invested Value: $${(metrics.totalValue as number).toLocaleString('en-US', { maximumFractionDigits: 0 })}
- Cash Position: $${(metrics.cash as number).toLocaleString('en-US', { maximumFractionDigits: 0 })}
- All-Time Return: ${metrics.totalGainPct >= 0 ? '+' : ''}${(metrics.totalGainPct as number).toFixed(2)}%
- Portfolio Beta: ${(metrics.beta as number).toFixed(2)}
- S&P 500 Today: ${metrics.spyPct >= 0 ? '+' : ''}${(metrics.spyPct as number).toFixed(2)}%

Write a comprehensive, detailed portfolio analysis using the following structure. Be specific — use the actual holdings, percentages, and numbers. Be professional yet accessible. Do not give buy/sell advice.

**Executive Summary**
2–3 sentences on the overall character, quality, and health of this portfolio.

**Portfolio Composition & Weighting**
Analyze position sizing. Are any positions dangerously large or too small to matter? Comment on the top 3 heaviest weights and their impact on portfolio outcomes.

**Sector Exposure & Diversification**
Which sectors dominate? Is this portfolio well-diversified or sector-concentrated? What macro risk does that create?

**Risk Profile**
With a beta of ${(metrics.beta as number).toFixed(2)}, what does this portfolio do during market selloffs vs. rallies? Discuss the high-beta names specifically and the overall volatility character.

**Individual Position Highlights**
Pick the 4 most noteworthy positions only (best performer, worst performer, highest-risk, and one wildcard). For each: one tight paragraph — what it contributes, what to watch. Skip the rest.

**Growth Potential**
Based on the companies held, what is the growth profile of this portfolio? Is it growth-oriented, value, or mixed? What sectors or themes drive the upside?

**Valuation Considerations**
Many of these companies trade at premium multiples. Discuss the general valuation risk embedded in this portfolio without being specific on price targets.

**Concentration Risk**
Identify the biggest single-name or sector concentration risks. What would a significant decline in the top 2–3 names do to the overall portfolio?

**Key Strengths**
What does this portfolio do exceptionally well? Brand quality, market leadership, cash generation of the underlying businesses?

**Areas to Monitor**
What market conditions, macro factors, or company-specific developments should this investor pay attention to — without telling them what to do about it?

Write with depth and specificity. Keep each section tight — 3 to 5 sentences max unless the content genuinely demands more. This investor wants real insight, not padding.`

  try {
    const stream = await anthropic.messages.stream({
      model:      'claude-opus-4-7',
      max_tokens: 8000,
      messages:   [{ role: 'user', content: prompt }],
    })

    const encoder = new TextEncoder()
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: chunk.delta.text })}\n\n`))
            }
          }
          controller.enqueue(encoder.encode('data: [DONE]\n\n'))
          controller.close()
        } catch (e) { controller.error(e) }
      },
    })

    return new Response(readable, {
      headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' },
    })
  } catch {
    return NextResponse.json({ error: 'Analysis failed' }, { status: 500 })
  }
}

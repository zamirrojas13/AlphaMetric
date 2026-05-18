import Anthropic from '@anthropic-ai/sdk'
import { NextRequest } from 'next/server'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  const { symbol, companyName, sector, industry, description, marketCap, pe, eps } = await req.json()

  if (!symbol) return new Response(JSON.stringify({ error: 'symbol required' }), { status: 400 })

  const context = [
    `Company: ${companyName || symbol}`,
    sector    ? `Sector: ${sector}`      : '',
    industry  ? `Industry: ${industry}`  : '',
    marketCap ? `Market Cap: ${marketCap}` : '',
    pe        ? `P/E Ratio: ${pe}`       : '',
    eps       ? `EPS (TTM): ${eps}`      : '',
    description ? `\nOfficial description:\n${description}` : '',
  ].filter(Boolean).join('\n')

  const prompt = `You are a senior equity analyst writing a structured business intelligence brief for ${companyName || symbol} (${symbol}).

${context}

Today's date: ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}

Write a structured deep dive using EXACTLY these section headers (use ## for each):

## Business Overview
2–3 sentences on what the company does, its core value proposition, and market position. Name key products, services, markets. Do not copy the official description.

## Economic Moat & Competitive Advantages
Identify the specific moat type (network effects, switching costs, cost advantage, intangibles, efficient scale). Quantify it where possible — retention rates, market share, margin vs peers. Rate moat durability (Narrow / Wide) and justify with evidence.

## Pricing Power & Margin Dynamics
Can this company raise prices without losing volume? Evidence: gross margin trend, ASP history, premium vs commodity positioning. Analyze operating leverage — does revenue growth flow through to operating income at an accelerating rate?

## Revenue Segments & Business Mix
Break down how the company makes money by segment. Include approximate revenue % per segment, growth trajectory of each, and any concentration risks. Flag where margins differ significantly by segment.

## Forward Outlook & Growth Catalysts
The 3–4 most important growth drivers over the next 12–24 months. Include product launches, geographic expansion, AI/tech initiatives, or market tailwinds. Reference any known management guidance.

## Key Risk Factors
- List 5–7 specific material risks with one-sentence explanations. Include macro, sector, and company-specific risks. Be direct.

## Recent Earnings Highlights
- Key takeaways from the most recent quarter: revenue growth, margin trends, beats/misses, management priorities. Include specific numbers where known.

Writing rules:
- Institutional tone, confident and direct
- Bold (**) key figures, company names, and critical conclusions
- Substantive sections — 3–6 sentences or bullet points each
- Use bullet points (- ) only in Risk Factors and Earnings Highlights
- No filler phrases. No excessive hedging.`

  const stream = await anthropic.messages.stream({
    model:      'claude-sonnet-4-20250514',
    max_tokens: 2400,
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
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: msg })}\n\n`))
      } finally {
        controller.close()
      }
    },
  })

  return new Response(readable, {
    headers: {
      'Content-Type':  'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection':    'keep-alive',
    },
  })
}
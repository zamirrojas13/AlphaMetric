import Anthropic from '@anthropic-ai/sdk'
import { NextRequest } from 'next/server'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  const { title, summary, source, symbol } = await req.json()
  if (!title) return new Response(JSON.stringify({ error: 'title required' }), { status: 400 })

  const hasText = summary && summary.trim().length > 20
  const articleText = hasText ? `Title: ${title}\n\nSummary excerpt: ${summary}` : `Headline: ${title}`

  const prompt = `You are a financial news analyst. An investor who holds ${symbol ?? 'this stock'} is reading the following article. Your job is to write a concise briefing — no matter what the article is about.

RULES (follow all of them, no exceptions):
- ALWAYS complete the full analysis. Never refuse. Never ask for more information. Never say you cannot analyze it.
- If the article is about a competitor, supplier, customer, or industry trend, frame it in terms of implications for ${symbol ?? 'this stock'}.
- If the article seems loosely related, make the connection explicit in your analysis.
- Work only from the text provided — never reference URLs or say you cannot access links.
- ${!hasText ? 'Only a headline is available — infer what you can and be transparent that the headline is the only source.' : ''}

Source: ${source ?? 'financial news'}
${articleText}

Write in this exact format — no intro, no preamble, start directly with the first header:

**What Happened**
2-3 sentences describing the core news event as written.

**Relevance to ${symbol ?? 'Your Position'}**
2-3 sentences connecting this news to the investor's holdings — competitive dynamics, market share, macro trends, or sector implications.

**Market Impact**
1-2 sentences on likely short-term sentiment and price direction.

**Key Takeaway**
One direct sentence: bullish, bearish, or neutral for ${symbol ?? 'this stock'} — and the specific reason.`

  const stream = await anthropic.messages.stream({
    model:      'claude-haiku-4-5-20251001',
    max_tokens: 400,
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
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' },
  })
}
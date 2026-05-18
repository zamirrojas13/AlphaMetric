import Anthropic from '@anthropic-ai/sdk'
import { NextRequest } from 'next/server'
import type { AIChatMessage } from '@/types'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  const { symbol, stockContext, messages }: {
    symbol: string
    stockContext?: string
    messages: AIChatMessage[]
  } = await req.json()

  const systemPrompt = `You are AlphaMetric AI, an expert equity analyst assistant embedded in a financial research platform.
The user is currently viewing analysis for ${symbol}.
${stockContext ? `\nCurrent financial context:\n${stockContext}` : ''}

Answer questions concisely and with authority. Use specific numbers when you have them.
Keep responses to 2-4 paragraphs max — the user is reading in a side panel.
Bold (**) key figures. Be direct — no fluff or excessive caveating.`

  const stream = await anthropic.messages.stream({
    model:      'claude-sonnet-4-20250514',
    max_tokens: 500,
    system:     systemPrompt,
    messages:   messages.map(m => ({ role: m.role, content: m.content })),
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
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' },
  })
}
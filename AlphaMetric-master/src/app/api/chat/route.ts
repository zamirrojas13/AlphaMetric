import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'edge'

const client = new Anthropic()

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const { messages, symbol, reportContext } = await request.json() as {
    messages:      { role: 'user' | 'assistant'; content: string }[]
    symbol:        string
    reportContext: string  // The current report text, for context
  }

  const systemPrompt = `You are AlphaMetric AI, an expert investment analyst assistant embedded in the AlphaMetric platform. You are discussing ${symbol} with an investor who is reviewing an AI-generated analysis report.

Your role:
- Answer questions about the stock, its financials, valuation, and competitive position
- Reference specific numbers and data when possible
- Be direct and give clear opinions — don't hedge everything
- Keep responses concise (2–4 paragraphs max) unless asked for detail
- If asked about the report content, reference it directly

Current report context (first 1000 chars):
${reportContext?.slice(0, 1000) ?? 'No report loaded yet.'}`

  const stream = await client.messages.create({
    model:      'claude-sonnet-4-20250514',
    max_tokens: 600,
    stream:     true,
    system:     systemPrompt,
    messages:   messages.slice(-10), // Keep last 10 messages for context
  })

  const readable = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder()
      for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          const chunk = `data: ${JSON.stringify({ text: event.delta.text })}\n\n`
          controller.enqueue(encoder.encode(chunk))
        }
        if (event.type === 'message_stop') {
          controller.enqueue(encoder.encode('data: [DONE]\n\n'))
          controller.close()
        }
      }
    },
  })

  return new Response(readable, {
    headers: {
      'Content-Type':  'text/event-stream',
      'Cache-Control': 'no-cache',
    },
  })
}
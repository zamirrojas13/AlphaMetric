import Anthropic from '@anthropic-ai/sdk'
import { NextRequest } from 'next/server'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

export async function POST(req: NextRequest) {
  const { symbol, reportType, stockContext, depth } = await req.json()

  if (!symbol || !reportType) {
    return new Response(JSON.stringify({ error: 'symbol and reportType required' }), { status: 400 })
  }

  const typeInstructions: Record<string, string> = {
    full: `Write a comprehensive full investment analysis with these sections marked with ## headers:
Executive Summary, Financial Snapshot, Bull Case, Bear Case, Key Risks, Valuation Assessment, Catalyst Timeline, and Investment Verdict.
Be specific with numbers and dates. Include a price target range.`,
    bull: `Write a focused bull case investment thesis. Sections: The Core Thesis, Why Consensus Is Wrong, Key Catalysts, Bull Case Price Target.
Be specific about the upside case and what needs to happen for it to play out.`,
    bear: `Write a thorough bear case analysis. Sections: Structural Challenges, Valuation Risk, Key Downside Catalysts, Bear Case Price Target.
Be honest about what could go materially wrong.`,
    quick: `Write a concise quick take (400-500 words). Cover: Key Takeaways, What Changed, Market Implication, One-Line Verdict.
Be punchy and direct — this is for a busy investor skimming before market open.`,
    compare: `Write a comparative analysis vs the stock's closest 2-3 peers.
Cover: Valuation Comparison, Growth Quality, Financial Health, and Which Offers Best Risk/Reward Today.`,
  }

  const depthInstructions: Record<string, string> = {
    brief:    'Keep it concise — 400-600 words total.',
    standard: 'Target 800-1200 words.',
    deep:     'Go deep — 1800-2500 words with thorough analysis of each section.',
  }

  const prompt = `You are a senior equity analyst at a top investment bank writing for institutional clients.

${stockContext ? `Real-time financial data:\n${stockContext}\n` : `Analyse ${symbol} using your knowledge.`}

Current date: ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}

${typeInstructions[reportType] || typeInstructions.full}
${depthInstructions[depth] || depthInstructions.standard}

Writing style:
- Confident, direct, institutional tone
- Bold (**) important figures and key conclusions
- Use ## for section headers
- Write flowing analytical prose for main body
- Use bullet points (- ) only for discrete lists like risk factors or catalysts
- End with a clear BUY / HOLD / SELL verdict and a specific 12-month price target
- Never hedge excessively — be direct about your view`

  const stream = await anthropic.messages.stream({
    model:      'claude-sonnet-4-20250514',
    max_tokens: depth === 'deep' ? 2500 : depth === 'brief' ? 700 : 1400,
    messages:   [{ role: 'user', content: prompt }],
  })

  // Return as SSE stream
  const encoder = new TextEncoder()
  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of stream) {
          if (
            chunk.type === 'content_block_delta' &&
            chunk.delta.type === 'text_delta'
          ) {
            const data = JSON.stringify({ text: chunk.delta.text })
            controller.enqueue(encoder.encode(`data: ${data}\n\n`))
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
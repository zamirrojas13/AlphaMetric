import { unstable_cache } from 'next/cache'
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export const getAICompanyDescription = unstable_cache(
  async (symbol: string, companyName: string, sector: string, industry: string): Promise<string | null> => {
    try {
      const message = await client.messages.create({
        model:      'claude-haiku-4-5-20251001',
        max_tokens: 500,
        messages: [{
          role: 'user',
          content:
            `Write a detailed 3-4 paragraph business overview for ${companyName} (ticker: ${symbol}), ` +
            `a ${sector} company in the ${industry} industry. ` +
            `Cover: what the company actually does, its core products or services and how it makes money, ` +
            `its competitive position and market share, key business segments, ` +
            `and any major strategic initiatives or growth drivers. ` +
            `Be specific, use real product names, and write for a professional investment research platform. ` +
            `Do not use generic filler phrases. Do not add a title or heading.`,
        }],
      })
      const text = message.content[0]?.type === 'text' ? message.content[0].text.trim() : null
      return text || null
    } catch {
      return null
    }
  },
  ['company-description-v1'],
  { revalidate: 604800 } // cache 7 days
)
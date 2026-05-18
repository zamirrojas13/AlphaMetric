import { unstable_cache } from 'next/cache'
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export interface BullBearCase {
  bull: { thesis: string; points: string[] }
  bear: { thesis: string; points: string[] }
}

export interface StrengthsRisks {
  strengths: string[]
  risks:     string[]
}

// All dynamic context is passed as arguments so the cache key changes when data changes.
// date (YYYY-MM-DD) ensures a daily refresh at minimum.
export const getAIBullBear = unstable_cache(
  async (
    symbol:       string,
    companyName:  string,
    sector:       string,
    date:         string,   // YYYY-MM-DD — rotates cache daily
    metrics:      string,   // e.g. "$58.7B TTM revenue, $2.1T market cap, P/E 22x"
    newsContext:  string,   // recent headlines joined by \n
  ): Promise<BullBearCase | null> => {
    try {
      const message = await client.messages.create({
        model:      'claude-haiku-4-5-20251001',
        max_tokens: 1200,
        messages: [{
          role: 'user',
          content:
            `You are a professional equity research analyst writing as of ${date}.\n\n` +
            `Company: ${companyName} (${symbol}), ${sector}\n` +
            `Current metrics: ${metrics || 'not available'}\n` +
            `Recent news headlines:\n${newsContext || 'none available'}\n\n` +
            `Using the metrics and headlines above as ground truth, write an up-to-date bull case and bear case.\n` +
            `Reference the ACTUAL numbers provided. Do NOT use outdated figures from training data if current metrics are given.\n` +
            `Incorporate the recent news into the thesis where relevant.\n\n` +
            `Return ONLY a valid JSON object (no markdown, no explanation):\n` +
            `{\n` +
            `  "bull": {\n` +
            `    "thesis": "2-3 sentence bull thesis grounded in current data and recent developments",\n` +
            `    "points": ["specific strength 1", "specific strength 2", "specific strength 3", "specific strength 4", "specific strength 5"]\n` +
            `  },\n` +
            `  "bear": {\n` +
            `    "thesis": "2-3 sentence bear thesis grounded in current risks and recent developments",\n` +
            `    "points": ["specific risk 1", "specific risk 2", "specific risk 3", "specific risk 4"]\n` +
            `  }\n` +
            `}\n\n` +
            `Each point must be 1-2 sentences with a specific, current, actionable insight. No generic statements.`,
        }],
      })

      const raw = message.content[0]?.type === 'text' ? message.content[0].text.trim() : null
      if (!raw) return null
      const jsonMatch = raw.match(/\{[\s\S]*\}/)
      if (!jsonMatch) return null
      const parsed = JSON.parse(jsonMatch[0]) as BullBearCase
      if (!parsed?.bull?.thesis || !parsed?.bear?.thesis) return null
      return parsed
    } catch {
      return null
    }
  },
  ['bull-bear-v3'],
  { revalidate: 86400 } // 24 hours
)

// All dynamic context is passed as arguments so the cache key changes when data changes.
export const getAIStrengthsRisks = unstable_cache(
  async (
    symbol:      string,
    companyName: string,
    sector:      string,
    date:        string,   // YYYY-MM-DD — rotates cache daily
    metrics:     string,   // e.g. "$58.7B TTM revenue, $3.57T market cap"
    newsContext: string,   // recent headlines joined by \n
  ): Promise<StrengthsRisks | null> => {
    try {
      const message = await client.messages.create({
        model:      'claude-haiku-4-5-20251001',
        max_tokens: 1200,
        messages: [{
          role: 'user',
          content:
            `You are a professional equity research analyst writing as of ${date}.\n\n` +
            `Company: ${companyName} (${symbol}), ${sector}\n` +
            `Current metrics: ${metrics || 'not available'}\n` +
            `Recent news headlines:\n${newsContext || 'none available'}\n\n` +
            `Using the metrics and headlines above as ground truth, write current key strengths and key risk factors.\n` +
            `Reference ACTUAL numbers provided. Do NOT use outdated figures from training data if current metrics are given.\n` +
            `Incorporate recent news where relevant.\n\n` +
            `Return ONLY a valid JSON object (no markdown, no explanation):\n` +
            `{\n` +
            `  "strengths": ["Title — explanation with specific current data", "Title — explanation", "Title — explanation", "Title — explanation", "Title — explanation", "Title — explanation"],\n` +
            `  "risks": ["Title — explanation with specific current data", "Title — explanation", "Title — explanation", "Title — explanation", "Title — explanation", "Title — explanation"]\n` +
            `}\n\n` +
            `Each item must be formatted as "Short Title — 1-2 sentence explanation with specific, current detail." Use " — " (space dash space) as the separator. No generic statements.`,
        }],
      })

      const raw = message.content[0]?.type === 'text' ? message.content[0].text.trim() : null
      if (!raw) return null
      const jsonMatch = raw.match(/\{[\s\S]*\}/)
      if (!jsonMatch) return null
      const parsed = JSON.parse(jsonMatch[0]) as StrengthsRisks
      if (!Array.isArray(parsed?.strengths) || !Array.isArray(parsed?.risks)) return null
      return parsed
    } catch {
      return null
    }
  },
  ['strengths-risks-v1'],
  { revalidate: 86400 } // 24 hours
)
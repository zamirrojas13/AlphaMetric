import { useState, useCallback } from 'react'

interface UseAIStreamOptions {
  onChunk?: (text: string) => void
  onDone?:  (fullText: string) => void
  onError?: (err: string) => void
}

export function useAIStream(url: string, options: UseAIStreamOptions = {}) {
  const [isStreaming, setIsStreaming] = useState(false)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const stream = useCallback(async (body: Record<string, unknown>) => {
    setIsStreaming(true)
    setError(null)
    setText('')
    let full = ''

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) throw new Error(`HTTP ${res.status}`)

      const reader  = res.body!.getReader()
      const decoder = new TextDecoder()
      let buf = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += decoder.decode(value, { stream: true })
        const lines = buf.split('\n'); buf = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6).trim()
          if (data === '[DONE]') continue
          try {
            const parsed = JSON.parse(data)
            if (parsed.text) {
              full += parsed.text
              setText(full)
              options.onChunk?.(parsed.text)
            }
          } catch {}
        }
      }

      options.onDone?.(full)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Stream failed'
      setError(msg)
      options.onError?.(msg)
    } finally {
      setIsStreaming(false)
    }
  }, [url, options])

  return { stream, isStreaming, text, error, reset: () => { setText(''); setError(null) } }
}
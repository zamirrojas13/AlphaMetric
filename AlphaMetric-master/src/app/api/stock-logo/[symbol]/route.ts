import { NextRequest, NextResponse } from 'next/server'

const FMP_KEY = process.env.FMP_API_KEY || process.env.NEXT_PUBLIC_FMP_API_KEY || ''

async function proxyImage(url: string): Promise<NextResponse | null> {
  try {
    const res = await fetch(url, { next: { revalidate: 86400 } })
    if (!res.ok) return null
    const buf = await res.arrayBuffer()
    if (buf.byteLength < 500) return null // empty/broken image
    return new NextResponse(buf, {
      headers: {
        'Content-Type': res.headers.get('Content-Type') || 'image/png',
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      },
    })
  } catch {
    return null
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ symbol: string }> }
) {
  const { symbol } = await params
  const sym = symbol.toUpperCase().replace(/[^A-Z0-9.]/g, '')
  if (!sym) return new NextResponse(null, { status: 400 })

  // 1. FMP profile → image field (highest quality, transparent background)
  try {
    const profileRes = await fetch(
      `https://financialmodelingprep.com/stable/profile?symbol=${sym}&apikey=${FMP_KEY}`,
      { next: { revalidate: 86400 } }
    )
    if (profileRes.ok) {
      const data = await profileRes.json()
      const profile = Array.isArray(data) ? data[0] : data
      if (profile?.image && typeof profile.image === 'string' && profile.image.startsWith('http')) {
        const img = await proxyImage(profile.image)
        if (img) return img
      }
    }
  } catch { /* fall through */ }

  // 2. FMP direct image endpoint
  const fmpImg = await proxyImage(`https://financialmodelingprep.com/image-stock/${sym}.png?apikey=${FMP_KEY}`)
  if (fmpImg) return fmpImg

  return new NextResponse(null, { status: 404 })
}

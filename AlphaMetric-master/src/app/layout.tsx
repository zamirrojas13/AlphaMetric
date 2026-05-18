import type { Metadata } from 'next'
import './globals.css'
import { Toaster } from 'react-hot-toast'

export const metadata: Metadata = {
  title:       { default: 'AlphaMetric', template: '%s — AlphaMetric' },
  description: 'Institutional-grade stock analysis powered by AI. Valuations, DCF models, AI reports, and real-time market data.',
  keywords:    ['stock analysis', 'DCF calculator', 'AI investment research', 'valuation', 'portfolio'],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&family=DM+Mono:wght@300;400;500&family=DM+Serif+Display:ital@0;1&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            var t = localStorage.getItem('alphametrics-theme');
            if (t) document.documentElement.setAttribute('data-theme', t);
          } catch(e) {}
        `}} />
      </head>
      <body suppressHydrationWarning>
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: '#1A2130',
              color: '#F0F2F7',
              border: '1px solid rgba(255,255,255,0.08)',
              fontFamily: "'Poppins', sans-serif",
              fontSize: '13px',
            },
          }}
        />
      </body>
    </html>
  )
}
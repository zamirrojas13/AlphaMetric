import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{ts,tsx,js,jsx}'],
  theme: {
    extend: {
      colors: {
        gold:    { DEFAULT: '#C9A84C', light: '#E8C97A', dim: 'rgba(201,168,76,0.12)' },
        surface: { DEFAULT: '#141A24', 2: '#1A2130',     3: '#1F2838' },
        bg:      { DEFAULT: '#080A0E', 2: '#0C0F15',     3: '#111620' },
        ai:      { DEFAULT: '#7B5EEA', dim: 'rgba(123,94,234,0.12)' },
      },
      fontFamily: {
        serif:   ['DM Serif Display', 'Georgia', 'serif'],
        sans:    ['Poppins', 'system-ui', 'sans-serif'],
        mono:    ['DM Mono', 'monospace'],
      },
      borderColor: { DEFAULT: 'rgba(255,255,255,0.06)' },
      animation: {
        'fade-up':   'fadeUp 0.5s ease both',
        'pulse-glow':'pulseGlow 2s ease-in-out infinite',
        'float':     'float 4s ease-in-out infinite',
        'spin-slow': 'spin 3s linear infinite',
        shimmer:     'shimmer 2s linear infinite',
      },
      keyframes: {
        fadeUp:    { from:{ opacity:'0', transform:'translateY(12px)' }, to:{ opacity:'1', transform:'translateY(0)' } },
        pulseGlow: { '0%,100%':{ boxShadow:'0 0 0 0 rgba(201,168,76,0.3)' }, '50%':{ boxShadow:'0 0 0 10px transparent' } },
        float:     { '0%,100%':{ transform:'translateY(0)' }, '50%':{ transform:'translateY(-10px)' } },
        shimmer:   { '0%':{ backgroundPosition:'200% 0' }, '100%':{ backgroundPosition:'-200% 0' } },
      },
    },
  },
  plugins: [],
}

export default config
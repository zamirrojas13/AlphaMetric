'use client'
import { useEffect, useRef, useState } from 'react'

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)
}

interface CountUpProps {
  value: number
  duration?: number
  prefix?: string
  suffix?: string
  decimals?: number
  className?: string
  style?: React.CSSProperties
}

export default function CountUp({
  value,
  duration = 1200,
  prefix = '',
  suffix = '',
  decimals = 0,
  className,
  style,
}: CountUpProps) {
  const [display, setDisplay] = useState(0)
  const fromRef   = useRef(0)
  const rafRef    = useRef(0)
  const startRef  = useRef<number | null>(null)
  const mounted   = useRef(false)

  useEffect(() => {
    // Skip animation on first mount if value is 0
    if (!mounted.current) { mounted.current = true }

    const from = fromRef.current
    const to   = value
    startRef.current = null

    const tick = (ts: number) => {
      if (startRef.current === null) startRef.current = ts
      const elapsed  = ts - startRef.current
      const progress = Math.min(elapsed / duration, 1)
      const eased    = easeOutExpo(progress)
      setDisplay(from + (to - from) * eased)
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        fromRef.current = to
      }
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [value, duration])

  const formatted =
    decimals > 0
      ? Math.abs(display).toFixed(decimals)
      : Math.round(Math.abs(display)).toLocaleString('en-US')

  const sign = value < 0 ? '−' : ''

  return (
    <span className={`num-countup${className ? ` ${className}` : ''}`} style={style}>
      {sign}{prefix}{formatted}{suffix}
    </span>
  )
}

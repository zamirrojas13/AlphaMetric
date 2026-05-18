'use client'
import { useEffect, useState } from 'react'

export function useTooltipStyle() {
  const [dark, setDark] = useState(true)

  useEffect(() => {
    const update = () => {
      setDark(document.documentElement.getAttribute('data-theme') !== 'light')
    }
    update()
    // Watch for theme changes
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  return dark
    ? {
        background: '#1E2740',
        border: '1px solid rgba(201,168,76,0.5)',
        borderRadius: 10,
        fontSize: 13,
        color: '#E8EAF0',
        boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
        padding: '8px 14px',
      }
    : {
        background: '#FFFFFF',
        border: '1px solid rgba(201,168,76,0.4)',
        borderRadius: 10,
        fontSize: 13,
        color: '#16191F',
        boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
        padding: '8px 14px',
      }
}
import AppShell from '@/components/layout/AppShell'
import AIReportsClient from './AIReportsClient'
import type { Metadata } from 'next'
import { Suspense } from 'react'

export const metadata: Metadata = { title: 'AI Reports' }

export default function AIReportsPage() {
  return (
    <AppShell>
      <Suspense>
        <AIReportsClient />
      </Suspense>
    </AppShell>
  )
}
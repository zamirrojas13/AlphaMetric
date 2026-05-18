import { Metadata } from 'next'
import AppShell from '@/components/layout/AppShell'
import AIReportsClient from '@/components/reports/AIReportsClient'

export const metadata: Metadata = { title: 'AI Reports' }

export default function ReportsPage() {
  return (
    <AppShell noPadding>
      <AIReportsClient />
    </AppShell>
  )
}
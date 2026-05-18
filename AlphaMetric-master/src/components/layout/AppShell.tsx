import Sidebar from './Sidebar'
import Topbar from './Topbar'

interface AppShellProps {
  children: React.ReactNode
  symbol?: string
  price?: number
  change?: number
  topbarExtra?: React.ReactNode
  noPadding?: boolean
}

export default function AppShell({
  children,
  symbol,
  price,
  change,
  topbarExtra,
  noPadding,
}: AppShellProps) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex-1 flex flex-col" style={{ marginLeft: '240px', minWidth: 0 }}>
        <Topbar symbol={symbol} price={price} change={change} extra={topbarExtra} />
        <main className={noPadding ? 'flex-1 flex flex-col overflow-hidden' : 'flex-1 p-8'} style={{ minWidth: 0 }}>
          {children}
        </main>
      </div>
    </div>
  )
}
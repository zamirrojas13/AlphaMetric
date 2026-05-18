import Link from 'next/link'

interface ProGateProps {
  feature: string
  description: string
}

export default function ProGate({ feature, description }: ProGateProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-6">
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6"
        style={{ background: 'rgba(217,178,106,0.1)', border: '1px solid rgba(217,178,106,0.25)' }}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2"/>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        </svg>
      </div>
      <div className="text-[10px] uppercase tracking-widest mb-3 font-bold" style={{ color: 'var(--gold)' }}>Pro Feature</div>
      <h2 className="font-serif text-3xl mb-3">{feature}</h2>
      <p className="text-[14px] mb-2 max-w-sm leading-relaxed" style={{ color: 'var(--text-faint)' }}>{description}</p>
      <p className="text-[13px] mb-8" style={{ color: 'var(--gold)' }}>
        Included in your 14-day free trial — no credit card required.
      </p>
      <div className="flex items-center gap-3">
        <Link href="/auth/signup"
          className="px-8 py-3 rounded-xl text-[14px] font-bold no-underline"
          style={{ background: 'var(--gold)', color: '#000' }}>
          Start Free Trial →
        </Link>
        <Link href="/auth/login"
          className="px-6 py-3 rounded-xl text-[14px] font-semibold no-underline"
          style={{ background: 'var(--surface2)', border: '1px solid var(--border-dim)', color: 'var(--text)' }}>
          Sign In
        </Link>
      </div>
    </div>
  )
}

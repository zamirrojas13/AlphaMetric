'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'

export default function SignupPage() {
  const router = useRouter()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm]   = useState('')
  const [loading, setLoading]   = useState(false)
  const [showPw, setShowPw]     = useState(false)
  const [done, setDone]         = useState(false)

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirm) { toast.error('Passwords do not match'); return }
    if (password.length < 8)  { toast.error('Password must be at least 8 characters'); return }
    setLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${location.origin}/auth/callback`,
        data: {
          trial_ends_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
        },
      },
    })
    setLoading(false)
    if (error) { toast.error(error.message); return }
    setDone(true)
  }

  async function handleGoogle() {
    const supabase = createClient()
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options:  { redirectTo: `${location.origin}/auth/callback` },
    })
  }

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <div className="text-center max-w-sm px-6">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6"
            style={{ background: 'rgba(212,175,55,0.12)', border: '1px solid var(--gold)' }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
          </div>
          <h2 className="font-serif text-2xl mb-2">Check your email</h2>
          <p className="text-sm leading-relaxed mb-6" style={{ color: 'var(--text-dim)' }}>
            We sent a confirmation link to <strong>{email}</strong>. Click it to activate your account.
          </p>
          <Link href="/auth/login" className="btn-gold px-6 py-2.5 rounded-xl text-sm no-underline inline-block">
            Back to sign in
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--bg)' }}>
      {/* Left — form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 mb-10 no-underline">
            <div
              style={{
                width: 32, height: 32,
                background: 'var(--gold)',
                clipPath: 'polygon(50% 0%,100% 25%,100% 75%,50% 100%,0% 75%,0% 25%)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 11, fontWeight: 700, color: '#000', fontFamily: 'var(--font-mono)',
              }}
            >AM</div>
            <span className="font-serif text-2xl">Alpha<span style={{ color: 'var(--gold)' }}>Metric</span></span>
          </Link>

          <h1 className="font-serif text-3xl mb-1">Create your account</h1>
          <p className="text-sm mb-8" style={{ color: 'var(--text-dim)' }}>Free forever. No credit card required.</p>

          {/* Google */}
          <button
            onClick={handleGoogle}
            className="w-full flex items-center justify-center gap-3 py-2.5 rounded-xl mb-6 text-sm font-semibold transition-all hover:bg-white/[0.06]"
            style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)', color: 'var(--text)' }}
          >
            <svg width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
            Continue with Google
          </button>

          <div className="flex items-center gap-3 mb-6">
            <div className="flex-1 h-px" style={{ background: 'var(--border-dim)' }} />
            <span className="text-xs" style={{ color: 'var(--text-faint)' }}>or</span>
            <div className="flex-1 h-px" style={{ background: 'var(--border-dim)' }} />
          </div>

          <style>{`
            .auth-input {
              width: 100%;
              padding: 11px 14px;
              border-radius: 10px;
              font-size: 14px;
              outline: none;
              background: #0f1520;
              border: 1px solid rgba(255,255,255,0.1);
              color: #fff;
              transition: border-color 0.15s;
              font-family: inherit;
            }
            .auth-input::placeholder { color: rgba(255,255,255,0.2); }
            .auth-input:focus { border-color: rgba(212,175,55,0.5); }
            .auth-input:-webkit-autofill,
            .auth-input:-webkit-autofill:hover,
            .auth-input:-webkit-autofill:focus {
              -webkit-box-shadow: 0 0 0px 1000px #0f1520 inset;
              -webkit-text-fill-color: #fff;
              border-color: rgba(212,175,55,0.5);
            }
          `}</style>
          <form onSubmit={handleSignup} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-dim)' }}>Email</label>
              <input
                className="auth-input"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-dim)' }}>Password</label>
              <div className="relative">
                <input
                  className="auth-input"
                  style={{ paddingRight: 40 }}
                  type={showPw ? 'text' : 'password'}
                  placeholder="Min. 8 characters"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: 'rgba(255,255,255,0.3)' }}
                >
                  {showPw
                    ? <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5Z"/><circle cx="8" cy="8" r="2"/><line x1="2" y1="2" x2="14" y2="14"/></svg>
                    : <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5Z"/><circle cx="8" cy="8" r="2"/></svg>
                  }
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-dim)' }}>Confirm password</label>
              <input
                className="auth-input"
                type={showPw ? 'text' : 'password'}
                placeholder="••••••••"
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                required
              />
            </div>

            {/* Password strength hint */}
            {password.length > 0 && (
              <div className="flex gap-1.5 items-center">
                {[
                  password.length >= 8,
                  /[A-Z]/.test(password),
                  /[0-9]/.test(password),
                ].map((ok, i) => (
                  <div
                    key={i}
                    className="flex-1 h-1 rounded-full transition-all"
                    style={{ background: ok ? 'var(--gold)' : 'var(--border-dim)' }}
                  />
                ))}
                <span className="text-[10px] ml-1" style={{ color: 'var(--text-faint)' }}>
                  {password.length < 8 ? 'Too short' : /[A-Z]/.test(password) && /[0-9]/.test(password) ? 'Strong' : 'Good'}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-gold w-full py-3 rounded-xl text-sm disabled:opacity-50"
            >
              {loading ? 'Creating account…' : 'Create Account →'}
            </button>
          </form>

          <p className="text-center text-xs mt-6 leading-relaxed" style={{ color: 'var(--text-faint)' }}>
            By signing up you agree to our{' '}
            <Link href="/terms" style={{ color: 'var(--gold)' }} className="no-underline hover:underline">Terms</Link>
            {' '}and{' '}
            <Link href="/privacy" style={{ color: 'var(--gold)' }} className="no-underline hover:underline">Privacy Policy</Link>.
          </p>

          <p className="text-center text-sm mt-4" style={{ color: 'var(--text-dim)' }}>
            Already have an account?{' '}
            <Link href="/auth/login" style={{ color: 'var(--gold)' }} className="no-underline font-semibold hover:underline">
              Sign in →
            </Link>
          </p>
        </div>
      </div>

      {/* Right — feature panel */}
      <div
        className="hidden lg:flex flex-col justify-center p-16 w-[480px] shrink-0 relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #0d1422 0%, #0a0f1c 100%)', borderLeft: '1px solid rgba(255,255,255,0.06)' }}
      >
        {/* Background glow */}
        <div style={{ position:'absolute', top:'-20%', right:'-20%', width:400, height:400, borderRadius:'50%', background:'radial-gradient(circle, rgba(212,175,55,0.06) 0%, transparent 70%)', pointerEvents:'none' }} />

        <div className="mb-10 relative">
          <div style={{ display:'inline-flex', alignItems:'center', gap:6, padding:'4px 12px', borderRadius:99, background:'rgba(212,175,55,0.1)', border:'1px solid rgba(212,175,55,0.2)', fontSize:10, fontWeight:700, color:'#D4AF37', textTransform:'uppercase', letterSpacing:1.5, marginBottom:20 }}>
            Free · No credit card required
          </div>
          <h2 className="font-serif leading-tight mb-4" style={{ fontSize:32, color:'#fff' }}>
            Everything you need<br />to invest smarter
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.4)' }}>
            Institutional-grade tools built for individual investors. Your portfolio, your data, your edge.
          </p>
        </div>

        <div className="space-y-4 relative">
          {[
            { icon:'◈', label:'Portfolio Tracker',      desc:'Real-time P&L, performance vs SPY, QQQ & DIA' },
            { icon:'▦', label:'DCF Valuation Models',   desc:'10-year projections with bear/base/bull scenarios' },
            { icon:'◬', label:'AI Wealth Planner',      desc:'FIRE calculator, net worth tracking, 30-yr projection' },
            { icon:'✦', label:'AI Financial Coach',     desc:'Personalized advice that learns from your history' },
            { icon:'▣', label:'Stock Screener',         desc:'Filter thousands of stocks by what actually matters' },
          ].map(f => (
            <div key={f.label} className="flex items-start gap-4" style={{ padding:'14px 16px', borderRadius:14, background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ width:36, height:36, borderRadius:10, background:'rgba(212,175,55,0.1)', border:'1px solid rgba(212,175,55,0.15)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:16, color:'#D4AF37', flexShrink:0 }}>
                {f.icon}
              </div>
              <div>
                <div className="text-sm font-semibold mb-0.5">{f.label}</div>
                <div className="text-xs" style={{ color: 'rgba(255,255,255,0.35)', lineHeight:1.5 }}>{f.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
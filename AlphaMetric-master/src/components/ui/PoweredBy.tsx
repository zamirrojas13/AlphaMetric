export default function PoweredBy() {
  return (
    <div className="flex items-center gap-1.5 pointer-events-none select-none">
      <span className="text-[10px] tracking-wide" style={{ color: 'var(--text-faint)' }}>Powered by</span>
      {/* A mark — compact version */}
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 54 54" fill="none" width="14" height="14">
        <path d="M2 52 L24 6 L27 6 L50 52 L43 52 L39.8 44 L14.2 44 L11 52 Z M17.5 37 L36.5 37 L27 17 Z" fill="#FBFAF6"/>
        <rect x="20" y="34" width="3.2" height="5.5" fill="#D9B26A"/>
        <rect x="24.4" y="30" width="3.2" height="9.5" fill="#D9B26A"/>
        <rect x="28.8" y="25" width="3.2" height="14.5" fill="#D9B26A"/>
        <path d="M18 29 L27 24 L36 20 L46 14" stroke="#D9B26A" strokeWidth="2.2" strokeLinecap="round" fill="none"/>
        <path d="M42 12.5 L47 14 L45.5 19" stroke="#D9B26A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      </svg>
      <span style={{ fontFamily: 'Inter Tight, Inter, sans-serif', fontSize: 11, fontWeight: 700, color: '#FBFAF6', letterSpacing: '-0.2px' }}>
        Alpha<span style={{ color: '#D9B26A', fontWeight: 400 }}>Metric</span>
      </span>
    </div>
  )
}
'use client'
import { useState } from 'react'

interface StockLogoProps {
  symbol: string
  size?: number
  rounded?: string
  className?: string
}

// Brand background colors — logo is displayed on this background in both light and dark mode.
// NEVER use white (#FFFFFF) unless the logo is guaranteed to be colorful/dark (like Google).
// For unknown companies, DEFAULT_BG (dark slate) is used — it makes all logos visible.
const BRAND_BG: Record<string, string> = {
  // ── Big Tech ──────────────────────────────────────────────────────────────
  AAPL:  '#000000',
  MSFT:  '#00A4EF',
  GOOGL: '#FFFFFF',
  GOOG:  '#FFFFFF',
  AMZN:  '#131921',
  META:  '#0082FB',
  NVDA:  '#000000',  // NVIDIA logo is green — must be on black to be visible
  TSLA:  '#CC0000',
  NFLX:  '#E50914',
  AMD:   '#ED1C24',
  INTC:  '#0071C5',
  QCOM:  '#3253DC',
  AVGO:  '#CC0000',
  TXN:   '#C41230',
  AMAT:  '#00A8E0',
  MU:    '#00529B',
  LRCX:  '#0047BB',
  KLAC:  '#003087',
  INTU:  '#236CFF',
  ADBE:  '#FF0000',
  CRM:   '#00A1E0',
  NOW:   '#293E40',
  PANW:  '#FA582D',
  CRWD:  '#FC0000',
  SNOW:  '#29B5E8',
  ORCL:  '#F80000',
  IBM:   '#1F70C1',
  CSCO:  '#049FD9',
  HPQ:   '#0096D6',
  DELL:  '#007DB8',
  ACN:   '#A100FF',
  SAP:   '#0FAAFF',
  ASML:  '#0068B5',

  // ── Finance / Banks ───────────────────────────────────────────────────────
  JPM:   '#003087',
  BAC:   '#E31837',
  WFC:   '#D71E28',
  C:     '#FFFFFF',  // Citi logo is dark blue+red — must be on white to be visible
  GS:    '#1A3A5C',
  MS:    '#003087',
  AXP:   '#FFFFFF',  // AXP logo is blue — must be on white to be visible
  V:     '#1A1F71',
  MA:    '#FF5F00',
  BLK:   '#000000',
  SCHW:  '#00A0DF',
  USB:   '#0C2340',
  PNC:   '#E05C00',
  COF:   '#004977',
  BX:    '#000000',
  KKR:   '#003087',
  APO:   '#003087',
  PYPL:  '#003087',
  SQ:    '#000000',
  COIN:  '#0052FF',

  // ── Healthcare / Pharma ───────────────────────────────────────────────────
  JNJ:   '#D51900',
  UNH:   '#196ECF',
  PFE:   '#0093D0',
  ABBV:  '#071D49',
  MRK:   '#009CDE',
  LLY:   '#D52B1E',
  TMO:   '#005EB8',
  ABT:   '#007DC3',
  DHR:   '#003DA5',
  BMY:   '#003B87',
  AMGN:  '#003087',
  GILD:  '#CC0000',
  REGN:  '#F26524',
  VRTX:  '#E87722',
  ISRG:  '#009CDE',
  BSX:   '#CC0000',
  MDT:   '#CC0000',
  SYK:   '#003DA5',
  ZBH:   '#003087',
  BIIB:  '#CC2131',
  MRNA:  '#003087',
  BNTX:  '#0E4D92',

  // ── Consumer ──────────────────────────────────────────────────────────────
  KO:    '#F40009',
  PEP:   '#004B93',
  MCD:   '#FFC72C',
  SBUX:  '#00704A',
  NKE:   '#000000',
  DIS:   '#0D3B8E',
  WMT:   '#0071CE',
  TGT:   '#CC0000',
  COST:  '#005DAA',
  HD:    '#F96302',
  LOW:   '#004990',
  PG:    '#003DA5',
  CL:    '#CC0000',
  MDLZ:  '#6B3A9E',
  YUM:   '#EE3224',
  CMG:   '#441500',
  LULU:  '#000000',
  ROST:  '#003087',
  TJX:   '#CC0000',
  ULTA:  '#000000',
  ABNB:  '#FF5A5F',
  MAR:   '#C41E3A',
  HLT:   '#003087',
  H:     '#B9975B',

  // ── Energy / Utilities ────────────────────────────────────────────────────
  XOM:   '#D01F35',
  CVX:   '#009DDC',
  COP:   '#003087',
  SLB:   '#009CDE',
  EOG:   '#003087',
  PXD:   '#003087',
  OXY:   '#CC0000',
  VLO:   '#003087',
  PSX:   '#003087',
  MPC:   '#003087',
  KMI:   '#003087',
  WMB:   '#003087',
  LNG:   '#003087',
  // Power / Utilities
  CEG:   '#003087',   // Constellation Energy — dark navy
  VST:   '#00857A',   // Vistra Corp — teal
  NEE:   '#005DAA',   // NextEra Energy — blue
  DUK:   '#E31837',   // Duke Energy — red
  SO:    '#0055A4',   // Southern Company — blue
  D:     '#003087',   // Dominion Energy — navy
  PCG:   '#003087',   // PG&E — navy
  EIX:   '#003087',   // Edison International — navy
  PEG:   '#003087',   // PSEG — navy
  ETR:   '#003087',   // Entergy — navy
  WEC:   '#003087',   // WEC Energy — navy
  XEL:   '#003DA5',   // Xcel Energy — blue
  NRG:   '#E31837',   // NRG Energy — red
  AES:   '#003087',   // AES Corporation — navy
  AWK:   '#003087',   // American Water Works — navy
  CMS:   '#003087',   // CMS Energy — navy
  CNP:   '#003087',   // CenterPoint Energy — navy
  EVRG:  '#003087',   // Evergy — navy
  ATO:   '#003087',   // Atmos Energy — navy
  OGE:   '#003087',   // OGE Energy — navy

  // ── Industrials / Defense ─────────────────────────────────────────────────
  GE:    '#003087',
  HON:   '#E1261C',
  CAT:   '#FFCD11',
  DE:    '#367C2B',
  BA:    '#1D4289',
  RTX:   '#003087',
  LMT:   '#003087',
  NOC:   '#003087',
  GD:    '#003087',
  UPS:   '#351C15',
  FDX:   '#4D148C',
  MMM:   '#FF0000',
  EMR:   '#003087',
  ITW:   '#003087',
  PH:    '#003087',
  ROK:   '#CC0000',
  AME:   '#003087',
  GWW:   '#CC0000',
  FIX:   '#003087',
  EME:   '#003087',

  // ── Telecom / Media ───────────────────────────────────────────────────────
  T:     '#00A8E0',
  VZ:    '#CD040B',
  TMUS:  '#E20074',
  CMCSA: '#000000',
  NWSA:  '#000000',
  WBD:   '#000000',
  FOX:   '#000000',
  PARA:  '#003087',
  SPOT:  '#1DB954',
  RBLX:  '#CC0000',
  SNAP:  '#FFFC00',
  PINS:  '#E60023',
  TWTR:  '#1DA1F2',
  RDDT:  '#FF4500',

  // ── Real Estate / REITs ───────────────────────────────────────────────────
  AMT:   '#003087',
  PLD:   '#FFAA0D',
  EQIX:  '#ED1B24',
  CCI:   '#00A2D4',
  SPG:   '#003087',
  O:     '#003087',
  WELL:  '#003087',
  DLR:   '#003087',
  PSA:   '#FF6600',
  EXR:   '#003087',
  AVB:   '#003087',
  EQR:   '#003087',

  // ── Latin America / International ─────────────────────────────────────────
  MELI:  '#FFE600',
  BABA:  '#FF6A00',
  TSM:   '#003087',
  NVO:   '#003087',
  SHEL:  '#DD1D21',
  TM:    '#CC0000',

  // ── ETFs ──────────────────────────────────────────────────────────────────
  SPY:   '#003087',
  QQQ:   '#0068B5',
  DIA:   '#003087',
  IWM:   '#003087',
  VTI:   '#951229',
  VOO:   '#951229',
  GLD:   '#B8860B',
  SLV:   '#808080',
  TLT:   '#003087',
  HYG:   '#003087',

  // ── Transportation ────────────────────────────────────────────────────────
  UBER:  '#000000',
  LYFT:  '#FF00BF',
  ABNB2: '#FF5A5F',
  DAL:   '#C01933',
  UAL:   '#005DAA',
  AAL:   '#003087',
  LUV:   '#E31837',

  // ── Other / Misc ──────────────────────────────────────────────────────────
  BRK_B: '#003087',
  'BRK.B': '#003087',
  'BRK.A': '#003087',
  SPGI:  '#003087',
  MCO:   '#003087',
  ICE:   '#003087',
  CME:   '#003087',
  MSCI:  '#CC0000',
  VRSK:  '#003087',
  CPRT:  '#003087',
  CSGP:  '#003087',
  DDOG:  '#632CA6',
  NET:   '#F6821F',
  ZS:    '#003087',
  OKTA:  '#007DC1',
  HUBS:  '#FF7A59',
  TEAM:  '#0052CC',
  ZM:    '#2D8CFF',
  DOCU:  '#4C00FF',
  TTD:   '#003087',
  ROKU:  '#662D91',
  PATH:  '#003087',
  AI:    '#003087',
  PLTR:  '#003087',
  SFIX:  '#CC0000',
  W:     '#7B2D8B',
  ETSY:  '#F1641E',
  CHWY:  '#003087',
  DASH:  '#FF3008',
}

const DEFAULT_BG = '#1E2530'

function getLogoUrl(symbol: string): string {
  return `/api/stock-logo/${symbol.toUpperCase()}`
}

export default function StockLogo({ symbol, size = 32, rounded = 'rounded-lg', className = '' }: StockLogoProps) {
  const [failed, setFailed] = useState(false)
  const sym = symbol.toUpperCase()
  // Always use brand color if known; otherwise always use dark slate.
  // NEVER default to white — many logos are white/light and would be invisible on white.
  const bg  = BRAND_BG[sym] ?? DEFAULT_BG
  const pad = Math.max(4, Math.floor(size * 0.14))
  const imgSize = size - pad * 2

  // Light backgrounds (white or near-white brand colors) get a subtle inset shadow;
  // dark backgrounds get a subtle outer glow to separate from the page.
  const isLightBg = bg === '#FFFFFF' || bg === '#FFF'
  const shadow = isLightBg
    ? '0 0 0 1px rgba(0,0,0,0.10), 0 1px 3px rgba(0,0,0,0.08)'
    : '0 0 0 1.5px rgba(255,255,255,0.10)'

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center font-mono font-bold flex-shrink-0 ${rounded} ${className}`}
        style={{
          width: size,
          height: size,
          background: BRAND_BG[sym] ?? DEFAULT_BG,
          fontSize: Math.max(7, Math.floor(size * 0.28)),
          color: '#ffffff',
          boxShadow: shadow,
        }}
      >
        {symbol.substring(0, 4)}
      </div>
    )
  }

  return (
    <div
      className={`flex-shrink-0 flex items-center justify-center ${rounded} ${className}`}
      style={{
        width: size,
        height: size,
        background: bg,
        padding: pad,
        boxSizing: 'border-box',
        boxShadow: shadow,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={getLogoUrl(symbol)}
        alt={symbol}
        width={imgSize}
        height={imgSize}
        className="object-contain"
        style={{ width: imgSize, height: imgSize }}
        onError={() => setFailed(true)}
      />
    </div>
  )
}
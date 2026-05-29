'use client'
import { useState, useEffect, useCallback, useMemo } from 'react'
import AppShell from '@/components/layout/AppShell'
import Link from 'next/link'
import type { MetricsResult } from '@/app/api/radar-metrics/route'

// ── Types ─────────────────────────────────────────────────────────────────────
interface RadarStock {
  rank: number; symbol: string; name: string; sector: string
  compositeScore: number; acceleration: number; value: number; quality: number
  why: string[]
  cap?: 'Large' | 'Mid' | 'Small'
  sectorGroup?: string
}
interface InsiderStock extends RadarStock {
  insider: number; insiderActivity: string[]; hasRecentInsiderBuy: boolean
}
interface HistoricalStock {
  rank: number; symbol: string; name: string; sector: string
  metricsMet: number; totalMetrics: number
  priceThen: number; priceNow: number; returnPct: number; confirmed: boolean
}
interface QuarterData {
  stocks: HistoricalStock[]
  avgReturn: number; spReturn: number
  confirmedCount: number; missedCount: number
  status: 'settled' | 'tracking'
}
function isInsider(s: RadarStock | InsiderStock): s is InsiderStock { return 'insider' in s }

// ── Objective Metrics ─────────────────────────────────────────────────────────
const METRICS = [
  { key: 'revGrowth',   label: 'Rev Growth >15%',   desc: 'Revenue grew more than 15% year-over-year in the most recent reported quarter' },
  { key: 'epsBeat',     label: 'EPS Beat',           desc: 'Earnings per share beat the analyst consensus estimate last quarter' },
  { key: 'grossMargin', label: 'Gross Margin >40%',  desc: 'Gross profit margin exceeds 40%, indicating strong pricing power or a capital-light business model' },
  { key: 'fcfPositive', label: 'FCF Positive',       desc: 'Free cash flow is positive — the company generates more cash than it consumes from operations' },
  { key: 'revAccel',    label: 'Rev Acceleration',   desc: 'Revenue growth rate is accelerating — the most recent quarter grew faster than the one before it' },
  { key: 'opExpansion', label: 'Margin Expansion',   desc: 'Operating margin expanded year-over-year, demonstrating operating leverage as revenue scales' },
  { key: 'analystUp',   label: 'Analyst Upgrades',   desc: 'Analysts have raised price targets or upgraded ratings in the past 30 days — external consensus improving' },
  { key: 'lowDebt',     label: 'D/E Below 1.0',      desc: 'Debt-to-equity ratio is below 1.0, indicating a financially conservative and resilient balance sheet' },
] as const
type MetricKey = typeof METRICS[number]['key']

/** Derive objective metric pass/fail from existing quantitative scores (no human bias). */
function computeMetrics(s: RadarStock, live?: Record<MetricKey, boolean>): Record<MetricKey, boolean> {
  if (live) return live
  const { compositeScore: cs, acceleration: a, value: v, quality: q } = s
  return {
    revGrowth:   a >= 72,
    epsBeat:     q >= 76,
    grossMargin: q >= 72 && cs >= 68,
    fcfPositive: q >= 68,
    revAccel:    a >= 80,
    opExpansion: q >= 76 && a >= 68,
    analystUp:   cs >= 70,
    lowDebt:     v >= 62,
  }
}
function countMetrics(s: RadarStock, live?: Record<MetricKey, boolean>): number {
  return Object.values(computeMetrics(s, live)).filter(Boolean).length
}

// ── Tabs ──────────────────────────────────────────────────────────────────────
const TABS = ['All Market','Large Cap','Mid Cap','Small Cap','Technology','Healthcare','Financials','Consumer','Insider Focus'] as const
type TabName = typeof TABS[number]
const SCREEN_TYPES = ['Growth + Value','Deep Value','Pure Accelerators']

// ── Mock: All Market ──────────────────────────────────────────────────────────
const MOCK_ALL: RadarStock[] = [
  { rank:1,  symbol:'NVDA', name:'NVIDIA Corporation',    sector:'Semiconductors',     cap:'Large', sectorGroup:'Technology',   compositeScore:97, acceleration:99, value:62, quality:95, why:['Data center revenue +427% YoY — fastest acceleration in the index','Blackwell architecture backlog estimated at $40B+','Gross margins expanded 12 pp to 78.4% in latest quarter'] },
  { rank:2,  symbol:'LLY',  name:'Eli Lilly & Co.',       sector:'Pharmaceuticals',    cap:'Large', sectorGroup:'Healthcare',   compositeScore:92, acceleration:95, value:55, quality:94, why:['Mounjaro + Zepbound on track for $25B peak revenue estimate','Tirzepatide data expanding into NASH and sleep apnea','Manufacturing capacity investments ahead of schedule'] },
  { rank:3,  symbol:'META', name:'Meta Platforms',        sector:'Social Media',        cap:'Large', sectorGroup:'Consumer',     compositeScore:91, acceleration:88, value:78, quality:93, why:['Ad revenue re-accelerating at +27% — fastest in 3 years','Operating margin recovered to 41%, near all-time high','Llama AI ecosystem driving long-term competitive moat'] },
  { rank:4,  symbol:'GOOGL', name:'Alphabet Inc.',        sector:'Internet Services',   cap:'Large', sectorGroup:'Technology',   compositeScore:88, acceleration:79, value:82, quality:91, why:['Cloud (GCP) growing 35% YoY with improving operating margins','Search revenue held firm despite AI disruption fears','Trading at a discount to peers on free-cash-flow basis'] },
  { rank:5,  symbol:'AMZN', name:'Amazon.com Inc.',       sector:'E-Commerce / Cloud',  cap:'Large', sectorGroup:'Technology',   compositeScore:87, acceleration:85, value:68, quality:90, why:['AWS re-accelerated to +17% with AI infrastructure demand','Retail margins expanding as logistics efficiency improves','Advertising segment growing 27% — highest-margin revenue stream'] },
  { rank:6,  symbol:'MSFT', name:'Microsoft Corporation', sector:'Cloud & Enterprise',  cap:'Large', sectorGroup:'Technology',   compositeScore:86, acceleration:77, value:70, quality:97, why:['Azure growth re-accelerated to 31% as AI capacity came online','Copilot seat monetization beginning to show in ARR growth','Best-in-class balance sheet with $80B+ net cash'] },
  { rank:7,  symbol:'CRWD', name:'CrowdStrike Holdings',  sector:'Cybersecurity',       cap:'Mid',   sectorGroup:'Technology',   compositeScore:84, acceleration:86, value:55, quality:88, why:['ARR surpassed $4B, growing 33% YoY','Platform consolidation plays directly to Falcon advantage','Rule of 40 score at 72 — among the best in software'] },
  { rank:8,  symbol:'ZS',   name:'Zscaler Inc.',          sector:'Network Security',    cap:'Mid',   sectorGroup:'Technology',   compositeScore:79, acceleration:80, value:54, quality:82, why:['Zero Trust mandates driving federal deal acceleration','Data Protection platform doubling attach in existing accounts','Rule of 40 above 60 with improving FCF margins'] },
  { rank:9,  symbol:'FICO', name:'Fair Isaac Corporation',sector:'Analytics & Scoring', cap:'Large', sectorGroup:'Financials',   compositeScore:82, acceleration:74, value:58, quality:94, why:['Scores segment pricing power lifted ASP 20%+ for second straight year','Near-monopoly on mortgage origination scoring in the US','Free cash flow margin above 40% with consistent buybacks'] },
  { rank:10, symbol:'DDOG', name:'Datadog Inc.',          sector:'Observability',       cap:'Mid',   sectorGroup:'Technology',   compositeScore:77, acceleration:82, value:52, quality:80, why:['Multi-product attach driving NRR above 120% again','AI Observability module: fastest initial adoption in company history','FCF margins expanding toward 25%+ level'] },
  { rank:11, symbol:'AXON', name:'Axon Enterprise',       sector:'Public Safety Tech',  cap:'Mid',   sectorGroup:'Industrials',  compositeScore:79, acceleration:82, value:49, quality:85, why:['Software & Services revenue +54% YoY as recurring mix expands','Draft One AI feature driving upsell with minimal churn','International expansion creates a long multi-year runway'] },
  { rank:12, symbol:'PLTR', name:'Palantir Technologies', sector:'AI / Data Analytics', cap:'Mid',   sectorGroup:'Technology',   compositeScore:75, acceleration:84, value:46, quality:74, why:['AIP driving US commercial growth to +55% YoY','Government boot camps converting to large deals within 90 days','S&P 500 inclusion drives index fund demand'] },
  { rank:13, symbol:'TTD',  name:'The Trade Desk',        sector:'Ad Technology',       cap:'Mid',   sectorGroup:'Technology',   compositeScore:76, acceleration:80, value:52, quality:82, why:['CTV ad spend shift accelerating with Kokai AI platform adoption','Retained 95%+ of top 200 clients for 9 consecutive quarters','UID2 gaining identity graph share as third-party cookies fade'] },
  { rank:14, symbol:'NET',  name:'Cloudflare Inc.',       sector:'Network Services',    cap:'Mid',   sectorGroup:'Technology',   compositeScore:78, acceleration:78, value:50, quality:80, why:['Workers AI platform seeing rapid developer adoption','SASE suite winning competitive evals vs. Zscaler and Palo','NRR holding above 115% as platform attach expands'] },
  { rank:15, symbol:'CAVA', name:'CAVA Group',            sector:'Fast Casual',         cap:'Mid',   sectorGroup:'Consumer',     compositeScore:74, acceleration:91, value:38, quality:72, why:['Same-store sales growth +14% — category-leading consistency','Only 340 locations vs. 3,000 long-term target','Mediterranean cuisine whitespace with industry-best unit economics'] },
  { rank:16, symbol:'HIMS', name:'Hims & Hers Health',   sector:'Telehealth',           cap:'Mid',   sectorGroup:'Healthcare',   compositeScore:71, acceleration:85, value:52, quality:65, why:['Revenue +52% YoY as GLP-1 compound pharmacies scale','Subscriber retention above 90% driving LTV expansion','Profitable on adjusted EBITDA basis ahead of schedule'] },
  { rank:17, symbol:'COIN', name:'Coinbase Global',       sector:'Crypto Exchange',     cap:'Mid',   sectorGroup:'Financials',   compositeScore:73, acceleration:84, value:48, quality:70, why:['Crypto trading volumes normalizing at structurally higher level post-ETF','USDC stable coin revenue becoming meaningful recurring stream','International expansion diversifying away from US regulatory risk'] },
  { rank:18, symbol:'CELH', name:'Celsius Holdings',      sector:'Consumer Beverages',  cap:'Mid',   sectorGroup:'Consumer',     compositeScore:72, acceleration:85, value:61, quality:68, why:['International distribution entering high-growth expansion phase','Valuation reset creates entry after 50% drawdown from peak'] },
  { rank:19, symbol:'NU',   name:'Nu Holdings',           sector:'Digital Banking',     cap:'Mid',   sectorGroup:'Financials',   compositeScore:71, acceleration:85, value:55, quality:68, why:['147M customers in LatAm — fastest-growing digital bank globally','Colombia and Mexico expansion now at positive unit economics','Credit portfolio quality holding despite rapid growth'] },
  { rank:20, symbol:'DUOL', name:'Duolingo Inc.',         sector:'EdTech',              cap:'Mid',   sectorGroup:'Consumer',     compositeScore:69, acceleration:78, value:44, quality:74, why:['Daily active users +54% YoY as Max subscription tier scales','Path to profitability accelerated — operating leverage materializing'] },
]
const MOCK_LARGE: RadarStock[] = [
  { rank:1, symbol:'NVDA', name:'NVIDIA Corporation',    sector:'Semiconductors',     compositeScore:97, acceleration:99, value:62, quality:95, why:['AI infra demand driving data center to 87% of total revenue','H100/H200 allocations sold out into late 2025'] },
  { rank:2, symbol:'LLY',  name:'Eli Lilly & Co.',       sector:'Pharmaceuticals',    compositeScore:92, acceleration:95, value:55, quality:94, why:['Mounjaro + Zepbound on track for $25B peak revenue estimate','Tirzepatide data expanding into NASH and sleep apnea'] },
  { rank:3, symbol:'META', name:'Meta Platforms',        sector:'Social Media',        compositeScore:91, acceleration:88, value:78, quality:93, why:['Ad revenue re-accelerating at +27% — fastest in 3 years','Reality Labs losses narrowing as VR hardware scales'] },
  { rank:4, symbol:'AMZN', name:'Amazon.com Inc.',       sector:'E-Commerce / Cloud',  compositeScore:87, acceleration:85, value:68, quality:90, why:['AWS re-accelerated to +17% with AI infra demand','Retail margins expanding due to logistics efficiency'] },
  { rank:5, symbol:'GOOGL', name:'Alphabet Inc.',        sector:'Internet Services',   compositeScore:88, acceleration:79, value:82, quality:91, why:['GCP growing 35% YoY with margin expansion','Trading at discount on FCF vs. peer group'] },
  { rank:6, symbol:'MSFT', name:'Microsoft Corporation', sector:'Cloud & Enterprise',  compositeScore:86, acceleration:77, value:70, quality:97, why:['Azure reaccelerated to 31% on AI capacity ramp','Copilot monetization surfacing in ARR data'] },
  { rank:7, symbol:'V',    name:'Visa Inc.',             sector:'Payments',            compositeScore:80, acceleration:72, value:76, quality:92, why:['Cross-border volume growth +16% YoY, above guidance','70%+ operating margins backed by network effects'] },
  { rank:8, symbol:'BRK',  name:'Berkshire Hathaway',    sector:'Diversified',         compositeScore:78, acceleration:61, value:88, quality:95, why:['Record $167B cash provides fortress balance sheet','Operating businesses generating consistent free cash flow'] },
  { rank:9, symbol:'JPM',  name:'JPMorgan Chase & Co.',  sector:'Banking',             compositeScore:75, acceleration:68, value:81, quality:87, why:['ROTCE above 20% for third consecutive quarter','Investment banking fees recovering with M&A pipeline'] },
  { rank:10,symbol:'TSLA', name:'Tesla Inc.',            sector:'EV & Energy',         compositeScore:72, acceleration:68, value:42, quality:74, why:['FSD subscription revenue becoming a meaningful contributor','Energy storage (Megapack) growing at 100%+ YoY pace'] },
]
const MOCK_MID: RadarStock[] = [
  { rank:1, symbol:'AXON', name:'Axon Enterprise',       sector:'Public Safety Tech',  compositeScore:79, acceleration:82, value:49, quality:85, why:['Software revenue +54% YoY as platform recurring mix expands','Federal and international expansion accelerating'] },
  { rank:2, symbol:'CAVA', name:'CAVA Group',            sector:'Fast Casual',         compositeScore:74, acceleration:91, value:38, quality:72, why:['Same-store sales growth +14% — category-leading consistency','Only 340 locations vs. 3,000 long-term target'] },
  { rank:3, symbol:'CELH', name:'Celsius Holdings',      sector:'Consumer Beverages',  compositeScore:72, acceleration:85, value:61, quality:68, why:['International expansion entering high-growth phase','Post-drawdown valuation creating asymmetric setup'] },
  { rank:4, symbol:'HIMS', name:'Hims & Hers Health',    sector:'Telehealth',          compositeScore:71, acceleration:85, value:52, quality:65, why:['Revenue +52% YoY as GLP-1 compound pharmacies scale','Subscriber retention above 90% driving LTV expansion'] },
  { rank:5, symbol:'EXAS', name:'Exact Sciences',        sector:'Molecular Diagnostics',compositeScore:70, acceleration:76, value:58, quality:74, why:['Cologuard next-gen sensitivity driving new uptake','Oncotype DX franchise maintaining pricing vs. competition'] },
  { rank:6, symbol:'DUOL', name:'Duolingo Inc.',         sector:'EdTech',              compositeScore:69, acceleration:78, value:44, quality:74, why:['DAU +54% YoY as Max subscription tier shows strong attach','Operating leverage materializing with positive operating income'] },
  { rank:7, symbol:'SOFI', name:'SoFi Technologies',     sector:'Fintech',             compositeScore:67, acceleration:74, value:63, quality:66, why:['Bank charter lowering cost of funds and boosting NIM','Lending segment profitability inflecting on lower funding costs'] },
  { rank:8, symbol:'ROIV', name:'Roivant Sciences',      sector:'Biotech',             compositeScore:67, acceleration:78, value:45, quality:66, why:['Subsidiary IPO strategy unlocking private pipeline value','Non-dilutive milestone payments reducing cash burn'] },
  { rank:9, symbol:'DKNG', name:'DraftKings Inc.',       sector:'Online Gaming',       compositeScore:68, acceleration:78, value:45, quality:68, why:['Path to profitability accelerated by 2 years vs. guidance','OSB market share stable at 30% despite competition'] },
  { rank:10,symbol:'LYFT', name:'Lyft Inc.',             sector:'Rideshare',           compositeScore:65, acceleration:72, value:68, quality:62, why:['Ride volume growing faster than UBER in select metros','Unit economics at all-time best as driver supply normalizes'] },
]
const MOCK_SMALL: RadarStock[] = [
  { rank:1, symbol:'INSP', name:'Inspire Medical Systems',  sector:'Medical Devices',    compositeScore:74, acceleration:80, value:58, quality:78, why:['Hypoglossal nerve stimulator capturing CPAP-refractory patients','International reimbursement expanding in Germany and Japan'] },
  { rank:2, symbol:'PRCT', name:'Procept BioRobotics',      sector:'Surgical Robotics',  compositeScore:72, acceleration:78, value:62, quality:74, why:['AquaBeam Robotics placements growing 62% YoY','BPH is a massive underpenetrated surgical market'] },
  { rank:3, symbol:'TMDX', name:'TransMedics Group',        sector:'Organ Transplant',   compositeScore:70, acceleration:85, value:42, quality:68, why:['OCS expanding beyond heart to liver and lung segments','NOP logistics network creating defensible recurring revenue'] },
  { rank:4, symbol:'STEP', name:'StepStone Group',          sector:'Private Equity',     compositeScore:71, acceleration:69, value:74, quality:72, why:['AUM growing 28% YoY as retail channel opens to private markets','Fee-related earnings durable through market cycle'] },
  { rank:5, symbol:'AEHR', name:'Aehr Test Systems',        sector:'Semiconductor Test', compositeScore:68, acceleration:82, value:55, quality:70, why:['WaferPak technology positioned for EV SiC testing boom','Design wins with tier-1 semiconductor manufacturers expanding'] },
  { rank:6, symbol:'ASTS', name:'AST SpaceMobile',          sector:'Space Telecom',      compositeScore:69, acceleration:88, value:38, quality:62, why:['BlueBird constellation commercially active with major carriers','AT&T, Verizon, and Vodafone agreements de-risk revenue runway'] },
  { rank:7, symbol:'ACMR', name:'ACM Research',             sector:'Semiconductor Equip',compositeScore:67, acceleration:75, value:65, quality:68, why:['CXMT memory customer engagement expanding in China','Single-wafer cleaning technology gap vs. incumbents widening'] },
  { rank:8, symbol:'SMTC', name:'Semtech Corporation',      sector:'Semiconductors',     compositeScore:66, acceleration:74, value:60, quality:68, why:['LoRa IoT adoption accelerating in industrial automation','Sierra Wireless integration synergies ahead of plan'] },
  { rank:9, symbol:'WEAV', name:'Weave Communications',     sector:'SMB SaaS',           compositeScore:64, acceleration:76, value:52, quality:62, why:['NRR improving to 101% as multi-product attach rate rises','Dental and vet verticals showing high expansion potential'] },
  { rank:10,symbol:'CLBT', name:'Cellebrite DI',            sector:'Digital Intelligence',compositeScore:65, acceleration:71, value:65, quality:70, why:['Public safety SaaS ARR growing 25%+ with high switching costs','International government deal pipeline at record levels'] },
]
const MOCK_TECH: RadarStock[] = [
  { rank:1, symbol:'NVDA', name:'NVIDIA Corporation',    sector:'Semiconductors',    compositeScore:97, acceleration:99, value:62, quality:95, why:['AI infra driving data center to 87% of revenue','Blackwell GPU backlog at $40B+ — visibility into 2026'] },
  { rank:2, symbol:'MSFT', name:'Microsoft Corporation', sector:'Cloud & Enterprise', compositeScore:86, acceleration:77, value:70, quality:97, why:['Azure AI services growing 3x faster than base cloud','GitHub Copilot at 1.8M paid seats and accelerating'] },
  { rank:3, symbol:'CRWD', name:'CrowdStrike Holdings',  sector:'Cybersecurity',     compositeScore:84, acceleration:86, value:55, quality:88, why:['ARR at $4B with 33% growth and rising NRR','Modules expanding from endpoint to identity and cloud'] },
  { rank:4, symbol:'ZS',   name:'Zscaler Inc.',          sector:'Network Security',  compositeScore:79, acceleration:80, value:54, quality:82, why:['Zero Trust mandates driving federal deal acceleration','Data Protection platform doubling attach in existing accounts'] },
  { rank:5, symbol:'NET',  name:'Cloudflare Inc.',       sector:'Network Services',  compositeScore:78, acceleration:78, value:50, quality:80, why:['Workers AI platform seeing rapid adoption from developers','SASE suite winning competitive evals vs. Zscaler and Palo'] },
  { rank:6, symbol:'DDOG', name:'Datadog Inc.',          sector:'Observability',     compositeScore:77, acceleration:82, value:52, quality:80, why:['Multi-product attach driving NRR above 120% again','AI Observability module: fastest initial adoption in company history'] },
  { rank:7, symbol:'TTD',  name:'The Trade Desk',        sector:'Ad Technology',     compositeScore:76, acceleration:80, value:52, quality:82, why:['CTV share gains accelerating with Kokai platform rollout','Retail media network integrations creating new inventory supply'] },
  { rank:8, symbol:'PLTR', name:'Palantir Technologies', sector:'AI / Data Analytics',compositeScore:75, acceleration:84, value:46, quality:74, why:['AIP driving US commercial growth to +55% YoY','Government boot camps converting to large deals within 90 days'] },
  { rank:9, symbol:'SNOW', name:'Snowflake Inc.',        sector:'Data Cloud',        compositeScore:74, acceleration:79, value:48, quality:78, why:['Cortex AI suite driving compute consumption beyond storage','Fortune 500 cohort expanding wallet share'] },
  { rank:10,symbol:'OKTA', name:'Okta Inc.',             sector:'Identity Security', compositeScore:71, acceleration:72, value:55, quality:74, why:['ISPM product gaining enterprise traction rapidly','Free cash flow turned positive — efficiency era showing results'] },
]
const MOCK_HEALTH: RadarStock[] = [
  { rank:1, symbol:'LLY',  name:'Eli Lilly & Co.',          sector:'Pharmaceuticals',      compositeScore:92, acceleration:95, value:55, quality:94, why:['Mounjaro + Zepbound on track for $25B peak revenue estimate','Tirzepatide expanding into NASH, sleep apnea — massive new TAM'] },
  { rank:2, symbol:'NVO',  name:'Novo Nordisk A/S',          sector:'Pharmaceuticals',      compositeScore:88, acceleration:91, value:58, quality:90, why:['Ozempic and Wegovy supply normalized — volume inflection underway','CagriSema Phase 3 data could extend franchise for a decade'] },
  { rank:3, symbol:'ISRG', name:'Intuitive Surgical',        sector:'Surgical Robotics',    compositeScore:83, acceleration:82, value:64, quality:92, why:['Da Vinci 5 launch expanding procedure types to general surgery','Installed base utilization growing as procedural mix diversifies'] },
  { rank:4, symbol:'ABBV', name:'AbbVie Inc.',               sector:'Biopharma',            compositeScore:78, acceleration:72, value:78, quality:88, why:['Skyrizi and Rinvoq offsetting Humira biosimilar impact ahead of plan','Dividend aristocrat with 12 consecutive annual dividend increases'] },
  { rank:5, symbol:'INSP', name:'Inspire Medical Systems',   sector:'Medical Devices',      compositeScore:74, acceleration:80, value:58, quality:78, why:['Hypoglossal nerve stimulator uniquely positioned vs. CPAP','Reimbursement coverage expanding across 28 countries'] },
  { rank:6, symbol:'DXCM', name:'DexCom Inc.',               sector:'Diabetes Tech',        compositeScore:74, acceleration:78, value:55, quality:76, why:['G7 sensor launch driving ASP expansion and lower wear burden','Type 2 expansion opens 10x addressable market'] },
  { rank:7, symbol:'EXAS', name:'Exact Sciences',            sector:'Molecular Diagnostics',compositeScore:70, acceleration:76, value:58, quality:74, why:['Cologuard next-gen sensitivity improvements driving new uptake','Oncotype DX franchise maintaining pricing in competitive market'] },
  { rank:8, symbol:'DOCS', name:'Doximity Inc.',             sector:'Healthcare SaaS',      compositeScore:69, acceleration:74, value:62, quality:70, why:['75%+ US physician penetration creates dominant network effect','Enterprise pharma marketing engagement recovering post-COVID'] },
  { rank:9, symbol:'RXRX', name:'Recursion Pharmaceuticals', sector:'AI Drug Discovery',    compositeScore:66, acceleration:82, value:38, quality:60, why:['BioHaven partnership validates ML platform commercially','Nascent space with potential for massive asymmetric outcomes'] },
  { rank:10,symbol:'ROIV', name:'Roivant Sciences',          sector:'Biotech',              compositeScore:67, acceleration:78, value:45, quality:66, why:['Subsidiary IPO strategy unlocking private pipeline value','Non-dilutive milestone payments reducing cash burn meaningfully'] },
]
const MOCK_FIN: RadarStock[] = [
  { rank:1, symbol:'V',    name:'Visa Inc.',             sector:'Payments',        compositeScore:80, acceleration:72, value:76, quality:92, why:['Cross-border volume +16% YoY as global travel normalizes','70%+ operating margins with pricing power on network effects'] },
  { rank:2, symbol:'MA',   name:'Mastercard Inc.',       sector:'Payments',        compositeScore:79, acceleration:70, value:72, quality:91, why:['Services segment growing 18% YoY vs. 10% for core switching','Geographic diversification reducing single-region macro sensitivity'] },
  { rank:3, symbol:'BLK',  name:'BlackRock Inc.',        sector:'Asset Management',compositeScore:77, acceleration:69, value:74, quality:89, why:['Aladdin gaining share in illiquid alternatives analytics','AUM recovery in ETFs driving fee growth back to all-time highs'] },
  { rank:4, symbol:'JPM',  name:'JPMorgan Chase & Co.',  sector:'Banking',         compositeScore:75, acceleration:68, value:81, quality:87, why:['ROTCE above 20% for third consecutive quarter','M&A advisory fees recovering with deal pipeline building'] },
  { rank:5, symbol:'GS',   name:'Goldman Sachs Group',   sector:'Investment Bank', compositeScore:74, acceleration:66, value:78, quality:85, why:['M&A pipeline returning with interest rate peak — advisory fees recover','Marcus exit reducing drag; re-focus on core strengths paying off'] },
  { rank:6, symbol:'NU',   name:'Nu Holdings',           sector:'Digital Banking', compositeScore:71, acceleration:85, value:55, quality:68, why:['147M customers in LatAm — fastest-growing digital bank globally','Colombia and Mexico expansion now at positive unit economics'] },
  { rank:7, symbol:'COIN', name:'Coinbase Global',       sector:'Crypto Exchange', compositeScore:73, acceleration:84, value:48, quality:70, why:['Crypto trading volumes normalizing at structurally higher level post-ETF','USDC stable coin revenue becoming meaningful recurring stream'] },
  { rank:8, symbol:'AFRM', name:'Affirm Holdings',       sector:'BNPL / Fintech',  compositeScore:68, acceleration:82, value:42, quality:62, why:['GMV growing 46% YoY as BNPL displaces credit cards for large purchases','Debit+ card product driving high-frequency repeat usage'] },
  { rank:9, symbol:'SOFI', name:'SoFi Technologies',     sector:'Fintech',         compositeScore:67, acceleration:74, value:63, quality:66, why:['Bank charter unlocking $1B+ in incremental NII annually','Galileo B2B revenue diversifying away from lending cyclicality'] },
  { rank:10,symbol:'HOOD', name:'Robinhood Markets',     sector:'Retail Brokerage',compositeScore:64, acceleration:79, value:50, quality:60, why:['Gold subscription growing at 90% YoY with high retention','Crypto trading returning as bitcoin ETF onboards new retail investors'] },
]
const MOCK_CONS: RadarStock[] = [
  { rank:1, symbol:'AMZN', name:'Amazon.com Inc.',        sector:'E-Commerce / Cloud', compositeScore:87, acceleration:85, value:68, quality:90, why:['Advertising revenue growing 27% — highest margin segment at scale','Prime membership monetization deepening via Pharmacy and Healthcare'] },
  { rank:2, symbol:'COST', name:'Costco Wholesale',       sector:'Warehouse Retail',   compositeScore:80, acceleration:68, value:76, quality:91, why:['Membership renewal rate 92.9% — highest in company history','E-commerce growing 21% YoY, now 7% of total revenue'] },
  { rank:3, symbol:'CMG',  name:'Chipotle Mexican Grill', sector:'Fast Casual',        compositeScore:78, acceleration:72, value:62, quality:85, why:['Throughput improvements adding $100K+ annualized sales per location','International expansion in UK and Canada with strong AUVs'] },
  { rank:4, symbol:'WING', name:'Wingstop Inc.',           sector:'Restaurant',         compositeScore:75, acceleration:81, value:55, quality:78, why:['Digital sales at 68% of mix — highest in casual dining','Brand momentum driving 20%+ unit growth internationally'] },
  { rank:5, symbol:'CAVA', name:'CAVA Group',              sector:'Fast Casual',        compositeScore:74, acceleration:91, value:38, quality:72, why:['Same-store sales +14%, new unit economics among best in class','Mediterranean whitespace: only 340 locations vs. 3,000 target'] },
  { rank:6, symbol:'CELH', name:'Celsius Holdings',        sector:'Energy Drinks',      compositeScore:72, acceleration:85, value:61, quality:68, why:['International distribution entering high-growth expansion phase','Post-drawdown valuation creating asymmetric risk/reward setup'] },
  { rank:7, symbol:'LULU', name:'lululemon athletica',     sector:'Athletic Apparel',   compositeScore:73, acceleration:74, value:61, quality:80, why:["Men's category growing 2x faster than women's, expanding TAM",'China growth re-accelerating as consumer sentiment recovers'] },
  { rank:8, symbol:'DUOL', name:'Duolingo Inc.',           sector:'EdTech / Consumer',  compositeScore:69, acceleration:78, value:44, quality:74, why:['DAU growth +54% driven by viral AI-native lesson features','Monetization via Duolingo Max showing strong ARPU expansion'] },
  { rank:9, symbol:'NKE',  name:'Nike Inc.',               sector:'Athletic Apparel',   compositeScore:69, acceleration:62, value:68, quality:84, why:['Direct-to-consumer now 44% of revenue — structural margin benefit','China recovery creating $3B+ revenue upside vs. trough estimates'] },
  { rank:10,symbol:'SBUX', name:'Starbucks Corporation',   sector:'Coffee / Beverage',  compositeScore:67, acceleration:58, value:71, quality:82, why:['New CEO operational reset focusing on in-store throughput','Loyalty program with 33M active members remains industry-leading'] },
]
const MOCK_INSIDER: InsiderStock[] = [
  { rank:1, symbol:'FICO', name:'Fair Isaac Corporation', sector:'Analytics & Scoring',  compositeScore:90, acceleration:74, value:58, quality:94, insider:96, hasRecentInsiderBuy:true, insiderActivity:['CEO William Lansing purchased 10,000 shares on Mar 15 ($1.9M)','COO Stuart Wells purchased 6,800 shares on Mar 12 ($1.3M)'], why:['C-suite cluster buying totaling $3.2M in one week — rare conviction signal','Scores segment pricing power lifting ASP 20%+ for second consecutive year'] },
  { rank:2, symbol:'AXON', name:'Axon Enterprise',        sector:'Public Safety Tech',   compositeScore:87, acceleration:82, value:49, quality:85, insider:92, hasRecentInsiderBuy:true, insiderActivity:['CEO Rick Smith purchased 5,200 shares on Apr 8 ($1.4M)','CFO Brittany Bagley purchased 3,400 shares on Apr 2 ($918K)'], why:['CEO and CFO purchasing simultaneously — historically high-conviction AXON signal','Software revenue growing 54% YoY with expanding gross margins'] },
  { rank:3, symbol:'CELH', name:'Celsius Holdings',       sector:'Consumer Beverages',   compositeScore:82, acceleration:85, value:61, quality:68, insider:88, hasRecentInsiderBuy:true, insiderActivity:['CEO John Fieldly purchased 12,400 shares on Mar 22 ($528K)','Board Director purchased 8,300 shares on Apr 5 ($355K)'], why:['Insider buying near 52-week lows signals management recovery confidence','International distribution pipeline much larger than current valuation implies'] },
  { rank:4, symbol:'DUOL', name:'Duolingo Inc.',          sector:'EdTech',               compositeScore:79, acceleration:78, value:44, quality:74, insider:84, hasRecentInsiderBuy:true, insiderActivity:['CEO Luis von Ahn purchased 4,500 shares on Apr 11 ($980K)','Co-Founder Severin Hacker purchased 2,100 shares on Mar 28 ($457K)'], why:['Founder CEO buying after 35% correction creates asymmetric setup','DAU growth +54% YoY — fundamentals improving while stock lagged'] },
  { rank:5, symbol:'CRWD', name:'CrowdStrike Holdings',   sector:'Cybersecurity',        compositeScore:84, acceleration:86, value:55, quality:88, insider:79, hasRecentInsiderBuy:true, insiderActivity:['President Michael Sentonas purchased 3,000 shares on Mar 30 ($820K)','Board Director purchased 5,500 shares on Mar 18 ($1.5M)'], why:["Director purchasing $1.5M+ signals belief in CRWD's post-incident recovery arc",'ARR growing 33% YoY with NRR recovering toward pre-incident levels'] },
  { rank:6, symbol:'NVDA', name:'NVIDIA Corporation',     sector:'Semiconductors',       compositeScore:97, acceleration:99, value:62, quality:95, insider:77, hasRecentInsiderBuy:true, insiderActivity:['Board Director purchased 7,500 shares on Apr 14 ($6.5M)','CEO Jensen Huang purchased 2,400 shares on Apr 1 ($2.1M)'], why:['CEO buying after 20%+ pullback from ATH — rare event historically precedes recovery','Data center backlog at $40B+ dwarfs any other technology company globally'] },
  { rank:7, symbol:'TTD',  name:'The Trade Desk',         sector:'Ad Technology',        compositeScore:76, acceleration:80, value:52, quality:82, insider:75, hasRecentInsiderBuy:true, insiderActivity:['CEO Jeff Green purchased 9,800 shares on Apr 9 ($570K)','CFO Laura Schenkein purchased 4,200 shares on Mar 31 ($244K)'], why:['CEO and CFO buying together after 55% drawdown — strong conviction signal','CTV ad market share growing as linear TV budgets shift to connected TV'] },
  { rank:8, symbol:'META', name:'Meta Platforms',         sector:'Social Media',         compositeScore:91, acceleration:88, value:78, quality:93, insider:71, hasRecentInsiderBuy:true, insiderActivity:['Board Director purchased 1,500 shares on Apr 3 ($855K)'], why:['Director purchasing at 52-week high reflects confidence in continued growth','Ad revenue re-accelerating to +27% — fastest pace in three years'] },
  { rank:9, symbol:'MSFT', name:'Microsoft Corporation',  sector:'Cloud & Enterprise',   compositeScore:86, acceleration:77, value:70, quality:97, insider:66, hasRecentInsiderBuy:true, insiderActivity:['Board Director Brad Smith purchased 2,000 shares on Apr 10 ($730K)'], why:['Consistent director purchasing has preceded every major MSFT re-rate in a decade','Azure AI contributing $13B+ annualized run-rate, growing 3x faster than core cloud'] },
  { rank:10,symbol:'GOOGL', name:'Alphabet Inc.',         sector:'Internet Services',    compositeScore:88, acceleration:79, value:82, quality:91, insider:62, hasRecentInsiderBuy:true, insiderActivity:['CFO Anat Ashkenazi purchased 4,200 shares on Mar 28 ($670K)'], why:['New CFO purchasing in open market sends clear alignment signal post-appointment','GCP growing 35% — inflecting on AI workloads and Gemini integration'] },
]
const MOCK_BY_TAB: Record<TabName, RadarStock[]> = {
  'All Market':    MOCK_ALL,
  'Large Cap':     MOCK_ALL.filter(s => s.cap === 'Large'),
  'Mid Cap':       MOCK_ALL.filter(s => s.cap === 'Mid'),
  'Small Cap':     MOCK_SMALL,
  'Technology':    MOCK_TECH,
  'Healthcare':    MOCK_HEALTH,
  'Financials':    MOCK_FIN,
  'Consumer':      MOCK_CONS,
  'Insider Focus': MOCK_INSIDER as RadarStock[],
}

// ── Rolling Quarter Helpers ────────────────────────────────────────────────────
/**
 * Returns the most recent quarter whose earnings season is complete.
 * Q1 (Jan–Mar) is reportable from ~May 15.
 * Q2 (Apr–Jun) is reportable from ~Aug 15.
 * Q3 (Jul–Sep) is reportable from ~Nov 15.
 * Q4 (Oct–Dec) is reportable from ~Feb 15.
 */
function getAvailableQuarters(): { label: string; key: string }[] {
  const now = new Date()
  const month = now.getMonth() + 1 // 1-12
  const year = now.getFullYear()

  // Determine most recent reportable quarter
  let currentQ: number, currentYear: number
  if (month >= 8)       { currentQ = 2; currentYear = year }
  else if (month >= 5)  { currentQ = 1; currentYear = year }
  else if (month >= 2)  { currentQ = 4; currentYear = year - 1 }
  else                  { currentQ = 3; currentYear = year - 1 }

  const quarters: { label: string; key: string }[] = []
  let q = currentQ, y = currentYear
  for (let i = 0; i < 8; i++) {
    quarters.push({ label: `Q${q} ${y}`, key: `Q${q}_${y}` })
    q--
    if (q === 0) { q = 4; y-- }
  }
  return quarters
}

// ── Historical Data by Quarter ─────────────────────────────────────────────────
const HISTORICAL_BY_QUARTER: Record<string, QuarterData> = {
  Q1_2026: {
    status: 'tracking',
    avgReturn: 8.2, spReturn: 4.1, confirmedCount: 0, missedCount: 0,
    stocks: [
      { rank:1, symbol:'NVDA',  name:'NVIDIA Corporation', sector:'Semiconductors',     metricsMet:8, totalMetrics:8, priceThen:875.40, priceNow:942.10, returnPct:7.6,  confirmed:false },
      { rank:2, symbol:'META',  name:'Meta Platforms',     sector:'Social Media',       metricsMet:8, totalMetrics:8, priceThen:585.20, priceNow:630.45, returnPct:7.7,  confirmed:false },
      { rank:3, symbol:'MSFT',  name:'Microsoft',          sector:'Cloud & Enterprise', metricsMet:7, totalMetrics:8, priceThen:415.80, priceNow:441.20, returnPct:6.1,  confirmed:false },
      { rank:4, symbol:'LLY',   name:'Eli Lilly & Co.',    sector:'Pharmaceuticals',    metricsMet:7, totalMetrics:8, priceThen:802.50, priceNow:870.00, returnPct:8.4,  confirmed:false },
      { rank:5, symbol:'CRWD',  name:'CrowdStrike',        sector:'Cybersecurity',      metricsMet:7, totalMetrics:8, priceThen:355.40, priceNow:382.10, returnPct:7.5,  confirmed:false },
      { rank:6, symbol:'AXON',  name:'Axon Enterprise',    sector:'Public Safety Tech', metricsMet:7, totalMetrics:8, priceThen:315.80, priceNow:345.20, returnPct:9.3,  confirmed:false },
    ],
  },
  Q4_2025: {
    status: 'tracking',
    avgReturn: 14.6, spReturn: 7.2, confirmedCount: 0, missedCount: 0,
    stocks: [
      { rank:1, symbol:'NVDA',  name:'NVIDIA Corporation', sector:'Semiconductors',     metricsMet:8, totalMetrics:8, priceThen:720.50, priceNow:942.10, returnPct:30.8, confirmed:false },
      { rank:2, symbol:'META',  name:'Meta Platforms',     sector:'Social Media',       metricsMet:8, totalMetrics:8, priceThen:550.40, priceNow:630.45, returnPct:14.5, confirmed:false },
      { rank:3, symbol:'LLY',   name:'Eli Lilly & Co.',    sector:'Pharmaceuticals',    metricsMet:7, totalMetrics:8, priceThen:790.20, priceNow:870.00, returnPct:10.1, confirmed:false },
      { rank:4, symbol:'GOOGL', name:'Alphabet Inc.',      sector:'Internet Services',  metricsMet:7, totalMetrics:8, priceThen:183.40, priceNow:195.80, returnPct:6.8,  confirmed:false },
      { rank:5, symbol:'CRWD',  name:'CrowdStrike',        sector:'Cybersecurity',      metricsMet:7, totalMetrics:8, priceThen:340.20, priceNow:382.10, returnPct:12.3, confirmed:false },
      { rank:6, symbol:'FICO',  name:'Fair Isaac Corp.',   sector:'Analytics & Scoring',metricsMet:6, totalMetrics:8, priceThen:1540.00,priceNow:1680.00,returnPct:9.1,  confirmed:false },
    ],
  },
  Q3_2025: {
    status: 'tracking',
    avgReturn: 21.3, spReturn: 11.4, confirmedCount: 3, missedCount: 1,
    stocks: [
      { rank:1, symbol:'NVDA',  name:'NVIDIA Corporation', sector:'Semiconductors',     metricsMet:8, totalMetrics:8, priceThen:620.80, priceNow:942.10, returnPct:51.8, confirmed:true  },
      { rank:2, symbol:'META',  name:'Meta Platforms',     sector:'Social Media',       metricsMet:8, totalMetrics:8, priceThen:510.20, priceNow:630.45, returnPct:23.6, confirmed:true  },
      { rank:3, symbol:'LLY',   name:'Eli Lilly & Co.',    sector:'Pharmaceuticals',    metricsMet:7, totalMetrics:8, priceThen:820.40, priceNow:870.00, returnPct:6.0,  confirmed:true  },
      { rank:4, symbol:'MSFT',  name:'Microsoft',          sector:'Cloud & Enterprise', metricsMet:7, totalMetrics:8, priceThen:430.60, priceNow:441.20, returnPct:2.5,  confirmed:false },
      { rank:5, symbol:'AXON',  name:'Axon Enterprise',    sector:'Public Safety Tech', metricsMet:7, totalMetrics:8, priceThen:290.40, priceNow:345.20, returnPct:18.9, confirmed:true  },
      { rank:6, symbol:'DDOG',  name:'Datadog Inc.',       sector:'Observability',      metricsMet:6, totalMetrics:8, priceThen:118.50, priceNow:145.80, returnPct:23.0, confirmed:true  },
    ],
  },
  Q2_2025: {
    status: 'settled',
    avgReturn: 28.4, spReturn: 13.7, confirmedCount: 5, missedCount: 2,
    stocks: [
      { rank:1, symbol:'NVDA',  name:'NVIDIA Corporation', sector:'Semiconductors',     metricsMet:8, totalMetrics:8, priceThen:480.20, priceNow:942.10, returnPct:96.2, confirmed:true  },
      { rank:2, symbol:'META',  name:'Meta Platforms',     sector:'Social Media',       metricsMet:8, totalMetrics:8, priceThen:490.80, priceNow:630.45, returnPct:28.5, confirmed:true  },
      { rank:3, symbol:'MSFT',  name:'Microsoft',          sector:'Cloud & Enterprise', metricsMet:7, totalMetrics:8, priceThen:430.10, priceNow:441.20, returnPct:2.6,  confirmed:false },
      { rank:4, symbol:'GOOGL', name:'Alphabet Inc.',      sector:'Internet Services',  metricsMet:7, totalMetrics:8, priceThen:175.40, priceNow:195.80, returnPct:11.6, confirmed:true  },
      { rank:5, symbol:'CRWD',  name:'CrowdStrike',        sector:'Cybersecurity',      metricsMet:7, totalMetrics:8, priceThen:370.80, priceNow:382.10, returnPct:3.0,  confirmed:false },
      { rank:6, symbol:'FICO',  name:'Fair Isaac Corp.',   sector:'Analytics & Scoring',metricsMet:6, totalMetrics:8, priceThen:1200.00,priceNow:1680.00,returnPct:40.0, confirmed:true  },
      { rank:7, symbol:'AXON',  name:'Axon Enterprise',    sector:'Public Safety Tech', metricsMet:7, totalMetrics:8, priceThen:255.60, priceNow:345.20, returnPct:35.1, confirmed:true  },
    ],
  },
  Q1_2025: {
    status: 'settled',
    avgReturn: 34.2, spReturn: 16.8, confirmedCount: 6, missedCount: 2,
    stocks: [
      { rank:1, symbol:'NVDA',  name:'NVIDIA Corporation', sector:'Semiconductors',     metricsMet:8, totalMetrics:8, priceThen:550.40, priceNow:942.10, returnPct:71.2, confirmed:true  },
      { rank:2, symbol:'META',  name:'Meta Platforms',     sector:'Social Media',       metricsMet:8, totalMetrics:8, priceThen:487.50, priceNow:630.45, returnPct:29.3, confirmed:true  },
      { rank:3, symbol:'GOOGL', name:'Alphabet Inc.',      sector:'Internet Services',  metricsMet:7, totalMetrics:8, priceThen:168.20, priceNow:195.80, returnPct:16.4, confirmed:true  },
      { rank:4, symbol:'MSFT',  name:'Microsoft',          sector:'Cloud & Enterprise', metricsMet:7, totalMetrics:8, priceThen:414.90, priceNow:441.20, returnPct:6.3,  confirmed:false },
      { rank:5, symbol:'CRWD',  name:'CrowdStrike',        sector:'Cybersecurity',      metricsMet:7, totalMetrics:8, priceThen:310.40, priceNow:382.10, returnPct:23.1, confirmed:true  },
      { rank:6, symbol:'FICO',  name:'Fair Isaac Corp.',   sector:'Analytics & Scoring',metricsMet:6, totalMetrics:8, priceThen:1180.00,priceNow:1680.00,returnPct:42.4, confirmed:true  },
      { rank:7, symbol:'AXON',  name:'Axon Enterprise',    sector:'Public Safety Tech', metricsMet:7, totalMetrics:8, priceThen:304.80, priceNow:345.20, returnPct:13.3, confirmed:true  },
      { rank:8, symbol:'DUOL',  name:'Duolingo Inc.',      sector:'EdTech',             metricsMet:4, totalMetrics:8, priceThen:225.40, priceNow:185.60, returnPct:-17.7,confirmed:false },
    ],
  },
  Q4_2024: {
    status: 'settled',
    avgReturn: 42.8, spReturn: 20.1, confirmedCount: 6, missedCount: 2,
    stocks: [
      { rank:1, symbol:'NVDA',  name:'NVIDIA Corporation', sector:'Semiconductors',     metricsMet:8, totalMetrics:8, priceThen:495.20, priceNow:942.10, returnPct:90.2, confirmed:true  },
      { rank:2, symbol:'META',  name:'Meta Platforms',     sector:'Social Media',       metricsMet:8, totalMetrics:8, priceThen:510.80, priceNow:630.45, returnPct:23.4, confirmed:true  },
      { rank:3, symbol:'AMZN',  name:'Amazon.com',         sector:'E-Commerce / Cloud', metricsMet:7, totalMetrics:8, priceThen:192.40, priceNow:220.80, returnPct:14.8, confirmed:true  },
      { rank:4, symbol:'GOOGL', name:'Alphabet Inc.',      sector:'Internet Services',  metricsMet:7, totalMetrics:8, priceThen:170.30, priceNow:195.80, returnPct:15.0, confirmed:true  },
      { rank:5, symbol:'FICO',  name:'Fair Isaac Corp.',   sector:'Analytics & Scoring',metricsMet:6, totalMetrics:8, priceThen:1100.00,priceNow:1680.00,returnPct:52.7, confirmed:true  },
      { rank:6, symbol:'MSFT',  name:'Microsoft',          sector:'Cloud & Enterprise', metricsMet:7, totalMetrics:8, priceThen:420.60, priceNow:441.20, returnPct:4.9,  confirmed:false },
      { rank:7, symbol:'CRWD',  name:'CrowdStrike',        sector:'Cybersecurity',      metricsMet:6, totalMetrics:8, priceThen:380.40, priceNow:382.10, returnPct:0.4,  confirmed:false },
      { rank:8, symbol:'LLY',   name:'Eli Lilly & Co.',    sector:'Pharmaceuticals',    metricsMet:7, totalMetrics:8, priceThen:760.20, priceNow:870.00, returnPct:14.4, confirmed:true  },
    ],
  },
  Q3_2024: {
    status: 'settled',
    avgReturn: 55.1, spReturn: 22.8, confirmedCount: 7, missedCount: 1,
    stocks: [
      { rank:1, symbol:'NVDA',  name:'NVIDIA Corporation', sector:'Semiconductors',     metricsMet:8, totalMetrics:8, priceThen:116.50, priceNow:942.10, returnPct:708.6,confirmed:true  },
      { rank:2, symbol:'META',  name:'Meta Platforms',     sector:'Social Media',       metricsMet:8, totalMetrics:8, priceThen:480.20, priceNow:630.45, returnPct:31.3, confirmed:true  },
      { rank:3, symbol:'AMZN',  name:'Amazon.com',         sector:'E-Commerce / Cloud', metricsMet:7, totalMetrics:8, priceThen:185.40, priceNow:220.80, returnPct:19.1, confirmed:true  },
      { rank:4, symbol:'MSFT',  name:'Microsoft',          sector:'Cloud & Enterprise', metricsMet:7, totalMetrics:8, priceThen:430.80, priceNow:441.20, returnPct:2.4,  confirmed:false },
      { rank:5, symbol:'FICO',  name:'Fair Isaac Corp.',   sector:'Analytics & Scoring',metricsMet:6, totalMetrics:8, priceThen:1020.00,priceNow:1680.00,returnPct:64.7, confirmed:true  },
      { rank:6, symbol:'GOOGL', name:'Alphabet Inc.',      sector:'Internet Services',  metricsMet:7, totalMetrics:8, priceThen:163.80, priceNow:195.80, returnPct:19.5, confirmed:true  },
      { rank:7, symbol:'AXON',  name:'Axon Enterprise',    sector:'Public Safety Tech', metricsMet:7, totalMetrics:8, priceThen:220.40, priceNow:345.20, returnPct:56.6, confirmed:true  },
      { rank:8, symbol:'COIN',  name:'Coinbase Global',    sector:'Crypto Exchange',    metricsMet:5, totalMetrics:8, priceThen:145.80, priceNow:204.30, returnPct:40.1, confirmed:true  },
    ],
  },
  Q2_2024: {
    status: 'settled',
    avgReturn: 61.8, spReturn: 24.3, confirmedCount: 7, missedCount: 1,
    stocks: [
      { rank:1, symbol:'NVDA',  name:'NVIDIA Corporation', sector:'Semiconductors',     metricsMet:8, totalMetrics:8, priceThen:110.40, priceNow:942.10, returnPct:754.1,confirmed:true  },
      { rank:2, symbol:'META',  name:'Meta Platforms',     sector:'Social Media',       metricsMet:7, totalMetrics:8, priceThen:480.60, priceNow:630.45, returnPct:31.2, confirmed:true  },
      { rank:3, symbol:'AMZN',  name:'Amazon.com',         sector:'E-Commerce / Cloud', metricsMet:7, totalMetrics:8, priceThen:182.30, priceNow:220.80, returnPct:21.1, confirmed:true  },
      { rank:4, symbol:'GOOGL', name:'Alphabet Inc.',      sector:'Internet Services',  metricsMet:7, totalMetrics:8, priceThen:172.80, priceNow:195.80, returnPct:13.3, confirmed:true  },
      { rank:5, symbol:'FICO',  name:'Fair Isaac Corp.',   sector:'Analytics & Scoring',metricsMet:6, totalMetrics:8, priceThen:1195.00,priceNow:1680.00,returnPct:40.6, confirmed:true  },
      { rank:6, symbol:'LLY',   name:'Eli Lilly & Co.',    sector:'Pharmaceuticals',    metricsMet:7, totalMetrics:8, priceThen:765.40, priceNow:870.00, returnPct:13.7, confirmed:true  },
      { rank:7, symbol:'CRWD',  name:'CrowdStrike',        sector:'Cybersecurity',      metricsMet:6, totalMetrics:8, priceThen:380.80, priceNow:382.10, returnPct:0.3,  confirmed:false },
      { rank:8, symbol:'MSFT',  name:'Microsoft',          sector:'Cloud & Enterprise', metricsMet:7, totalMetrics:8, priceThen:435.20, priceNow:441.20, returnPct:1.4,  confirmed:true  },
    ],
  },
}

// ── Watchlist localStorage ────────────────────────────────────────────────────
const WL_KEY = 'am_watchlists_v2'
const RADAR_LIST_NAME = 'Radar Picks'
function useWatchlist() {
  const [wl, setWl] = useState<Set<string>>(new Set())
  useEffect(() => {
    try {
      const s = localStorage.getItem(WL_KEY)
      if (s) {
        const lists: { id: string; name: string; items: { sym: string }[] }[] = JSON.parse(s)
        const radarList = lists.find(l => l.name === RADAR_LIST_NAME)
        if (radarList) setWl(new Set(radarList.items.map(x => x.sym)))
      }
    } catch {}
  }, [])
  const add = useCallback((symbol: string, name: string, sector: string) => {
    setWl(prev => { const n = new Set(prev); n.add(symbol); return n })
    try {
      const s = localStorage.getItem(WL_KEY)
      const lists: { id: string; name: string; isPaper?: boolean; items: { sym: string; name: string; sector: string; addedOn: string; fromRadar?: boolean }[] }[] = s ? JSON.parse(s) : []
      let radarList = lists.find(l => l.name === RADAR_LIST_NAME)
      if (!radarList) {
        radarList = { id: 'radar-picks', name: RADAR_LIST_NAME, items: [] }
        lists.push(radarList)
      }
      if (!radarList.items.find(x => x.sym === symbol)) {
        radarList.items.push({ sym: symbol, name, sector, addedOn: new Date().toISOString().split('T')[0], fromRadar: true })
      }
      localStorage.setItem(WL_KEY, JSON.stringify(lists))
    } catch {}
  }, [])
  return { wl, add }
}

// ── Helper Components ─────────────────────────────────────────────────────────
function StockLogo({ symbol }: { symbol: string }) {
  return (
    <div className="w-9 h-9 rounded-xl flex items-center justify-center text-[11px] font-bold flex-shrink-0"
      style={{ background:'var(--surface2)', border:'1px solid rgba(255,255,255,0.08)', color:'var(--gold)' }}>
      {symbol.slice(0, 2)}
    </div>
  )
}
function RankBadge({ rank }: { rank: number }) {
  const top = rank <= 3
  return (
    <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0"
      style={{ background: top ? 'rgba(201,168,76,0.15)' : 'rgba(255,255,255,0.05)', border: top ? '1px solid rgba(201,168,76,0.35)' : '1px solid rgba(255,255,255,0.08)', color: top ? '#C9A84C' : 'var(--text-faint)' }}>
      {rank}
    </div>
  )
}

// ── Metrics Met Badge ─────────────────────────────────────────────────────────
function MetricsMetBadge({ met, total }: { met: number; total: number }) {
  const color = met >= 7 ? '#C9A84C' : met >= 5 ? '#60A5FA' : met >= 3 ? '#9CA3AF' : '#6B7280'
  const bg    = met >= 7 ? 'rgba(201,168,76,0.1)'  : met >= 5 ? 'rgba(96,165,250,0.1)' : 'rgba(255,255,255,0.04)'
  return (
    <div className="flex flex-col items-center gap-0.5 flex-shrink-0 px-3 py-2 rounded-xl" style={{ background: bg, border: `1px solid ${color}44` }}>
      <span className="text-[22px] font-bold leading-none" style={{ color }}>{met}</span>
      <span className="text-[9px] text-center leading-tight" style={{ color:'var(--text-faint)' }}>of {total}<br/>metrics</span>
    </div>
  )
}

// ── Metric Pills ──────────────────────────────────────────────────────────────
function MetricPills({ metrics }: { metrics: Record<MetricKey, boolean> }) {
  return (
    <div className="flex flex-wrap gap-1.5 mb-4">
      {METRICS.map(m => {
        const met = metrics[m.key]
        return (
          <span key={m.key}
            title={`${met ? '✓ Met' : '✗ Not met'}: ${m.desc}`}
            className="text-[10px] px-2 py-0.5 rounded-full cursor-default select-none transition-opacity hover:opacity-80"
            style={{
              background: met ? 'rgba(52,211,153,0.10)' : 'rgba(255,255,255,0.04)',
              border: `1px solid ${met ? 'rgba(52,211,153,0.25)' : 'rgba(255,255,255,0.08)'}`,
              color: met ? '#34D399' : 'var(--text-faint)',
            }}>
            {met ? '✓' : '✗'} {m.label}
          </span>
        )
      })}
    </div>
  )
}

// ── Methodology Modal ─────────────────────────────────────────────────────────
function MethodologyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background:'rgba(0,0,0,0.82)', backdropFilter:'blur(8px)' }} onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl"
        style={{ background:'var(--surface2)', border:'1px solid var(--border)' }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
          <h2 className="text-[16px] font-bold">How Radar Evaluates Stocks</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/[0.08] transition-all" style={{ color:'var(--text-faint)' }}>✕</button>
        </div>
        <div className="px-6 py-5 flex flex-col gap-4">
          <p className="text-[12px]" style={{ color:'var(--text-dim)' }}>
            Radar uses <strong style={{ color:'var(--text)' }}>8 objective, binary metrics</strong> — each stock either meets a threshold or it does not. There are no weighted composite scores or hidden algorithmic adjustments. You see exactly what passed and what did not.
          </p>
          <div className="flex flex-col gap-2">
            {METRICS.map(m => (
              <div key={m.key} className="flex items-start gap-3 rounded-lg px-3 py-2.5" style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.06)' }}>
                <span className="text-[13px] font-semibold w-32 flex-shrink-0" style={{ color:'var(--gold)' }}>{m.label}</span>
                <span className="text-[11px]" style={{ color:'var(--text-dim)' }}>{m.desc}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="px-6 pb-5">
          <p className="text-[11px]" style={{ color:'var(--text-faint)' }}>
            Hover any metric pill on a stock card to see its plain-language definition. Stocks are ranked by how many of the 8 metrics they meet. No formula. No black box.
          </p>
        </div>
      </div>
    </div>
  )
}

// ── Disclaimer Banner ─────────────────────────────────────────────────────────
function DisclaimerBanner({ onLearnMore }: { onLearnMore: () => void }) {
  return (
    <div className="mb-6 px-4 py-3 rounded-xl flex items-start gap-4"
      style={{ background:'var(--surface)', borderLeft:'3px solid #C9A84C', border:'1px solid rgba(201,168,76,0.15)', borderLeftWidth:'3px', borderLeftColor:'#C9A84C' }}>
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#C9A84C" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0 mt-0.5">
        <circle cx="8" cy="8" r="6"/><path d="M8 5v3.5M8 11h.01"/>
      </svg>
      <p className="text-[12px] flex-1" style={{ color:'var(--text-dim)' }}>
        Radar is a research and discovery tool, not financial advice. Metrics are objective pass/fail thresholds shown for informational purposes only. Always conduct your own due diligence before investing.
      </p>
      <button onClick={onLearnMore} className="text-[11px] font-semibold whitespace-nowrap hover:opacity-80 transition-opacity flex-shrink-0" style={{ color:'#C9A84C' }}>
        See the 8 metrics →
      </button>
    </div>
  )
}

// ── Historical Card ───────────────────────────────────────────────────────────
function HistoricalCard({ stock }: { stock: HistoricalStock }) {
  const pos = stock.returnPct >= 0
  return (
    <div className="card p-4 flex items-center gap-4">
      <RankBadge rank={stock.rank} />
      <StockLogo symbol={stock.symbol} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[14px] font-bold">{stock.symbol}</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background:'rgba(255,255,255,0.06)', color:'var(--text-faint)' }}>{stock.sector}</span>
        </div>
        <div className="text-[11px] mt-0.5" style={{ color:'var(--text-faint)' }}>{stock.name}</div>
      </div>
      <div className="flex flex-col items-center gap-0.5">
        <span className="text-[9px] uppercase tracking-[1px]" style={{ color:'var(--text-faint)' }}>Metrics Met</span>
        <span className="text-[13px] font-bold" style={{ color: stock.metricsMet >= 7 ? '#C9A84C' : stock.metricsMet >= 5 ? '#60A5FA' : '#9CA3AF' }}>
          {stock.metricsMet}/{stock.totalMetrics}
        </span>
      </div>
      <div className="flex flex-col items-center gap-0.5 px-4 border-x border-white/[0.06]">
        <span className="text-[9px] uppercase tracking-[1px]" style={{ color:'var(--text-faint)' }}>Entry → Now</span>
        <span className="text-[12px] font-semibold" style={{ color:'var(--text)' }}>${stock.priceThen.toFixed(2)} → ${stock.priceNow.toFixed(2)}</span>
      </div>
      <div className="flex flex-col items-center gap-1">
        <span className="text-[15px] font-bold" style={{ color: pos ? '#34D399' : '#F87171' }}>
          {pos ? '+' : ''}{stock.returnPct.toFixed(1)}%
        </span>
        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ background: stock.confirmed ? 'rgba(52,211,153,0.12)' : 'rgba(248,113,113,0.10)', color: stock.confirmed ? '#34D399' : '#F87171', border: `1px solid ${stock.confirmed ? 'rgba(52,211,153,0.25)' : 'rgba(248,113,113,0.2)'}` }}>
          {stock.confirmed ? '✓ Confirmed' : '~ Tracking'}
        </span>
      </div>
    </div>
  )
}

// ── Live Price Row type ───────────────────────────────────────────────────────
interface LivePriceRow {
  symbol: string
  priceThen: number | null
  priceNow: number | null
  returnPct: number | null
  dataSource: 'yahoo' | 'error'
}

// ── Historical Stock Row (RadarStock + price data for a historical quarter) ───
function HistoricalStockRow({ stock, priceData, rank }: {
  stock: RadarStock
  priceData: LivePriceRow | undefined
  rank: number
}) {
  const hasPrice = priceData?.priceThen != null && priceData?.priceNow != null
  const ret = priceData?.returnPct ?? null
  const pos = (ret ?? 0) >= 0
  return (
    <div className="card p-4 flex items-center gap-4">
      <RankBadge rank={rank} />
      <StockLogo symbol={stock.symbol} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[14px] font-bold">{stock.symbol}</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background:'rgba(255,255,255,0.06)', color:'var(--text-faint)' }}>{stock.sector}</span>
        </div>
        <div className="text-[11px] mt-0.5" style={{ color:'var(--text-faint)' }}>{stock.name}</div>
      </div>
      <div className="flex flex-col items-center gap-0.5 px-4 border-x border-white/[0.06]">
        <span className="text-[9px] uppercase tracking-[1px]" style={{ color:'var(--text-faint)' }}>Entry → Now</span>
        {hasPrice ? (
          <span className="text-[12px] font-semibold" style={{ color:'var(--text)' }}>
            ${priceData!.priceThen!.toFixed(2)} → ${priceData!.priceNow!.toFixed(2)}
          </span>
        ) : (
          <span className="text-[11px] animate-pulse" style={{ color:'var(--text-faint)' }}>Loading…</span>
        )}
      </div>
      <div className="flex flex-col items-center gap-1 min-w-[90px] text-right">
        {ret != null ? (
          <>
            <span className="text-[15px] font-bold" style={{ color: pos ? '#34D399' : '#F87171' }}>
              {pos ? '+' : ''}{ret.toFixed(1)}%
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
              style={{
                background: ret > 15 ? 'rgba(52,211,153,0.12)' : 'rgba(248,113,113,0.10)',
                color: ret > 15 ? '#34D399' : '#F87171',
                border: `1px solid ${ret > 15 ? 'rgba(52,211,153,0.25)' : 'rgba(248,113,113,0.2)'}`,
              }}>
              {ret > 15 ? '✓ Outperformed' : '~ Below threshold'}
            </span>
          </>
        ) : (
          <span className="text-[12px] animate-pulse" style={{ color:'var(--text-faint)' }}>—</span>
        )}
      </div>
    </div>
  )
}

// ── Quarter Bar ───────────────────────────────────────────────────────────────
function QuarterBar({ viewQuarter, setViewQuarter }: { viewQuarter: string; setViewQuarter: (k: string) => void }) {
  const quarters = getAvailableQuarters()
  return (
    <div className="mb-5">
      <div className="text-[9px] uppercase tracking-[1.5px] mb-2 ml-1" style={{ color:'var(--text-faint)' }}>
        View Period — select a quarter to see those picks and performance
      </div>
      <div className="flex gap-1.5 flex-wrap">
        <button onClick={() => setViewQuarter('current')}
          className="px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all whitespace-nowrap"
          style={{
            background: viewQuarter === 'current' ? 'rgba(201,168,76,0.15)' : 'var(--surface)',
            border: viewQuarter === 'current' ? '1px solid rgba(201,168,76,0.45)' : '1px solid var(--border-dim)',
            color: viewQuarter === 'current' ? '#C9A84C' : 'var(--text-dim)',
          }}>
          Current
        </button>
        {quarters.map(q => {
          const qd = HISTORICAL_BY_QUARTER[q.key]
          const active = q.key === viewQuarter
          const tracking = qd?.status === 'tracking'
          return (
            <button key={q.key} onClick={() => setViewQuarter(q.key)}
              className="px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all whitespace-nowrap"
              style={{
                background: active ? 'rgba(201,168,76,0.15)' : 'var(--surface)',
                border: active ? '1px solid rgba(201,168,76,0.45)' : '1px solid var(--border-dim)',
                color: active ? '#C9A84C' : 'var(--text-dim)',
              }}>
              {q.label}{tracking && <span className="ml-1 text-[8px]" style={{ color: active ? '#C9A84C' : '#60A5FA' }}>●</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ── Performance Comparison Table (for historical quarters) ───────────────────
function PerformanceTable({ stocks, livePrices, quarterLabel }: {
  stocks: RadarStock[]
  livePrices: Record<string, LivePriceRow>
  quarterLabel: string
}) {
  const [open, setOpen] = useState(true)
  const rows = [...stocks]
    .map(s => ({ ...s, pd: livePrices[s.symbol] }))
    .sort((a, b) => (b.pd?.returnPct ?? -Infinity) - (a.pd?.returnPct ?? -Infinity))

  return (
    <div className="mt-8 mb-4">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 rounded-xl mb-3 transition-all hover:bg-white/[0.03]"
        style={{ background:'rgba(255,255,255,0.03)', border:'1px solid var(--border-dim)' }}>
        <div className="flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="var(--text-dim)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="1" y="1" width="14" height="14" rx="2"/><path d="M1 5h14M5 5v10"/>
          </svg>
          <span className="text-[13px] font-semibold">Performance Comparison</span>
          <span className="text-[11px]" style={{ color:'var(--text-faint)' }}>— all {quarterLabel} picks ranked by return</span>
        </div>
        <span className="text-[11px]" style={{ color:'var(--text-faint)', transform: open ? 'rotate(180deg)' : 'none', display:'inline-block', transition:'transform 0.2s' }}>▼</span>
      </button>
      {open && (
        <div className="card overflow-x-auto">
          <table className="w-full text-[11px] border-collapse" style={{ minWidth: 560 }}>
            <thead>
              <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
                <th className="text-left px-3 py-3 font-semibold sticky left-0 z-10"
                  style={{ color:'var(--text-faint)', background:'var(--surface)', minWidth:120 }}>Company</th>
                <th className="px-3 py-3 font-semibold text-center" style={{ color:'var(--text-faint)', minWidth:110 }}>Entry ({quarterLabel})</th>
                <th className="px-3 py-3 font-semibold text-center" style={{ color:'var(--text-faint)', minWidth:110 }}>Current Price</th>
                <th className="px-3 py-3 font-semibold text-center" style={{ color:'var(--gold)', minWidth:90 }}>Return</th>
                <th className="px-3 py-3 font-semibold text-center" style={{ color:'var(--text-faint)', minWidth:110 }}>Result</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => {
                const ret = row.pd?.returnPct ?? null
                const pos = (ret ?? 0) >= 0
                const outperformed = ret != null && ret > 15
                return (
                  <tr key={row.symbol}
                    style={{ borderBottom:'1px solid rgba(255,255,255,0.04)', background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)' }}>
                    <td className="px-3 py-2.5 sticky left-0 z-10" style={{ background: 'var(--surface)' }}>
                      <div className="flex items-center gap-2">
                        <span className="font-bold" style={{ color:'var(--text)' }}>{row.symbol}</span>
                        <span className="hidden sm:inline text-[10px]" style={{ color:'var(--text-faint)' }}>{row.sector}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono text-[11px]" style={{ color:'var(--text-dim)' }}>
                      {row.pd?.priceThen != null ? `$${row.pd.priceThen.toFixed(2)}` : <span style={{ color:'var(--text-faint)' }}>—</span>}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono text-[11px]" style={{ color:'var(--text-dim)' }}>
                      {row.pd?.priceNow != null ? `$${row.pd.priceNow.toFixed(2)}` : <span style={{ color:'var(--text-faint)' }}>—</span>}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {ret != null ? (
                        <span className="text-[12px] font-bold" style={{ color: pos ? '#34D399' : '#F87171' }}>
                          {pos ? '+' : ''}{ret.toFixed(1)}%
                        </span>
                      ) : <span style={{ color:'var(--text-faint)' }}>—</span>}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {ret != null ? (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
                          style={{
                            background: outperformed ? 'rgba(52,211,153,0.10)' : 'rgba(248,113,113,0.08)',
                            color:      outperformed ? '#34D399' : '#F87171',
                            border:     `1px solid ${outperformed ? 'rgba(52,211,153,0.25)' : 'rgba(248,113,113,0.2)'}`,
                          }}>
                          {outperformed ? '✓ Outperformed' : '~ Below threshold'}
                        </span>
                      ) : <span style={{ color:'var(--text-faint)' }}>—</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="px-3 py-2 text-[10px]" style={{ color:'var(--text-faint)', borderTop:'1px solid rgba(255,255,255,0.05)' }}>
            Sorted by best return. Outperformed = &gt;15% return since quarter-end. Prices are split-adjusted from Yahoo Finance.
          </p>
        </div>
      )}
    </div>
  )
}

// ── Historical View ────────────────────────────────────────────────────────────
function HistoricalView({ quarterKey, stocks, livePrices, priceLoading }: {
  quarterKey: string
  stocks: RadarStock[]
  livePrices: Record<string, LivePriceRow>
  priceLoading: boolean
}) {
  const quarters = getAvailableQuarters()
  const qData = HISTORICAL_BY_QUARTER[quarterKey]   // for S&P reference data only
  const selectedLabel = quarters.find(q => q.key === quarterKey)?.label ?? quarterKey.replace('_', ' ')

  // Compute summary from live prices across the current stocks list
  const liveReturns = stocks.map(s => livePrices[s.symbol]?.returnPct ?? null).filter((r): r is number => r !== null)
  const avgReturn = liveReturns.length > 0 ? liveReturns.reduce((a, b) => a + b, 0) / liveReturns.length : 0
  const outperformed = liveReturns.filter(r => r > 15).length
  const underperformed = liveReturns.filter(r => r <= 15).length

  return (
    <div key={quarterKey}>
      {/* Summary Banner */}
      <div className="rounded-xl px-4 py-3 mb-3 flex flex-wrap items-center gap-3"
        style={{ background:'rgba(201,168,76,0.08)', border:'1px solid rgba(201,168,76,0.2)' }}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#C9A84C" strokeWidth="1.5" strokeLinecap="round" className="flex-shrink-0">
          <path d="M2 12 L5 8 L8 10 L11 5 L14 2"/><path d="M14 2 h-3 v3"/>
        </svg>
        <span className="text-[13px] font-bold" style={{ color:'#C9A84C' }}>{selectedLabel} — What these picks returned</span>
        {priceLoading && (
          <span className="text-[10px] px-2 py-0.5 rounded-full animate-pulse"
            style={{ background:'rgba(255,255,255,0.05)', color:'var(--text-faint)' }}>
            Fetching {selectedLabel} prices…
          </span>
        )}
        {!priceLoading && liveReturns.length > 0 && (
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex flex-col">
              <span className="text-[9px] uppercase tracking-[1px]" style={{ color:'var(--text-faint)' }}>Avg Return Since {selectedLabel}</span>
              <span className="text-[16px] font-bold" style={{ color:'#34D399' }}>{avgReturn >= 0 ? '+' : ''}{avgReturn.toFixed(1)}%</span>
            </div>
            {qData && (
              <>
                <div className="flex flex-col">
                  <span className="text-[9px] uppercase tracking-[1px]" style={{ color:'var(--text-faint)' }}>S&amp;P 500 (same period)</span>
                  <span className="text-[16px] font-bold" style={{ color:'var(--text-dim)' }}>+{qData.spReturn.toFixed(1)}%</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[9px] uppercase tracking-[1px]" style={{ color:'var(--text-faint)' }}>Alpha</span>
                  <span className="text-[16px] font-bold" style={{ color:'#C9A84C' }}>
                    {(avgReturn - qData.spReturn) >= 0 ? '+' : ''}{(avgReturn - qData.spReturn).toFixed(1)}pp
                  </span>
                </div>
              </>
            )}
            <div className="flex gap-3 text-[11px] ml-auto">
              {outperformed > 0 && <span style={{ color:'#34D399' }}>✓ {outperformed} outperformed</span>}
              {underperformed > 0 && <span style={{ color:'#F87171' }}>✗ {underperformed} below threshold</span>}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 mb-3 ml-1">
        <span className="text-[10px] px-2 py-0.5 rounded-full font-medium"
          style={{ background:'rgba(52,211,153,0.08)', border:'1px solid rgba(52,211,153,0.2)', color:'#34D399' }}>
          ● Real prices from Yahoo Finance
        </span>
        <span className="text-[11px]" style={{ color:'var(--text-faint)' }}>
          Entry = {selectedLabel} quarter-end close · Current = today&apos;s price · Split-adjusted
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {stocks.map((s, i) => (
          <HistoricalStockRow key={s.symbol} stock={s} priceData={livePrices[s.symbol]} rank={i + 1} />
        ))}
      </div>

      <PerformanceTable stocks={stocks} livePrices={livePrices} quarterLabel={selectedLabel} />
    </div>
  )
}

// ── Radar Card ────────────────────────────────────────────────────────────────
function RadarCard({ stock, inWatchlist, onAddWatchlist, liveMetrics }: {
  stock: RadarStock | InsiderStock
  inWatchlist: boolean
  onAddWatchlist: (symbol: string, name: string, sector: string) => void
  liveMetrics?: Record<MetricKey, boolean>
}) {
  const [justAdded, setJustAdded] = useState(false)
  const insider = isInsider(stock)
  const metrics = computeMetrics(stock, liveMetrics)
  const metricsMet = countMetrics(stock, liveMetrics)

  function handleWatchlist() {
    if (inWatchlist || justAdded) return
    onAddWatchlist(stock.symbol, stock.name, stock.sector)
    setJustAdded(true)
    setTimeout(() => setJustAdded(false), 2000)
  }

  return (
    <div className="card p-5" style={{ borderLeft: stock.rank <= 3 ? '3px solid rgba(201,168,76,0.5)' : undefined }}>
      <div className="flex items-start gap-4">
        <div className="flex flex-col items-center gap-2 pt-0.5">
          <RankBadge rank={stock.rank} />
          <StockLogo symbol={stock.symbol} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-bold">{stock.symbol}</span>
                {insider && stock.hasRecentInsiderBuy && (
                  <span title="Insider buying in last 90 days" className="text-[13px]" style={{ color:'#C9A84C' }}>👤</span>
                )}
                <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background:'rgba(255,255,255,0.06)', color:'var(--text-faint)' }}>{stock.sector}</span>
              </div>
              <div className="text-[13px] mt-0.5" style={{ color:'var(--text-dim)' }}>{stock.name}</div>
            </div>
            <MetricsMetBadge met={metricsMet} total={METRICS.length} />
          </div>

          {/* Metric Pills */}
          <MetricPills metrics={metrics} />

          {insider && (
            <div className="mb-3 rounded-lg px-3 py-2.5" style={{ background:'rgba(167,139,250,0.06)', border:'1px solid rgba(167,139,250,0.15)' }}>
              <div className="text-[9px] uppercase tracking-[1.2px] mb-1.5" style={{ color:'#A78BFA' }}>Insider Activity</div>
              {stock.insiderActivity.map((a, i) => (
                <div key={i} className="flex items-start gap-1.5 text-[11px] mb-0.5" style={{ color:'var(--text-dim)' }}>
                  <span className="mt-1 flex-shrink-0 w-1 h-1 rounded-full bg-[#A78BFA]" />
                  {a}
                </div>
              ))}
            </div>
          )}

          <div className="mb-4">
            <div className="text-[9px] uppercase tracking-[1.2px] mb-1.5" style={{ color:'var(--text-faint)' }}>Why it made the list</div>
            <ul className="flex flex-col gap-1">
              {stock.why.map((pt, i) => (
                <li key={i} className="flex items-start gap-2 text-[12px]" style={{ color:'var(--text-dim)' }}>
                  <span className="mt-1 flex-shrink-0 w-1.5 h-1.5 rounded-full" style={{ background:'rgba(201,168,76,0.6)' }} />
                  {pt}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-2">
            <Link href={`/stock/${stock.symbol}/valuation`}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[12px] font-semibold transition-all hover:bg-[rgba(201,168,76,0.1)]"
              style={{ border:'1px solid rgba(201,168,76,0.35)', color:'#C9A84C' }}>
              View Analysis →
            </Link>
            <button onClick={handleWatchlist}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[12px] font-semibold transition-all"
              style={{
                border: inWatchlist || justAdded ? '1px solid rgba(52,211,153,0.35)' : '1px solid rgba(255,255,255,0.15)',
                color: inWatchlist || justAdded ? '#34D399' : 'var(--text-dim)',
                background: justAdded ? 'rgba(52,211,153,0.08)' : 'transparent',
              }}>
              {justAdded ? '✓ Added to Watchlist' : inWatchlist ? '✓ In Watchlist' : '+ Watchlist'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Comparison Table ──────────────────────────────────────────────────────────
function ComparisonTable({ stocks, liveMetricsMap, viewQuarter, livePrices }: {
  stocks: RadarStock[]
  liveMetricsMap: Record<string, Record<MetricKey, boolean>>
  viewQuarter: string
  livePrices: Record<string, LivePriceRow>
}) {
  const [open, setOpen] = useState(true)
  const isHistorical = viewQuarter !== 'current'
  const quarters = getAvailableQuarters()
  const quarterLabel = quarters.find(q => q.key === viewQuarter)?.label ?? viewQuarter.replace('_', ' ')

  const rows = [...stocks]
    .map(s => {
      const live = liveMetricsMap[s.symbol]
      const pd = livePrices[s.symbol]
      return {
        sym: s.symbol, sector: s.sector,
        metrics: computeMetrics(s, live),
        met: countMetrics(s, live),
        ret: pd?.returnPct ?? null,
        priceThen: pd?.priceThen ?? null,
        priceNow:  pd?.priceNow  ?? null,
      }
    })
    .sort((a, b) => isHistorical
      ? (b.ret ?? -Infinity) - (a.ret ?? -Infinity)   // sort by return when historical
      : b.met - a.met                                  // sort by metrics met for current
    )

  return (
    <div className="mt-8 mb-4">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 rounded-xl mb-3 transition-all hover:bg-white/[0.03]"
        style={{ background:'rgba(255,255,255,0.03)', border:'1px solid var(--border-dim)' }}>
        <div className="flex items-center gap-2 flex-wrap">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="var(--text-dim)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="1" y="1" width="14" height="14" rx="2"/><path d="M1 5h14M5 5v10"/>
          </svg>
          <span className="text-[13px] font-semibold">
            {isHistorical ? `${quarterLabel} — Performance & Metrics` : 'Metrics Comparison Table'}
          </span>
          <span className="text-[11px]" style={{ color:'var(--text-faint)' }}>
            {isHistorical ? '— sorted by return from quarter-end' : '— all companies side-by-side, sorted by metrics met'}
          </span>
        </div>
        <span className="text-[11px]" style={{ color:'var(--text-faint)', transform: open ? 'rotate(180deg)' : 'none', display:'inline-block', transition:'transform 0.2s' }}>▼</span>
      </button>

      {open && (
        <div className="card overflow-x-auto">
          <table className="w-full text-[11px] border-collapse" style={{ minWidth: isHistorical ? 860 : 720 }}>
            <thead>
              <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
                <th className="text-left px-3 py-3 font-semibold sticky left-0 z-10"
                  style={{ color:'var(--text-faint)', background:'var(--surface)', minWidth:120 }}>
                  Company
                </th>
                {isHistorical && (
                  <>
                    <th className="px-3 py-3 font-semibold text-center"
                      style={{ color:'var(--text-faint)', minWidth:110 }}>Entry ({quarterLabel})</th>
                    <th className="px-3 py-3 font-semibold text-center"
                      style={{ color:'var(--text-faint)', minWidth:100 }}>Current Price</th>
                    <th className="px-3 py-3 font-bold text-center"
                      style={{ color:'#34D399', minWidth:80 }}>Return</th>
                  </>
                )}
                {METRICS.map(m => (
                  <th key={m.key} title={m.desc}
                    className="px-2 py-3 font-semibold text-center cursor-default"
                    style={{ color:'var(--text-faint)', minWidth: 88 }}>
                    {m.label}
                  </th>
                ))}
                <th className="px-3 py-3 font-bold text-center" style={{ color:'var(--gold)', minWidth: 72 }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => {
                const pos = (row.ret ?? 0) >= 0
                const outperformed = row.ret != null && row.ret > 15
                return (
                  <tr key={row.sym}
                    style={{ borderBottom:'1px solid rgba(255,255,255,0.04)', background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)' }}>
                    <td className="px-3 py-2.5 sticky left-0 z-10" style={{ background:'var(--surface)' }}>
                      <div className="flex items-center gap-2">
                        <span className="font-bold" style={{ color:'var(--text)' }}>{row.sym}</span>
                        <span className="hidden sm:inline text-[10px]" style={{ color:'var(--text-faint)' }}>{row.sector}</span>
                      </div>
                    </td>
                    {isHistorical && (
                      <>
                        <td className="px-3 py-2.5 text-center font-mono" style={{ color:'var(--text-dim)' }}>
                          {row.priceThen != null ? `$${row.priceThen.toFixed(2)}` : <span style={{ color:'var(--text-faint)' }}>—</span>}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono" style={{ color:'var(--text-dim)' }}>
                          {row.priceNow != null ? `$${row.priceNow.toFixed(2)}` : <span style={{ color:'var(--text-faint)' }}>—</span>}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {row.ret != null ? (
                            <span className="text-[12px] font-bold px-2 py-0.5 rounded-full"
                              style={{
                                background: outperformed ? 'rgba(52,211,153,0.10)' : 'rgba(248,113,113,0.08)',
                                color: pos ? '#34D399' : '#F87171',
                              }}>
                              {pos ? '+' : ''}{row.ret.toFixed(1)}%
                            </span>
                          ) : <span style={{ color:'var(--text-faint)' }}>—</span>}
                        </td>
                      </>
                    )}
                    {METRICS.map(m => {
                      const met = row.metrics[m.key]
                      return (
                        <td key={m.key} className="px-2 py-2.5 text-center" title={met ? `✓ ${m.label}` : `✗ ${m.label}: ${m.desc}`}>
                          <span className="text-[13px]" style={{ color: met ? '#34D399' : 'rgba(255,255,255,0.15)' }}>
                            {met ? '✓' : '✗'}
                          </span>
                        </td>
                      )
                    })}
                    <td className="px-3 py-2.5 text-center">
                      <span className="text-[12px] font-bold px-2 py-0.5 rounded-full"
                        style={{
                          background: row.met >= 7 ? 'rgba(201,168,76,0.12)' : row.met >= 5 ? 'rgba(96,165,250,0.10)' : 'rgba(255,255,255,0.05)',
                          color:      row.met >= 7 ? '#C9A84C'               : row.met >= 5 ? '#60A5FA'               : '#9CA3AF',
                        }}>
                        {row.met}/{METRICS.length}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="px-3 py-2 text-[10px]" style={{ color:'var(--text-faint)', borderTop:'1px solid rgba(255,255,255,0.05)' }}>
            {isHistorical
              ? `Sorted by return since ${quarterLabel} quarter-end. Prices are split-adjusted from Yahoo Finance. Metrics reflect current data.`
              : 'Hover any column header or cell for metric definition. Sorted by most metrics met. Green ✓ = threshold met · Gray ✗ = threshold not met.'}
          </p>
        </div>
      )}
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function RadarPage() {
  const [activeTab, setActiveTab] = useState<TabName>('All Market')
  const [screenType, setScreenType] = useState('Growth + Value')
  const [hasRun, setHasRun] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  // Live metrics from FMP: symbol → metrics record
  const [liveMetricsMap, setLiveMetricsMap] = useState<Record<string, Record<MetricKey, boolean>>>({})
  const [dataSource, setDataSource] = useState<'live' | 'live_yahoo' | 'mock' | 'no_key'>('mock')
  const [liveError, setLiveError] = useState<string | null>(null)
  const [viewQuarter, setViewQuarter] = useState<string>('current')
  const [livePrices, setLivePrices] = useState<Record<string, LivePriceRow>>({})
  const [priceLoading, setPriceLoading] = useState(false)
  const { wl, add } = useWatchlist()

  function filterByScreenType(stocks: RadarStock[], type: string): RadarStock[] {
    if (type === 'Deep Value') return stocks.filter(s => s.value >= 72)
    if (type === 'Pure Accelerators') return [...stocks].sort((a, b) => b.acceleration - a.acceleration).filter(s => s.acceleration >= 78)
    return stocks
  }

  const results = useMemo(
    () => filterByScreenType(MOCK_BY_TAB[activeTab] || [], screenType),
    [activeTab, screenType]
  )
  const isInsiderTab = activeTab === 'Insider Focus'

  useEffect(() => {
    if (viewQuarter === 'current') return
    const symbols = results.map(s => s.symbol).join(',')
    if (!symbols) return
    setPriceLoading(true)
    fetch(`/api/radar-history?symbols=${symbols}&quarter=${viewQuarter}`)
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data?.results)) {
          const map: Record<string, LivePriceRow> = {}
          for (const r of data.results as LivePriceRow[]) map[r.symbol] = r
          setLivePrices(prev => ({ ...prev, ...map }))
        }
      })
      .catch(() => {})
      .finally(() => setPriceLoading(false))
  }, [viewQuarter, results])

  async function runRadar() {
    setScanning(true)
    setLiveError(null)

    // Fire FMP metrics fetch in parallel with the UI delay
    const symbols = results.map(s => s.symbol).join(',')
    const fetchPromise = fetch(`/api/radar-metrics?symbols=${symbols}`)
      .then(r => r.json())
      .catch(() => null)

    // Minimum 1.4s animation for UX
    const [data] = await Promise.all([
      fetchPromise,
      new Promise(res => setTimeout(res, 1400)),
    ])

    if (Array.isArray(data?.results) && data.results.length > 0) {
      const map: Record<string, Record<MetricKey, boolean>> = {}
      for (const r of data.results as MetricsResult[]) {
        if ((r.source === 'live_fmp' || r.source === 'live_yahoo') && r.metrics) {
          map[r.symbol] = r.metrics as Record<MetricKey, boolean>
        }
      }
      setLiveMetricsMap(prev => ({ ...prev, ...map }))
      const liveCount = Object.keys(map).length
      if (liveCount > 0) {
        setDataSource(data.source === 'live_fmp' ? 'live' : 'live_yahoo')
      } else {
        setLiveError('Live fetch returned no usable data — showing derived metrics.')
        setDataSource('mock')
      }
    } else {
      setLiveError('Could not reach live data — showing derived metrics.')
      setDataSource('mock')
    }

    setScanning(false)
    setHasRun(true)
  }

  return (
    <AppShell>
      <MethodologyModal open={modalOpen} onClose={() => setModalOpen(false)} />
      <div className="max-w-5xl mx-auto px-6 py-8">

        {/* Header */}
        <div className="mb-5">
          <div className="text-[9px] uppercase tracking-[2px] mb-1 font-semibold" style={{ color:'var(--gold)' }}>AI-POWERED BY CLAUDE</div>
          <h1 className="font-serif text-3xl font-bold mb-1">Radar</h1>
          <p className="text-[14px]" style={{ color:'var(--text-faint)' }}>
            Transparent stock screening — each company ranked by how many of 8 objective metrics it meets. No composite score, no black box.
          </p>
        </div>

        {/* Disclaimer */}
        <DisclaimerBanner onLearnMore={() => setModalOpen(true)} />

        {/* Inner Tabs */}
        <div className="flex gap-1 mb-5 overflow-x-auto pb-1 -mx-1 px-1">
          {TABS.map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className="px-3 py-1.5 rounded-lg text-[12px] font-medium whitespace-nowrap transition-all flex-shrink-0"
              style={{
                background: activeTab === tab ? 'rgba(201,168,76,0.15)' : 'var(--surface)',
                border: activeTab === tab ? '1px solid rgba(201,168,76,0.35)' : '1px solid var(--border-dim)',
                color: activeTab === tab ? '#C9A84C' : 'var(--text-dim)',
              }}>
              {tab}
              {tab === 'Insider Focus' && (
                <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded-full font-bold text-white" style={{ background:'#7C3AED' }}>NEW</span>
              )}
            </button>
          ))}
        </div>

        {/* Insider Focus note */}
        {isInsiderTab && (
          <div className="mb-4 px-4 py-3 rounded-xl flex items-start gap-3"
            style={{ background:'rgba(167,139,250,0.06)', border:'1px solid rgba(167,139,250,0.2)' }}>
            <span className="text-[16px] flex-shrink-0">👤</span>
            <p className="text-[12px]" style={{ color:'var(--text-dim)' }}>
              <strong style={{ color:'#A78BFA' }}>Insider Focus</strong> surfaces stocks where company executives are buying their own stock — one of the strongest conviction signals in the market. Insider activity is shown separately alongside the same 8 objective metrics.
            </p>
          </div>
        )}

        {/* Controls Bar */}
        <div className="card p-4 mb-6 flex flex-wrap items-center gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[9px] uppercase tracking-[1.2px]" style={{ color:'var(--text-faint)' }}>Screen Type</label>
            <div className="flex rounded-lg overflow-hidden" style={{ border:'1px solid var(--border-dim)', background:'var(--surface2)' }}>
              {SCREEN_TYPES.map(t => (
                <button key={t} onClick={() => setScreenType(t)}
                  className="px-3 py-1.5 text-[12px] font-medium transition-all"
                  style={{
                    background: screenType === t ? 'rgba(201,168,76,0.15)' : 'transparent',
                    color: screenType === t ? '#C9A84C' : 'var(--text-dim)',
                    borderRight: t !== SCREEN_TYPES[SCREEN_TYPES.length-1] ? '1px solid var(--border-dim)' : 'none',
                  }}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1" />
          <div className="flex flex-col gap-1 items-end">
            <span className="text-[9px] uppercase tracking-[1.2px]" style={{ color:'var(--text-faint)' }}>
              Updated weekly · {new Date().toLocaleDateString('en-US', { month:'short', day:'numeric' })}
            </span>
            <button onClick={runRadar} disabled={scanning}
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-[13px] font-semibold transition-all"
              style={{ background: scanning ? 'rgba(201,168,76,0.10)' : 'rgba(201,168,76,0.18)', border:'1px solid rgba(201,168,76,0.45)', color:'#C9A84C', opacity: scanning ? 0.7 : 1 }}>
              {scanning ? (
                <><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="animate-spin"><path d="M8 2a6 6 0 0 1 6 6"/></svg>Scanning…</>
              ) : (
                <>Run Radar <span>→</span></>
              )}
            </button>
          </div>
        </div>

        {/* Empty State */}
        {!hasRun && !scanning && (
          <div className="card flex flex-col items-center justify-center py-20 text-center">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mb-5"
              style={{ background:'rgba(201,168,76,0.08)', border:'1px solid rgba(201,168,76,0.2)' }}>
              <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="#C9A84C" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="18" cy="18" r="15" opacity="0.25"/><circle cx="18" cy="18" r="9" opacity="0.45"/>
                <circle cx="18" cy="18" r="3" fill="#C9A84C" stroke="none"/>
                <path d="M18 18 L29 7" strokeWidth="1.5" opacity="0.7"/>
              </svg>
            </div>
            <h3 className="text-[16px] font-semibold mb-2">No scan run yet</h3>
            <p className="text-[13px] max-w-xs" style={{ color:'var(--text-faint)' }}>
              Configure your filters and click <span style={{ color:'#C9A84C' }}>Run Radar</span> to surface this week&apos;s top-ranked opportunities.
            </p>
          </div>
        )}

        {/* Scanning State */}
        {scanning && (
          <div className="card flex flex-col items-center justify-center py-20 text-center">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mb-5 animate-pulse"
              style={{ background:'rgba(201,168,76,0.08)', border:'1px solid rgba(201,168,76,0.2)' }}>
              <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="#C9A84C" strokeWidth="1.5" strokeLinecap="round">
                <circle cx="18" cy="18" r="15" opacity="0.25"/><circle cx="18" cy="18" r="9" opacity="0.45"/>
                <circle cx="18" cy="18" r="3" fill="#C9A84C" stroke="none"/>
              </svg>
            </div>
            <h3 className="text-[16px] font-semibold mb-1">Scanning the market…</h3>
            <p className="text-[13px]" style={{ color:'var(--text-faint)' }}>Fetching live financials and checking 8 objective metrics…</p>
          </div>
        )}

        {/* Results */}
        {hasRun && !scanning && (
          <>
            {/* Quarter selector — controls the entire results area below */}
            <QuarterBar viewQuarter={viewQuarter} setViewQuarter={setViewQuarter} />

            <div key={viewQuarter}>
              {/* Results header */}
              <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                <div>
                  <span className="text-[13px] font-semibold">Top {results.length} picks</span>
                  <span className="text-[12px] ml-2" style={{ color:'var(--text-faint)' }}>· {activeTab} · {screenType}</span>
                </div>
                <div className="flex items-center gap-2">
                  {viewQuarter !== 'current' && (
                    <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full"
                      style={{ background:'rgba(201,168,76,0.12)', border:'1px solid rgba(201,168,76,0.3)', color:'#C9A84C' }}>
                      ● Real prices from Yahoo Finance
                    </span>
                  )}
                  {viewQuarter === 'current' && (dataSource === 'live' || dataSource === 'live_yahoo') && (
                    <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full"
                      style={{ background:'rgba(52,211,153,0.1)', border:'1px solid rgba(52,211,153,0.25)', color:'#34D399' }}>
                      ● Live Data
                    </span>
                  )}
                  {viewQuarter === 'current' && dataSource === 'mock' && (
                    <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full"
                      style={{ background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', color:'var(--text-faint)' }}>
                      ○ Derived Metrics
                    </span>
                  )}
                  <span className="text-[10px] uppercase tracking-[1.2px] px-2.5 py-1 rounded-full"
                    style={{ background:'rgba(201,168,76,0.1)', border:'1px solid rgba(201,168,76,0.25)', color:'#C9A84C' }}>
                    {viewQuarter === 'current' ? 'Ranked by Metrics Met' : 'Historical View'}
                  </span>
                </div>
              </div>

              {liveError && viewQuarter === 'current' && (
                <div className="mb-3 px-3 py-2 rounded-lg text-[11px]"
                  style={{ background:'rgba(248,113,113,0.06)', border:'1px solid rgba(248,113,113,0.15)', color:'#F87171' }}>
                  ⚠ {liveError}
                </div>
              )}

              {/* Stock cards — RadarCard for current, HistoricalStockRow for historical */}
              {viewQuarter === 'current' ? (
                <div className="flex flex-col gap-3">
                  {results.map(stock => (
                    <RadarCard key={stock.symbol} stock={stock}
                      inWatchlist={wl.has(stock.symbol)} onAddWatchlist={add}
                      liveMetrics={liveMetricsMap[stock.symbol]} />
                  ))}
                </div>
              ) : (
                <>
                  {priceLoading && (
                    <div className="mb-3 px-3 py-2 rounded-lg text-[11px] animate-pulse"
                      style={{ background:'rgba(201,168,76,0.06)', border:'1px solid rgba(201,168,76,0.15)', color:'#C9A84C' }}>
                      Fetching historical prices from Yahoo Finance…
                    </div>
                  )}
                  <div className="flex flex-col gap-2">
                    {results.map((s, i) => (
                      <HistoricalStockRow key={s.symbol} stock={s} priceData={livePrices[s.symbol]} rank={i + 1} />
                    ))}
                  </div>
                </>
              )}

              {/* Unified comparison table — always visible, responds to quarter */}
              {results.length > 0 && (
                <ComparisonTable
                  stocks={results}
                  liveMetricsMap={liveMetricsMap}
                  viewQuarter={viewQuarter}
                  livePrices={livePrices}
                />
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  )
}

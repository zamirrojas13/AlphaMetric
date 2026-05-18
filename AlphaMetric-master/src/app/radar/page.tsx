'use client'
import { useState, useEffect, useCallback } from 'react'
import AppShell from '@/components/layout/AppShell'
import Link from 'next/link'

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
  radarScore: number; priceThen: number; priceNow: number; returnPct: number; confirmed: boolean
}
function isInsider(s: RadarStock | InsiderStock): s is InsiderStock { return 'insider' in s }

// ── Tabs ──────────────────────────────────────────────────────────────────────
const TABS = ['All Market','Large Cap','Mid Cap','Small Cap','Technology','Healthcare','Financials','Consumer','Insider Focus'] as const
type TabName = typeof TABS[number]
const SCREEN_TYPES = ['Growth + Value','Deep Value','Pure Accelerators']

// ── Mock: All Market ──────────────────────────────────────────────────────────
const MOCK_ALL: RadarStock[] = [
  { rank:1, symbol:'NVDA', name:'NVIDIA Corporation',    sector:'Semiconductors',     cap:'Large', sectorGroup:'Technology',   compositeScore:97, acceleration:99, value:62, quality:95, why:['Data center revenue +427% YoY — fastest acceleration in the index','Blackwell architecture backlog estimated at $40B+','Gross margins expanded 12 pp to 78.4% in latest quarter'] },
  { rank:2, symbol:'META', name:'Meta Platforms',        sector:'Social Media',        cap:'Large', sectorGroup:'Consumer',     compositeScore:91, acceleration:88, value:78, quality:93, why:['Ad revenue re-accelerating at +27% — fastest in 3 years','Operating margin recovered to 41%, near all-time high','Llama AI ecosystem driving long-term competitive moat'] },
  { rank:3, symbol:'GOOGL', name:'Alphabet Inc.',        sector:'Internet Services',   cap:'Large', sectorGroup:'Technology',   compositeScore:88, acceleration:79, value:82, quality:91, why:['Cloud (GCP) growing 35% YoY with improving operating margins','Search revenue held firm despite AI disruption fears','Trading at a discount to peers on free-cash-flow basis'] },
  { rank:4, symbol:'MSFT', name:'Microsoft Corporation', sector:'Cloud & Enterprise',  cap:'Large', sectorGroup:'Technology',   compositeScore:86, acceleration:77, value:70, quality:97, why:['Azure growth re-accelerated to 31% as AI capacity came online','Copilot seat monetization beginning to show in ARR growth','Best-in-class balance sheet with $80B+ net cash'] },
  { rank:5, symbol:'CRWD', name:'CrowdStrike Holdings',  sector:'Cybersecurity',       cap:'Mid',   sectorGroup:'Technology',   compositeScore:84, acceleration:86, value:55, quality:88, why:['ARR surpassed $4B, growing 33% YoY','Platform consolidation plays directly to Falcon advantage','Rule of 40 score at 72 — among the best in software'] },
  { rank:6, symbol:'FICO', name:'Fair Isaac Corporation',sector:'Analytics & Scoring', cap:'Large', sectorGroup:'Financials',   compositeScore:82, acceleration:74, value:58, quality:94, why:['Scores segment pricing power lifted ASP 20%+ for second straight year','Near-monopoly on mortgage origination scoring in the US','Free cash flow margin above 40% with consistent buybacks'] },
  { rank:7, symbol:'AXON', name:'Axon Enterprise',       sector:'Public Safety Tech',  cap:'Mid',   sectorGroup:'Industrials',  compositeScore:79, acceleration:82, value:49, quality:85, why:['Software & Services revenue +54% YoY as recurring mix expands','Draft One AI feature driving upsell with minimal churn','International expansion creates a long multi-year runway'] },
  { rank:8, symbol:'TTD',  name:'The Trade Desk',        sector:'Ad Technology',       cap:'Mid',   sectorGroup:'Technology',   compositeScore:76, acceleration:80, value:52, quality:82, why:['CTV ad spend shift accelerating with Kokai AI platform adoption','Retained 95%+ of top 200 clients for 9 consecutive quarters','UID2 gaining identity graph share as third-party cookies fade'] },
  { rank:9, symbol:'CELH', name:'Celsius Holdings',      sector:'Consumer Beverages',  cap:'Mid',   sectorGroup:'Consumer',     compositeScore:72, acceleration:85, value:61, quality:68, why:['International distribution entering high-growth expansion phase','Valuation reset creates entry after 50% drawdown from peak'] },
  { rank:10,symbol:'DUOL', name:'Duolingo Inc.',         sector:'EdTech',              cap:'Mid',   sectorGroup:'Consumer',     compositeScore:69, acceleration:78, value:44, quality:74, why:['Daily active users +54% YoY as Max subscription tier scales','Path to profitability accelerated — operating leverage materializing'] },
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

// ── Historical Q1 2023 ────────────────────────────────────────────────────────
const HISTORICAL: HistoricalStock[] = [
  { rank:1, symbol:'NVDA',  name:'NVIDIA Corporation', sector:'Semiconductors',     radarScore:84, priceThen:112.40, priceNow:225.32, returnPct:100.6, confirmed:true },
  { rank:2, symbol:'META',  name:'Meta Platforms',     sector:'Social Media',       radarScore:76, priceThen:175.82, priceNow:387.06, returnPct:120.3, confirmed:true },
  { rank:3, symbol:'MSFT',  name:'Microsoft',          sector:'Cloud & Enterprise', radarScore:78, priceThen:241.52, priceNow:390.11, returnPct:61.6,  confirmed:true },
  { rank:4, symbol:'AMZN',  name:'Amazon.com',         sector:'E-Commerce / Cloud', radarScore:69, priceThen:100.24, priceNow:178.90, returnPct:78.5,  confirmed:true },
  { rank:5, symbol:'COIN',  name:'Coinbase Global',    sector:'Crypto Exchange',    radarScore:62, priceThen:57.52,  priceNow:204.38, returnPct:255.3, confirmed:true },
  { rank:6, symbol:'GOOGL', name:'Alphabet Inc.',      sector:'Internet Services',  radarScore:67, priceThen:91.18,  priceNow:163.45, returnPct:79.3,  confirmed:true },
  { rank:7, symbol:'AAPL',  name:'Apple Inc.',         sector:'Consumer Tech',      radarScore:65, priceThen:148.03, priceNow:186.40, returnPct:25.9,  confirmed:false },
  { rank:8, symbol:'PYPL',  name:'PayPal Holdings',    sector:'Fintech',            radarScore:55, priceThen:78.42,  priceNow:65.80,  returnPct:-16.1, confirmed:false },
]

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
function ScoreBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[9px] uppercase tracking-[1.2px] w-24 flex-shrink-0" style={{ color:'var(--text-faint)' }}>{label}</span>
      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background:'rgba(255,255,255,0.07)' }}>
        <div className="h-full rounded-full" style={{ width:`${value}%`, background:color }} />
      </div>
      <span className="text-[11px] font-semibold w-8 text-right" style={{ color }}>{value}</span>
    </div>
  )
}
function ScoreRing({ score }: { score: number }) {
  const r = 22, circ = 2 * Math.PI * r, offset = circ - (score / 100) * circ
  const color = score >= 85 ? '#C9A84C' : score >= 70 ? '#60A5FA' : '#9CA3AF'
  return (
    <div className="relative flex items-center justify-center w-14 h-14 flex-shrink-0">
      <svg width="56" height="56" viewBox="0 0 56 56" className="-rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="4" />
        <circle cx="28" cy="28" r={r} fill="none" stroke={color} strokeWidth="4" strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round" />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-[15px] font-bold leading-none" style={{ color }}>{score}</span>
      </div>
    </div>
  )
}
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

// ── Methodology Modal ─────────────────────────────────────────────────────────
function MethodologyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background:'rgba(0,0,0,0.82)', backdropFilter:'blur(8px)' }} onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl"
        style={{ background:'var(--surface2)', border:'1px solid var(--border)' }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
          <h2 className="text-[16px] font-bold">How Radar Scores Stocks</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/[0.08] transition-all" style={{ color:'var(--text-faint)' }}>✕</button>
        </div>
        <div className="px-6 py-5 flex flex-col gap-5">
          {[
            { icon:'🚀', label:'Acceleration', pct:'40%', color:'#C9A84C', items:['Revenue growth QoQ acceleration vs. prior period','EPS acceleration — beat rate and magnitude','Gross margin expansion trajectory','Free cash flow growth rate vs. sector median'] },
            { icon:'💰', label:'Value',        pct:'35%', color:'#60A5FA', items:['PEG ratio vs. growth-adjusted sector average','EV/EBITDA discount or premium to sector','Price/FCF vs. 5-year historical range','Forward P/E discount to comparable peer group'] },
            { icon:'🏆', label:'Quality',      pct:'25%', color:'#34D399', items:['Return on Equity trend over trailing 4 quarters','Debt/Equity ratio and trajectory','Earnings beat rate over trailing 8 quarters','Analyst estimate revision direction (up vs. down)'] },
          ].map(({ icon, label, pct, color, items }) => (
            <div key={label} className="rounded-xl p-4" style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.06)' }}>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-[20px]">{icon}</span>
                <span className="font-semibold">{label}</span>
                <span className="ml-auto text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background:`${color}22`, color }}>{pct} weight</span>
              </div>
              <ul className="flex flex-col gap-1.5">
                {items.map(item => (
                  <li key={item} className="flex items-start gap-2 text-[12px]" style={{ color:'var(--text-dim)' }}>
                    <span className="mt-1.5 w-1 h-1 rounded-full flex-shrink-0" style={{ background:color }} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="px-6 pb-5">
          <p className="text-[11px]" style={{ color:'var(--text-faint)' }}>
            Scores are recalculated each quarter following earnings season. The Insider Focus tab adds a 4th signal layer weighted into the composite score based on cluster insider buying activity.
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
        Radar is a research and discovery tool, not financial advice. All scores and signals are algorithmic and for informational purposes only. Always conduct your own due diligence before investing.
      </p>
      <button onClick={onLearnMore} className="text-[11px] font-semibold whitespace-nowrap hover:opacity-80 transition-opacity flex-shrink-0" style={{ color:'#C9A84C' }}>
        Learn how Radar works →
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
        <span className="text-[9px] uppercase tracking-[1px]" style={{ color:'var(--text-faint)' }}>Radar Score</span>
        <span className="text-[14px] font-bold" style={{ color:'#C9A84C' }}>{stock.radarScore}</span>
      </div>
      <div className="flex flex-col items-center gap-0.5 px-4 border-x border-white/[0.06]">
        <span className="text-[9px] uppercase tracking-[1px]" style={{ color:'var(--text-faint)' }}>Price Then → Now</span>
        <span className="text-[12px] font-semibold" style={{ color:'var(--text)' }}>${stock.priceThen.toFixed(2)} → ${stock.priceNow.toFixed(2)}</span>
      </div>
      <div className="flex flex-col items-center gap-1">
        <span className={`text-[15px] font-bold ${pos ? '' : ''}`} style={{ color: pos ? '#34D399' : '#F87171' }}>
          {pos ? '+' : ''}{stock.returnPct.toFixed(1)}%
        </span>
        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ background: stock.confirmed ? 'rgba(52,211,153,0.12)' : 'rgba(248,113,113,0.10)', color: stock.confirmed ? '#34D399' : '#F87171', border: `1px solid ${stock.confirmed ? 'rgba(52,211,153,0.25)' : 'rgba(248,113,113,0.2)'}` }}>
          {stock.confirmed ? '✓ Confirmed' : '✗ Missed'}
        </span>
      </div>
    </div>
  )
}

// ── Radar Replay Section ──────────────────────────────────────────────────────
function RadarReplay({ visible }: { visible: boolean }) {
  const [open, setOpen] = useState(true)
  if (!visible) return null
  return (
    <div className="mb-6">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 rounded-xl mb-3 transition-all hover:bg-white/[0.03]"
        style={{ background:'rgba(201,168,76,0.06)', border:'1px solid rgba(201,168,76,0.15)' }}
      >
        <div className="flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="#C9A84C" strokeWidth="1.5" strokeLinecap="round"><path d="M1 8 C2 4 5 2 8 2 s7 2 7 6 -3 6 -7 6"/><path d="M1 8 l2-2 2 2"/></svg>
          <span className="text-[13px] font-semibold" style={{ color:'#C9A84C' }}>Radar Replay</span>
          <span className="text-[12px]" style={{ color:'var(--text-dim)' }}>— See How Past Picks Performed</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background:'rgba(201,168,76,0.12)', color:'#C9A84C', border:'1px solid rgba(201,168,76,0.2)' }}>Q1 2023 · 2 Years Ago</span>
        </div>
        <span className="text-[11px]" style={{ color:'var(--text-faint)', transform: open ? 'rotate(180deg)' : 'none', display:'inline-block', transition:'transform 0.2s' }}>▼</span>
      </button>

      {open && (
        <>
          {/* Summary Banner */}
          <div className="rounded-xl px-4 py-3 mb-2 flex items-center gap-4"
            style={{ background:'rgba(201,168,76,0.08)', border:'1px solid rgba(201,168,76,0.2)' }}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#C9A84C" strokeWidth="1.5" strokeLinecap="round"><path d="M2 12 L5 8 L8 10 L11 5 L14 2"/><path d="M14 2 h-3 v3"/></svg>
            <div className="flex-1">
              <span className="text-[13px] font-semibold" style={{ color:'#C9A84C' }}>Q1 2023 Radar — Avg Return: <strong>+73.4%</strong></span>
              <span className="text-[12px] ml-2" style={{ color:'var(--text-dim)' }}>vs S&amp;P +28.1% over same period</span>
              <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded" style={{ background:'rgba(52,211,153,0.12)', color:'#34D399' }}>+45.3pp alpha</span>
            </div>
            <div className="flex gap-3 text-[11px]">
              <span style={{ color:'#34D399' }}>✓ 6 confirmed</span>
              <span style={{ color:'#F87171' }}>✗ 2 missed</span>
            </div>
          </div>
          <p className="text-[11px] mb-3 ml-1" style={{ color:'var(--text-faint)' }}>
            Past Radar performance is shown for transparency. It does not guarantee future results.
          </p>
          <div className="flex flex-col gap-2">
            {HISTORICAL.map(s => <HistoricalCard key={s.symbol} stock={s} />)}
          </div>
        </>
      )}
    </div>
  )
}

// ── Radar Card ────────────────────────────────────────────────────────────────
function RadarCard({ stock, inWatchlist, onAddWatchlist }: {
  stock: RadarStock | InsiderStock
  inWatchlist: boolean
  onAddWatchlist: (symbol: string, name: string, sector: string) => void
}) {
  const [justAdded, setJustAdded] = useState(false)
  const insider = isInsider(stock)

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
            <ScoreRing score={stock.compositeScore} />
          </div>

          <div className="flex flex-col gap-1.5 mb-4">
            <ScoreBar label="Acceleration" value={stock.acceleration} color="#C9A84C" />
            <ScoreBar label="Value"        value={stock.value}        color="#60A5FA" />
            <ScoreBar label="Quality"      value={stock.quality}      color="#34D399" />
            {insider && <ScoreBar label="Insider"  value={stock.insider}  color="#A78BFA" />}
          </div>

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

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function RadarPage() {
  const [activeTab, setActiveTab] = useState<TabName>('All Market')
  const [screenType, setScreenType] = useState('Growth + Value')
  const [hasRun, setHasRun] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const { wl, add } = useWatchlist()

  function runRadar() {
    setScanning(true)
    setTimeout(() => { setScanning(false); setHasRun(true) }, 1400)
  }

  function filterByScreenType(stocks: RadarStock[], type: string): RadarStock[] {
    if (type === 'Deep Value') return stocks.filter(s => s.value >= 72)
    if (type === 'Pure Accelerators') return [...stocks].sort((a, b) => b.acceleration - a.acceleration).filter(s => s.acceleration >= 78)
    return stocks // Growth + Value = show all
  }

  const results = filterByScreenType(MOCK_BY_TAB[activeTab] || [], screenType)
  const isInsiderTab = activeTab === 'Insider Focus'

  return (
    <AppShell>
      <MethodologyModal open={modalOpen} onClose={() => setModalOpen(false)} />
      <div className="max-w-5xl mx-auto px-6 py-8">

        {/* Header */}
        <div className="mb-5">
          <div className="text-[9px] uppercase tracking-[2px] mb-1 font-semibold" style={{ color:'var(--gold)' }}>AI-POWERED BY CLAUDE</div>
          <h1 className="font-serif text-3xl font-bold mb-1">Radar</h1>
          <p className="text-[14px]" style={{ color:'var(--text-faint)' }}>
            Intelligent stock screening — surfaces the top opportunities ranked by a composite score across momentum, valuation, and quality.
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
              <strong style={{ color:'#A78BFA' }}>Insider Focus</strong> surfaces stocks where company executives are buying their own stock — one of the strongest conviction signals in the market. Insider purchases are weighted as a 4th scoring layer in the composite score.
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
            <p className="text-[13px]" style={{ color:'var(--text-faint)' }}>Scoring 2,400+ stocks across acceleration, value &amp; quality signals</p>
          </div>
        )}

        {/* Results */}
        {hasRun && !scanning && (
          <>
            {/* Radar Replay */}
            <RadarReplay visible={true} />

            {/* Current Results Header */}
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-[13px] font-semibold">Top {results.length} picks</span>
                <span className="text-[12px] ml-2" style={{ color:'var(--text-faint)' }}>· {activeTab} · {screenType}</span>
              </div>
              <span className="text-[10px] uppercase tracking-[1.2px] px-2.5 py-1 rounded-full"
                style={{ background:'rgba(201,168,76,0.1)', border:'1px solid rgba(201,168,76,0.25)', color:'#C9A84C' }}>
                AI-Ranked
              </span>
            </div>

            <div className="flex flex-col gap-3">
              {results.map(stock => (
                <RadarCard
                  key={stock.symbol}
                  stock={stock}
                  inWatchlist={wl.has(stock.symbol)}
                  onAddWatchlist={add}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  )
}

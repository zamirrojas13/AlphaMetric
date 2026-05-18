'use client'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import Link from 'next/link'
import StockLogo from '@/components/ui/StockLogo'
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, ScatterChart, Scatter,
  Cell, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer,
} from 'recharts'

// ── Types ─────────────────────────────────────────────────────────────────────
interface WatchItem {
  sym: string; name: string; sector: string; addedOn: string
  fromRadar?: boolean; radarScore?: number; hasAlert?: boolean
  entryPrice?: number; shares?: number
}
interface WatchlistDef { id: string; name: string; isPaper?: boolean; items: WatchItem[] }
interface MockStock {
  price: number; change: number; changePct: number; sector: string
  w52High: number; w52Low: number; mktCap: number
  analystTarget: number; analystUpside: number
  pe: number; epsGrowth: number; revGrowth: number; grossMargin: number
  returnSinceAdded: number
}

// ── Mock stock data ───────────────────────────────────────────────────────────
const MS: Record<string, MockStock> = {
  AAPL: { price:191.24, change:1.35,  changePct:0.71,  sector:'Consumer Tech',   w52High:199.62, w52Low:164.08, mktCap:2950e9, analystTarget:210.50, analystUpside:10.1,  pe:28.4,  epsGrowth:12.3,  revGrowth:8.1,  grossMargin:46.1, returnSinceAdded:14.2 },
  NVDA: { price:875.39, change:12.48, changePct:1.45,  sector:'Semiconductors',  w52High:974.00, w52Low:409.37, mktCap:2160e9, analystTarget:1050.0, analystUpside:20.0,  pe:62.4,  epsGrowth:427.0, revGrowth:265.0,grossMargin:78.4, returnSinceAdded:42.8 },
  MSFT: { price:415.20, change:3.38,  changePct:0.82,  sector:'Cloud',           w52High:430.82, w52Low:309.45, mktCap:3080e9, analystTarget:460.00, analystUpside:10.8,  pe:34.2,  epsGrowth:18.2,  revGrowth:17.1, grossMargin:72.3, returnSinceAdded:22.1 },
  GOOGL:{ price:163.45, change:-0.56, changePct:-0.34, sector:'Internet',        w52High:193.31, w52Low:120.21, mktCap:2020e9, analystTarget:195.00, analystUpside:19.3,  pe:22.8,  epsGrowth:35.2,  revGrowth:15.1, grossMargin:58.4, returnSinceAdded:18.7 },
  AMZN: { price:178.90, change:2.17,  changePct:1.23,  sector:'E-Commerce',      w52High:201.20, w52Low:118.35, mktCap:1870e9, analystTarget:215.00, analystUpside:20.2,  pe:41.3,  epsGrowth:82.4,  revGrowth:12.5, grossMargin:49.1, returnSinceAdded:31.4 },
  JPM:  { price:198.45, change:0.89,  changePct:0.45,  sector:'Banking',         w52High:220.82, w52Low:145.66, mktCap:572e9,  analystTarget:215.00, analystUpside:8.3,   pe:11.2,  epsGrowth:8.1,   revGrowth:9.2,  grossMargin:65.3, returnSinceAdded:8.9  },
  CRWD: { price:361.82, change:5.24,  changePct:1.47,  sector:'Cybersecurity',   w52High:398.23, w52Low:211.06, mktCap:87e9,   analystTarget:420.00, analystUpside:16.1,  pe:285.0, epsGrowth:145.0, revGrowth:33.0, grossMargin:74.8, returnSinceAdded:28.4 },
  FICO: { price:1842.3, change:22.14, changePct:1.22,  sector:'Analytics',       w52High:1978.0, w52Low:1102.5, mktCap:45e9,   analystTarget:2100.0, analystUpside:14.0,  pe:42.8,  epsGrowth:28.4,  revGrowth:12.1, grossMargin:81.2, returnSinceAdded:19.6 },
  AXON: { price:271.45, change:3.82,  changePct:1.43,  sector:'Public Safety',   w52High:294.92, w52Low:149.39, mktCap:18e9,   analystTarget:320.00, analystUpside:17.9,  pe:124.0, epsGrowth:82.4,  revGrowth:54.0, grossMargin:62.3, returnSinceAdded:34.8 },
  TTD:  { price:58.32,  change:-0.84, changePct:-1.42, sector:'Ad Technology',   w52High:114.42, w52Low:52.16,  mktCap:28e9,   analystTarget:80.00,  analystUpside:37.2,  pe:68.4,  epsGrowth:42.1,  revGrowth:27.8, grossMargin:81.4, returnSinceAdded:-9.8 },
  CELH: { price:42.18,  change:0.88,  changePct:2.13,  sector:'Beverages',       w52High:97.45,  w52Low:38.10,  mktCap:9e9,    analystTarget:65.00,  analystUpside:54.1,  pe:35.2,  epsGrowth:12.1,  revGrowth:8.2,  grossMargin:49.2, returnSinceAdded:-22.4},
  DUOL: { price:217.82, change:4.12,  changePct:1.93,  sector:'EdTech',          w52High:256.94, w52Low:148.50, mktCap:9e9,    analystTarget:265.00, analystUpside:21.7,  pe:142.0, epsGrowth:185.0, revGrowth:42.8, grossMargin:73.1, returnSinceAdded:12.8 },
  TSLA: { price:251.45, change:-3.21, changePct:-1.26, sector:'EV & Energy',     w52High:313.80, w52Low:138.80, mktCap:801e9,  analystTarget:195.00, analystUpside:-22.4, pe:48.2,  epsGrowth:-41.2, revGrowth:8.5,  grossMargin:17.8, returnSinceAdded:32.3 },
  META: { price:520.17, change:7.34,  changePct:1.43,  sector:'Social Media',    w52High:589.40, w52Low:279.40, mktCap:1310e9, analystTarget:620.00, analystUpside:19.2,  pe:24.8,  epsGrowth:118.0, revGrowth:27.4, grossMargin:80.8, returnSinceAdded:23.8 },
  ZS:   { price:185.32, change:-2.14, changePct:-1.14, sector:'Cybersecurity',   w52High:241.81, w52Low:149.41, mktCap:27e9,   analystTarget:230.00, analystUpside:24.1,  pe:248.0, epsGrowth:62.4,  revGrowth:27.2, grossMargin:77.4, returnSinceAdded:-4.97},
  NET:  { price:92.45,  change:1.24,  changePct:1.36,  sector:'Network',         w52High:116.48, w52Low:54.28,  mktCap:29e9,   analystTarget:115.00, analystUpside:24.4,  pe:185.0, epsGrowth:82.1,  revGrowth:28.6, grossMargin:78.2, returnSinceAdded:23.3 },
  PLTR: { price:24.82,  change:0.54,  changePct:2.22,  sector:'AI Analytics',    w52High:35.00,  w52Low:13.06,  mktCap:53e9,   analystTarget:19.00,  analystUpside:-23.5, pe:245.0, epsGrowth:134.0, revGrowth:20.2, grossMargin:80.1, returnSinceAdded:37.9 },
}

// ── Chart data ────────────────────────────────────────────────────────────────
const PERF_DATA: Record<string, { d: string; wl: number; spy: number }[]> = {
  '1M': [{d:'Apr 10',wl:0,spy:0},{d:'Apr 17',wl:2.1,spy:0.8},{d:'Apr 24',wl:-0.8,spy:0.3},{d:'May 1',wl:3.5,spy:1.6},{d:'May 8',wl:5.8,spy:2.3},{d:'May 15',wl:7.2,spy:2.9}],
  '3M': [{d:'Feb',wl:0,spy:0},{d:'Mar',wl:4.2,spy:2.1},{d:'Apr',wl:2.8,spy:1.4},{d:'May 1',wl:8.6,spy:3.8},{d:'May 8',wl:11.2,spy:4.9},{d:'May 15',wl:14.4,spy:6.2}],
  '6M': [{d:'Nov',wl:0,spy:0},{d:'Dec',wl:3.2,spy:1.8},{d:'Jan',wl:6.8,spy:2.4},{d:'Feb',wl:4.5,spy:1.2},{d:'Mar',wl:9.2,spy:3.8},{d:'Apr',wl:7.4,spy:2.9},{d:'May',wl:13.8,spy:5.4}],
  '1Y': [{d:'May 24',wl:0,spy:0},{d:'Jul',wl:8.2,spy:4.1},{d:'Sep',wl:4.5,spy:2.8},{d:'Nov',wl:12.4,spy:6.2},{d:'Jan 25',wl:18.2,spy:8.4},{d:'Mar',wl:14.8,spy:7.1},{d:'May 25',wl:24.6,spy:10.8}],
}
const COMPARE_MONTHS = ['Nov','Dec','Jan','Feb','Mar','May']
const COMPARE_DATA: Record<string, number[]> = {
  AAPL:[0,3.2,-1.5,5.8,8.2,12.1], NVDA:[0,15.2,28.4,18.9,35.2,42.8], MSFT:[0,2.1,4.8,7.2,10.1,14.3],
  GOOGL:[0,1.5,3.2,6.8,9.4,12.8], AMZN:[0,5.2,8.4,12.1,18.4,22.8], JPM:[0,1.8,0.5,2.4,4.8,6.2],
  CRWD:[0,8.4,12.2,18.5,22.4,28.4], FICO:[0,4.2,8.8,12.4,16.2,19.6], AXON:[0,10.2,18.4,24.8,30.2,34.8],
  TTD:[0,-2.1,-5.4,-8.2,-7.4,-9.8], CELH:[0,-8.2,-12.4,-18.8,-20.2,-22.4], DUOL:[0,4.2,8.8,6.4,10.2,12.8],
  TSLA:[0,12.4,18.2,24.8,28.4,32.3], META:[0,5.2,10.4,14.8,18.2,23.8], ZS:[0,2.4,-1.2,-4.8,-3.2,-4.97],
  NET:[0,4.8,8.2,12.4,18.2,23.3], PLTR:[0,8.4,14.2,22.8,32.4,37.9],
}
const SECTOR_COLORS: Record<string, string> = {
  'Consumer Tech':'#C9A84C','Semiconductors':'#60A5FA','Cloud':'#34D399','Internet':'#A78BFA',
  'E-Commerce':'#F59E0B','Banking':'#6B7280','Cybersecurity':'#EF4444','Analytics':'#8B5CF6',
  'Public Safety':'#10B981','Ad Technology':'#F97316','Beverages':'#EC4899','EdTech':'#06B6D4',
  'EV & Energy':'#3B82F6','Social Media':'#D946EF','Network':'#14B8A6','AI Analytics':'#7C3AED',
}
const COMPARE_COLORS = ['#C9A84C','#60A5FA','#34D399','#F97316']

// ── Analysis mock data ────────────────────────────────────────────────────────
const VALUATION_EXT: Record<string, {pe:number;fwdPe:number;ps:number;pb:number;peg:number;pfcf:number;fcfYield:number;w52HighPct:number}> = {
  AAPL: {pe:28.4,fwdPe:25.2,ps:7.8,pb:48.2,peg:2.3,pfcf:24.1,fcfYield:4.1,w52HighPct:-4.2},
  NVDA: {pe:62.4,fwdPe:38.2,ps:24.8,pb:38.4,peg:0.15,pfcf:58.2,fcfYield:1.7,w52HighPct:-10.1},
  MSFT: {pe:34.2,fwdPe:29.8,ps:12.4,pb:12.8,peg:1.88,pfcf:31.4,fcfYield:3.2,w52HighPct:-3.6},
  GOOGL:{pe:22.8,fwdPe:18.4,ps:5.8,pb:6.2,peg:0.65,pfcf:20.4,fcfYield:4.9,w52HighPct:-15.4},
  AMZN: {pe:41.3,fwdPe:32.4,ps:3.2,pb:9.8,peg:0.50,pfcf:38.2,fcfYield:2.6,w52HighPct:-11.1},
  JPM:  {pe:11.2,fwdPe:10.4,ps:3.4,pb:1.8,peg:1.38,pfcf:12.4,fcfYield:8.1,w52HighPct:-10.2},
  CRWD: {pe:285,fwdPe:48.2,ps:18.4,pb:32.4,peg:1.97,pfcf:68.4,fcfYield:1.5,w52HighPct:-9.2},
  FICO: {pe:42.8,fwdPe:36.4,ps:14.2,pb:24.8,peg:1.51,pfcf:38.4,fcfYield:2.6,w52HighPct:-7.1},
  AXON: {pe:124,fwdPe:68.4,ps:18.8,pb:14.2,peg:1.51,pfcf:84.2,fcfYield:1.2,w52HighPct:-7.9},
  TTD:  {pe:68.4,fwdPe:42.4,ps:8.4,pb:8.8,peg:1.63,pfcf:52.4,fcfYield:1.9,w52HighPct:-49.0},
  CELH: {pe:35.2,fwdPe:28.4,ps:4.2,pb:5.8,peg:2.91,pfcf:30.2,fcfYield:3.3,w52HighPct:-56.7},
  DUOL: {pe:142,fwdPe:82.4,ps:18.2,pb:22.4,peg:0.77,pfcf:98.4,fcfYield:1.0,w52HighPct:-15.2},
  TSLA: {pe:48.2,fwdPe:58.4,ps:5.8,pb:9.8,peg:-1.17,pfcf:142.4,fcfYield:0.7,w52HighPct:-19.9},
  META: {pe:24.8,fwdPe:20.4,ps:8.4,pb:7.2,peg:0.21,pfcf:22.4,fcfYield:4.5,w52HighPct:-11.7},
  ZS:   {pe:248,fwdPe:48.2,ps:12.8,pb:18.4,peg:3.98,pfcf:72.4,fcfYield:1.4,w52HighPct:-23.4},
  NET:  {pe:185,fwdPe:62.4,ps:14.2,pb:18.8,peg:2.26,pfcf:78.4,fcfYield:1.3,w52HighPct:-20.6},
  PLTR: {pe:245,fwdPe:58.4,ps:22.4,pb:12.8,peg:1.83,pfcf:88.4,fcfYield:1.1,w52HighPct:-29.1},
}
const TECH_DATA: Record<string, {rsi:number;vs50ma:number;vs200ma:number;volTrend:string;signal:'Strong Buy'|'Buy'|'Neutral'|'Sell'|'Strong Sell'}> = {
  AAPL: {rsi:58.4,vs50ma:2.8,vs200ma:8.4,volTrend:'↑ Above Avg',signal:'Buy'},
  NVDA: {rsi:72.1,vs50ma:8.4,vs200ma:42.1,volTrend:'↑↑ High',signal:'Strong Buy'},
  MSFT: {rsi:61.2,vs50ma:3.2,vs200ma:12.8,volTrend:'→ Normal',signal:'Buy'},
  GOOGL:{rsi:54.8,vs50ma:-1.2,vs200ma:6.4,volTrend:'→ Normal',signal:'Neutral'},
  AMZN: {rsi:64.2,vs50ma:5.8,vs200ma:18.4,volTrend:'↑ Above Avg',signal:'Buy'},
  JPM:  {rsi:52.1,vs50ma:-0.8,vs200ma:4.2,volTrend:'→ Normal',signal:'Neutral'},
  CRWD: {rsi:68.4,vs50ma:6.4,vs200ma:28.4,volTrend:'↑ Above Avg',signal:'Strong Buy'},
  FICO: {rsi:62.8,vs50ma:4.2,vs200ma:18.8,volTrend:'→ Normal',signal:'Buy'},
  AXON: {rsi:65.4,vs50ma:5.8,vs200ma:24.2,volTrend:'↑ Above Avg',signal:'Buy'},
  TTD:  {rsi:38.2,vs50ma:-8.4,vs200ma:-22.4,volTrend:'↓ Below Avg',signal:'Sell'},
  CELH: {rsi:32.4,vs50ma:-12.4,vs200ma:-38.2,volTrend:'↓↓ Low',signal:'Strong Sell'},
  DUOL: {rsi:59.8,vs50ma:2.4,vs200ma:12.8,volTrend:'→ Normal',signal:'Buy'},
  TSLA: {rsi:55.2,vs50ma:1.2,vs200ma:-8.4,volTrend:'↑ Above Avg',signal:'Neutral'},
  META: {rsi:66.4,vs50ma:7.2,vs200ma:28.8,volTrend:'↑ Above Avg',signal:'Strong Buy'},
  ZS:   {rsi:44.8,vs50ma:-4.8,vs200ma:-12.4,volTrend:'↓ Below Avg',signal:'Sell'},
  NET:  {rsi:57.4,vs50ma:1.8,vs200ma:14.2,volTrend:'→ Normal',signal:'Neutral'},
  PLTR: {rsi:62.4,vs50ma:4.8,vs200ma:28.4,volTrend:'↑ Above Avg',signal:'Buy'},
}
const EARNINGS_DATA: Record<string, {nextDate:string;daysTo:number;lastBeat:number;epsGrowthYoY:number;revGrowthYoY:number;estTrend:'Rising'|'Stable'|'Falling'}> = {
  AAPL: {nextDate:'Jul 24',daysTo:68,lastBeat:4.2,epsGrowthYoY:12.3,revGrowthYoY:8.1,estTrend:'Rising'},
  NVDA: {nextDate:'May 28',daysTo:11,lastBeat:8.4,epsGrowthYoY:427.0,revGrowthYoY:265.0,estTrend:'Rising'},
  MSFT: {nextDate:'Jul 22',daysTo:66,lastBeat:3.8,epsGrowthYoY:18.2,revGrowthYoY:17.1,estTrend:'Rising'},
  GOOGL:{nextDate:'Jul 24',daysTo:68,lastBeat:12.4,epsGrowthYoY:35.2,revGrowthYoY:15.1,estTrend:'Rising'},
  AMZN: {nextDate:'Jul 31',daysTo:75,lastBeat:15.8,epsGrowthYoY:82.4,revGrowthYoY:12.5,estTrend:'Rising'},
  JPM:  {nextDate:'Jul 11',daysTo:55,lastBeat:2.1,epsGrowthYoY:8.1,revGrowthYoY:9.2,estTrend:'Stable'},
  CRWD: {nextDate:'Jun 4',daysTo:18,lastBeat:6.4,epsGrowthYoY:145.0,revGrowthYoY:33.0,estTrend:'Rising'},
  FICO: {nextDate:'Jul 22',daysTo:66,lastBeat:4.8,epsGrowthYoY:28.4,revGrowthYoY:12.1,estTrend:'Stable'},
  AXON: {nextDate:'May 22',daysTo:5,lastBeat:8.2,epsGrowthYoY:82.4,revGrowthYoY:54.0,estTrend:'Rising'},
  TTD:  {nextDate:'May 21',daysTo:4,lastBeat:-12.4,epsGrowthYoY:42.1,revGrowthYoY:27.8,estTrend:'Falling'},
  CELH: {nextDate:'May 28',daysTo:11,lastBeat:-8.4,epsGrowthYoY:12.1,revGrowthYoY:8.2,estTrend:'Falling'},
  DUOL: {nextDate:'May 22',daysTo:5,lastBeat:18.4,epsGrowthYoY:185.0,revGrowthYoY:42.8,estTrend:'Rising'},
  TSLA: {nextDate:'Jul 16',daysTo:60,lastBeat:-6.2,epsGrowthYoY:-41.2,revGrowthYoY:8.5,estTrend:'Falling'},
  META: {nextDate:'Jul 24',daysTo:68,lastBeat:22.4,epsGrowthYoY:118.0,revGrowthYoY:27.4,estTrend:'Rising'},
  ZS:   {nextDate:'May 29',daysTo:12,lastBeat:4.2,epsGrowthYoY:62.4,revGrowthYoY:27.2,estTrend:'Stable'},
  NET:  {nextDate:'May 28',daysTo:11,lastBeat:8.4,epsGrowthYoY:82.1,revGrowthYoY:28.6,estTrend:'Rising'},
  PLTR: {nextDate:'May 22',daysTo:5,lastBeat:12.8,epsGrowthYoY:134.0,revGrowthYoY:20.2,estTrend:'Rising'},
}
const ANALYST_DATA: Record<string, {consensus:'Strong Buy'|'Buy'|'Hold'|'Sell';targetLow:number;targetMid:number;targetHigh:number;analysts:number;recentAction:string}> = {
  AAPL: {consensus:'Buy',targetLow:172,targetMid:210.5,targetHigh:250,analysts:42,recentAction:'Upgraded by Goldman'},
  NVDA: {consensus:'Strong Buy',targetLow:750,targetMid:1050,targetHigh:1400,analysts:58,recentAction:'PT raised by Morgan Stanley'},
  MSFT: {consensus:'Strong Buy',targetLow:380,targetMid:460,targetHigh:530,analysts:54,recentAction:'PT raised by BofA'},
  GOOGL:{consensus:'Strong Buy',targetLow:155,targetMid:195,targetHigh:240,analysts:52,recentAction:'Initiated Buy by Jefferies'},
  AMZN: {consensus:'Strong Buy',targetLow:175,targetMid:215,targetHigh:280,analysts:56,recentAction:'PT raised by Citi'},
  JPM:  {consensus:'Buy',targetLow:180,targetMid:215,targetHigh:248,analysts:24,recentAction:'Reiterated Buy'},
  CRWD: {consensus:'Strong Buy',targetLow:320,targetMid:420,targetHigh:520,analysts:44,recentAction:'PT raised by Piper Sandler'},
  FICO: {consensus:'Buy',targetLow:1800,targetMid:2100,targetHigh:2500,analysts:12,recentAction:'Reiterated Buy by Truist'},
  AXON: {consensus:'Strong Buy',targetLow:260,targetMid:320,targetHigh:400,analysts:18,recentAction:'PT raised by Needham'},
  TTD:  {consensus:'Buy',targetLow:55,targetMid:80,targetHigh:120,analysts:32,recentAction:'Downgraded by UBS'},
  CELH: {consensus:'Buy',targetLow:42,targetMid:65,targetHigh:90,analysts:22,recentAction:'PT cut by Stifel'},
  DUOL: {consensus:'Buy',targetLow:195,targetMid:265,targetHigh:320,analysts:18,recentAction:'PT raised by KeyBanc'},
  TSLA: {consensus:'Hold',targetLow:115,targetMid:195,targetHigh:380,analysts:44,recentAction:'Downgraded by Bernstein'},
  META: {consensus:'Strong Buy',targetLow:480,targetMid:620,targetHigh:780,analysts:58,recentAction:'PT raised by Barclays'},
  ZS:   {consensus:'Buy',targetLow:175,targetMid:230,targetHigh:290,analysts:42,recentAction:'Initiated Buy by Wolfe'},
  NET:  {consensus:'Buy',targetLow:88,targetMid:115,targetHigh:155,analysts:36,recentAction:'PT raised by Deutsche Bank'},
  PLTR: {consensus:'Hold',targetLow:12,targetMid:19,targetHigh:38,analysts:22,recentAction:'Downgraded by RBC Capital'},
}
const INSIDER_DATA: Record<string, {executive:string;title:string;type:'Buy'|'Sell';shares:number;value:number;date:string}[]> = {
  AAPL: [{executive:'Tim Cook',title:'CEO',type:'Sell',shares:100000,value:19124000,date:'May 8'}],
  NVDA: [{executive:'Jensen Huang',title:'CEO',type:'Sell',shares:120000,value:105046800,date:'May 12'}],
  MSFT: [{executive:'Satya Nadella',title:'CEO',type:'Sell',shares:50000,value:20760000,date:'May 10'}],
  GOOGL:[{executive:'Sundar Pichai',title:'CEO',type:'Sell',shares:80000,value:13076000,date:'May 6'}],
  AMZN: [{executive:'Andy Jassy',title:'CEO',type:'Sell',shares:40000,value:7156000,date:'May 14'}],
  JPM:  [{executive:'Jamie Dimon',title:'CEO',type:'Buy',shares:30000,value:5953500,date:'May 9'}],
  CRWD: [{executive:'George Kurtz',title:'CEO',type:'Buy',shares:10000,value:3618200,date:'May 7'}],
  FICO: [{executive:'William Lansing',title:'CEO',type:'Buy',shares:2000,value:3684600,date:'May 5'}],
  AXON: [{executive:'Rick Smith',title:'CEO',type:'Buy',shares:5000,value:1357250,date:'May 11'}],
  TTD:  [{executive:'Jeff Green',title:'CEO',type:'Sell',shares:150000,value:8748000,date:'May 13'}],
  CELH: [{executive:'John Fieldly',title:'CEO',type:'Sell',shares:200000,value:8436000,date:'May 8'}],
  DUOL: [{executive:'Luis von Ahn',title:'CEO',type:'Sell',shares:20000,value:4356400,date:'May 10'}],
  TSLA: [{executive:'Elon Musk',title:'CEO',type:'Sell',shares:500000,value:125725000,date:'May 15'}],
  META: [{executive:'Mark Zuckerberg',title:'CEO',type:'Sell',shares:80000,value:41613600,date:'May 12'}],
  ZS:   [{executive:'Jay Chaudhry',title:'CEO',type:'Buy',shares:15000,value:2779800,date:'May 6'}],
  NET:  [{executive:'Matthew Prince',title:'CEO',type:'Buy',shares:25000,value:2311250,date:'May 9'}],
  PLTR: [{executive:'Alex Karp',title:'CEO',type:'Sell',shares:1000000,value:24820000,date:'May 14'}],
}

// Extended profile data — mirrors portfolio page Profile structure
const PROFILE_EXT: Record<string, {opMargin:number;netMargin:number;roe:number;roa:number;currentRatio:number;beta:number;divYield:number|null;fwdPe:number}> = {
  AAPL: {opMargin:0.293,netMargin:0.254,roe:1.721,roa:0.298,currentRatio:0.98,beta:1.24,divYield:0.005,fwdPe:25.2},
  NVDA: {opMargin:0.547,netMargin:0.551,roe:0.918,roa:0.547,currentRatio:4.17,beta:1.92,divYield:0.0004,fwdPe:38.2},
  MSFT: {opMargin:0.448,netMargin:0.361,roe:0.381,roa:0.176,currentRatio:1.28,beta:0.90,divYield:0.0079,fwdPe:29.8},
  GOOGL:{opMargin:0.315,netMargin:0.232,roe:0.303,roa:0.157,currentRatio:1.97,beta:1.06,divYield:0.0048,fwdPe:18.4},
  AMZN: {opMargin:0.107,netMargin:0.083,roe:0.223,roa:0.072,currentRatio:1.09,beta:1.18,divYield:null,fwdPe:32.4},
  JPM:  {opMargin:0.348,netMargin:0.301,roe:0.165,roa:0.012,currentRatio:1.82,beta:1.12,divYield:0.0217,fwdPe:10.4},
  CRWD: {opMargin:0.018,netMargin:0.024,roe:0.082,roa:0.024,currentRatio:1.74,beta:1.28,divYield:null,fwdPe:48.2},
  FICO: {opMargin:0.342,netMargin:0.268,roe:0.984,roa:0.248,currentRatio:1.12,beta:1.08,divYield:null,fwdPe:36.4},
  AXON: {opMargin:0.084,netMargin:0.076,roe:0.124,roa:0.058,currentRatio:2.84,beta:0.92,divYield:null,fwdPe:68.4},
  TTD:  {opMargin:0.142,netMargin:0.118,roe:0.248,roa:0.142,currentRatio:1.68,beta:1.48,divYield:null,fwdPe:42.4},
  CELH: {opMargin:0.118,netMargin:0.092,roe:0.184,roa:0.128,currentRatio:2.42,beta:1.62,divYield:null,fwdPe:28.4},
  DUOL: {opMargin:0.048,netMargin:0.038,roe:0.092,roa:0.058,currentRatio:3.14,beta:1.18,divYield:null,fwdPe:82.4},
  TSLA: {opMargin:0.041,netMargin:0.057,roe:0.098,roa:0.041,currentRatio:1.83,beta:2.20,divYield:null,fwdPe:58.4},
  META: {opMargin:0.419,netMargin:0.352,roe:0.333,roa:0.184,currentRatio:2.69,beta:1.42,divYield:0.0039,fwdPe:20.4},
  ZS:   {opMargin:0.082,netMargin:0.068,roe:0.148,roa:0.082,currentRatio:1.92,beta:1.38,divYield:null,fwdPe:48.2},
  NET:  {opMargin:0.068,netMargin:0.052,roe:0.124,roa:0.064,currentRatio:2.18,beta:1.22,divYield:null,fwdPe:62.4},
  PLTR: {opMargin:0.124,netMargin:0.108,roe:0.148,roa:0.094,currentRatio:4.82,beta:1.84,divYield:null,fwdPe:58.4},
}

// ── Default watchlists ────────────────────────────────────────────────────────
const DEFAULT_LISTS: WatchlistDef[] = [
  {
    id:'wl1', name:'My Watchlist',
    items:[
      {sym:'AAPL', name:'Apple Inc.',        sector:'Consumer Tech', addedOn:'2025-01-15', hasAlert:true},
      {sym:'NVDA', name:'NVIDIA Corporation', sector:'Semiconductors',addedOn:'2025-01-20', hasAlert:true},
      {sym:'MSFT', name:'Microsoft',          sector:'Cloud',         addedOn:'2025-02-03'},
      {sym:'GOOGL',name:'Alphabet Inc.',      sector:'Internet',      addedOn:'2025-02-10'},
      {sym:'AMZN', name:'Amazon.com',         sector:'E-Commerce',    addedOn:'2025-02-18'},
      {sym:'JPM',  name:'JPMorgan Chase',     sector:'Banking',       addedOn:'2025-03-01'},
    ],
  },
  {
    id:'wl2', name:'Radar Picks',
    items:[
      {sym:'CRWD', name:'CrowdStrike',     sector:'Cybersecurity', addedOn:'2025-04-01', fromRadar:true, radarScore:84},
      {sym:'FICO', name:'Fair Isaac',      sector:'Analytics',     addedOn:'2025-04-01', fromRadar:true, radarScore:82, hasAlert:true},
      {sym:'AXON', name:'Axon Enterprise', sector:'Public Safety', addedOn:'2025-04-01', fromRadar:true, radarScore:79},
      {sym:'TTD',  name:'The Trade Desk',  sector:'Ad Technology', addedOn:'2025-04-01', fromRadar:true, radarScore:76},
      {sym:'CELH', name:'Celsius Holdings',sector:'Beverages',     addedOn:'2025-04-01', fromRadar:true, radarScore:72},
      {sym:'DUOL', name:'Duolingo',        sector:'EdTech',        addedOn:'2025-04-01', fromRadar:true, radarScore:69},
    ],
  },
  {
    id:'wl3', name:'Paper Portfolio', isPaper:true,
    items:[
      {sym:'TSLA', name:'Tesla Inc.',     sector:'EV & Energy',  addedOn:'2025-01-10', entryPrice:190.00, shares:50},
      {sym:'META', name:'Meta Platforms', sector:'Social Media',  addedOn:'2025-01-10', entryPrice:420.00, shares:25},
      {sym:'ZS',   name:'Zscaler',        sector:'Cybersecurity', addedOn:'2025-01-10', entryPrice:195.00, shares:30},
      {sym:'NET',  name:'Cloudflare',     sector:'Network',       addedOn:'2025-01-10', entryPrice:75.00,  shares:100},
      {sym:'PLTR', name:'Palantir',       sector:'AI Analytics',  addedOn:'2025-01-10', entryPrice:18.00,  shares:200},
    ],
  },
]

const LS_KEY = 'am_watchlists_v2'
const fmt$ = (v: number, dec = 2) => '$' + v.toLocaleString('en-US', {minimumFractionDigits:dec,maximumFractionDigits:dec})
const fmtK = (v: number) => v>=1e12?`$${(v/1e12).toFixed(1)}T`:v>=1e9?`$${(v/1e9).toFixed(0)}B`:v>=1e6?`$${(v/1e6).toFixed(0)}M`:`$${v.toFixed(0)}`
const fmtPct = (v: number, dec = 1) => `${v >= 0 ? '+' : ''}${v.toFixed(dec)}%`

// ── Small components ──────────────────────────────────────────────────────────
function ScoreBadge({ score }: { score: number }) {
  const color = score >= 85 ? '#C9A84C' : score >= 70 ? '#60A5FA' : '#9CA3AF'
  return <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{background:`${color}22`,color,border:`1px solid ${color}44`}}>{score}</span>
}

function RangeBar52W({ lo, hi, cur }: { lo: number; hi: number; cur: number }) {
  const pct = hi > lo ? Math.min(((cur - lo) / (hi - lo)) * 100, 100) : 50
  return (
    <div className="flex flex-col items-center gap-1 w-20">
      <div className="relative w-full h-1 rounded-full" style={{background:'rgba(255,255,255,0.1)'}}>
        <div className="absolute h-full rounded-full" style={{width:`${pct}%`,background:'var(--gold)'}} />
        <div className="absolute w-2 h-2 rounded-full -top-0.5 -ml-1" style={{left:`${pct}%`,background:'white',border:'1px solid var(--gold)'}} />
      </div>
      <div className="flex justify-between w-full text-[8px]" style={{color:'var(--text-faint)'}}>
        <span>${lo.toFixed(0)}</span><span>${hi.toFixed(0)}</span>
      </div>
    </div>
  )
}

function AlertDropdown({ sym, hasAlert, onClose }: { sym: string; hasAlert: boolean; onClose: () => void }) {
  return (
    <div className="absolute right-0 bottom-9 z-50 w-60 rounded-xl shadow-2xl"
      style={{background:'var(--surface2)',border:'1px solid var(--border)'}}>
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/[0.06]">
        <div className="text-[11px] font-semibold">{sym} Alerts</div>
        <button onClick={onClose} className="text-[11px]" style={{color:'var(--text-faint)'}}>✕</button>
      </div>
      {[
        {label:'Price Alert',       desc:'Notify when price drops below $___', active:hasAlert},
        {label:'Earnings Alert',    desc:'Notify before next earnings date',    active:false},
        {label:'Radar Score Change',desc:'Notify if Radar Score changes by 10+',active:false},
      ].map(({label,desc,active}) => (
        <div key={label} className="px-3 py-2.5 flex items-start gap-2.5 hover:bg-white/[0.04] cursor-pointer transition-colors">
          <div className="mt-0.5 w-2 h-2 rounded-full flex-shrink-0" style={{background:active?'#C9A84C':'transparent',border:active?'none':'1px solid rgba(255,255,255,0.2)'}} />
          <div>
            <div className="text-[11px] font-medium">{label}</div>
            <div className="text-[10px]" style={{color:'var(--text-faint)'}}>{desc}</div>
          </div>
          {active && <span className="ml-auto text-[9px] px-1.5 py-0.5 rounded-full" style={{background:'rgba(201,168,76,0.15)',color:'#C9A84C'}}>Set</span>}
        </div>
      ))}
    </div>
  )
}

function AnalysisModal({ sym, name, onClose }: { sym: string; name: string; onClose: () => void }) {
  const q = MS[sym]
  if (!q) return null
  const text = `${name} shows ${q.epsGrowth > 50 ? 'strong' : 'moderate'} earnings acceleration at +${q.epsGrowth.toFixed(0)}% YoY. Revenue is growing ${q.revGrowth.toFixed(0)}%${q.revGrowth > 20 ? ', well above sector median' : ''}. Gross margin of ${q.grossMargin.toFixed(1)}% ${q.grossMargin > 60 ? 'reflects strong pricing power and scalable economics' : 'reflects a capital-intensive business model'}. Analyst consensus targets ${fmt$(q.analystTarget)} (${q.analystUpside > 0 ? '+' : ''}${q.analystUpside.toFixed(1)}% upside). ${q.analystUpside > 15 ? 'The risk/reward appears favorable on current metrics.' : q.analystUpside < 0 ? 'The stock may already price in significant growth.' : 'The stock appears fairly valued vs. consensus.'}`
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{background:'rgba(0,0,0,0.82)',backdropFilter:'blur(8px)'}} onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl" style={{background:'var(--surface2)',border:'1px solid var(--border)'}} onClick={e=>e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
          <div>
            <div className="text-[9px] uppercase tracking-[2px] mb-0.5" style={{color:'var(--gold)'}}>AI Analysis · Claude</div>
            <div className="font-semibold">{sym} — {name}</div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/[0.08]" style={{color:'var(--text-faint)'}}>✕</button>
        </div>
        <div className="px-5 py-4">
          <p className="text-[13px] leading-relaxed" style={{color:'var(--text-dim)'}}>{text}</p>
          <div className="grid grid-cols-3 gap-3 mt-4">
            {[{l:'EPS Growth',v:`+${q.epsGrowth.toFixed(0)}%`},{l:'Rev Growth',v:`+${q.revGrowth.toFixed(0)}%`},{l:'Gross Margin',v:`${q.grossMargin.toFixed(1)}%`}].map(({l,v})=>(
              <div key={l} className="rounded-lg p-3" style={{background:'rgba(201,168,76,0.06)',border:'1px solid rgba(201,168,76,0.12)'}}>
                <div className="text-[9px] uppercase tracking-wide mb-1" style={{color:'var(--text-faint)'}}>{l}</div>
                <div className="font-bold text-[15px]" style={{color:'#C9A84C'}}>{v}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="px-5 pb-4"><p className="text-[10px]" style={{color:'var(--text-faint)'}}>AI-generated for informational purposes only. Not financial advice.</p></div>
      </div>
    </div>
  )
}

function HeatMap({ items, onSelect }: { items: WatchItem[]; onSelect: (sym: string) => void }) {
  const paperItems = items.filter(i => i.entryPrice && i.shares)
  if (!paperItems.length) return null
  const positions = paperItems.map(item => {
    const q = MS[item.sym]
    const curVal = (q?.price ?? 0) * (item.shares ?? 0)
    const entVal = (item.entryPrice ?? 0) * (item.shares ?? 0)
    const pnlPct = entVal > 0 ? ((curVal - entVal) / entVal) * 100 : 0
    return { sym: item.sym, curVal, pnlPct }
  })
  const totalVal = positions.reduce((s, p) => s + p.curVal, 0)
  return (
    <div className="card p-4 mb-4">
      <div className="text-[12px] font-semibold mb-3 flex items-center gap-2">
        Portfolio Heat Map
        <span className="text-[10px] font-normal" style={{color:'var(--text-faint)'}}>· sized by position value · colored by return</span>
      </div>
      <div className="flex gap-2 flex-wrap">
        {positions.map(({sym,curVal,pnlPct}) => {
          const sizePct = totalVal > 0 ? Math.max((curVal/totalVal)*100, 12) : 20
          const bg = pnlPct >= 15 ? '#166534' : pnlPct >= 5 ? '#14532d' : pnlPct >= 0 ? '#1a3a2a' : pnlPct >= -5 ? '#3b1a1a' : '#7f1d1d'
          const border = pnlPct >= 0 ? 'rgba(52,211,153,0.4)' : 'rgba(248,113,113,0.4)'
          return (
            <button key={sym} onClick={()=>onSelect(sym)}
              className="flex flex-col items-center justify-center rounded-xl hover:opacity-90 transition-opacity"
              style={{width:`${sizePct}%`,minWidth:64,aspectRatio:'1.5',background:bg,border:`1px solid ${border}`}}>
              <div className="text-[11px] font-bold">{sym}</div>
              <div className="text-[10px]" style={{color:pnlPct>=0?'#34D399':'#F87171'}}>{fmtPct(pnlPct)}</div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function KPICards({ items, isPaper }: { items: WatchItem[]; isPaper?: boolean }) {
  const stocks = items.map(item => {
    const q = MS[item.sym]
    const curVal = (q?.price ?? 0) * (item.shares ?? 1)
    const entVal = (item.entryPrice ?? 0) * (item.shares ?? 0)
    const pnlPct = entVal > 0 ? ((curVal - entVal) / entVal) * 100 : 0
    return { sym: item.sym, q, curVal, pnlPct, changePct: q?.changePct ?? 0 }
  })
  const totalPaperVal = stocks.reduce((s, r) => s + r.curVal, 0)
  const todayChange = stocks.reduce((s, r) => s + (r.q?.change ?? 0), 0)
  const avgChangePct = stocks.length ? stocks.reduce((s, r) => s + r.changePct, 0) / stocks.length : 0
  const sorted = [...stocks].sort((a, b) => b.changePct - a.changePct)
  const best = sorted[0], worst = sorted[sorted.length - 1]
  const cards = [
    { label: isPaper ? 'Total Paper Value' : 'Total Tracked',   value: isPaper ? fmt$(totalPaperVal, 0) : `${items.length} stocks`, sub: isPaper ? fmtPct(stocks.reduce((s,r)=>s+r.pnlPct,0)/(stocks.length||1)) + ' avg P&L' : 'being tracked', color:'var(--gold)' },
    { label: "Today's Change", value: `${todayChange>=0?'+':''}${fmt$(Math.abs(todayChange))}`, sub: `${fmtPct(avgChangePct)} portfolio avg`, color: todayChange>=0?'var(--green)':'var(--red)' },
    { label: 'Best Performer',  value: best  ? `${best.sym} ${fmtPct(best.changePct)}`  : '—', sub: 'today', color:'var(--green)' },
    { label: 'Worst Performer', value: worst ? `${worst.sym} ${fmtPct(worst.changePct)}`: '—', sub: 'today', color:'var(--red)' },
  ]
  return (
    <div className="grid grid-cols-4 gap-3 mb-4">
      {cards.map(c => (
        <div key={c.label} className="card p-4">
          <div className="text-[9px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>{c.label}</div>
          <div className="text-[15px] font-bold mb-0.5 truncate" style={{color:c.color}}>{c.value}</div>
          <div className="text-[10px]" style={{color:'var(--text-faint)'}}>{c.sub}</div>
        </div>
      ))}
    </div>
  )
}

// ── Holdings Table ────────────────────────────────────────────────────────────
function HoldingsTable({ items, isPaper, compareSyms, onCompare, onAnalyze, onRemove, onUpdateItem, earningsFilter, onClearEarningsFilter }: {
  items: WatchItem[]; isPaper?: boolean; compareSyms: string[]
  onCompare: (sym: string) => void; onAnalyze: (sym: string, name: string) => void
  onRemove: (sym: string) => void; onUpdateItem: (sym: string, field: 'entryPrice'|'shares', val: number) => void
  earningsFilter?: boolean; onClearEarningsFilter?: () => void
}) {
  const [search, setSearch] = useState('')
  const [sortCol, setSortCol] = useState('sym')
  const [sortAsc, setSortAsc] = useState(true)
  const [confirmRemove, setConfirmRemove] = useState<string|null>(null)
  const [alertOpen, setAlertOpen] = useState<string|null>(null)

  const hasRadar = items.some(i => i.fromRadar)
  const earningsFiltered = earningsFilter ? items.filter(i => (EARNINGS_DATA[i.sym]?.daysTo ?? 99) <= 7) : items
  const filtered = earningsFiltered.filter(i => i.sym.toLowerCase().includes(search.toLowerCase()) || i.name.toLowerCase().includes(search.toLowerCase()))
  const sorted = [...filtered].sort((a, b) => {
    const qa = MS[a.sym], qb = MS[b.sym]
    let diff = 0
    if (sortCol === 'sym') diff = a.sym.localeCompare(b.sym)
    else if (sortCol === 'price') diff = (qa?.price??0) - (qb?.price??0)
    else if (sortCol === 'changePct') diff = (qa?.changePct??0) - (qb?.changePct??0)
    else if (sortCol === 'mktCap') diff = (qa?.mktCap??0) - (qb?.mktCap??0)
    else if (sortCol === 'radarScore') diff = (a.radarScore??0) - (b.radarScore??0)
    else if (sortCol === 'analystUpside') diff = (qa?.analystUpside??0) - (qb?.analystUpside??0)
    return sortAsc ? diff : -diff
  })

  function Th({ id, label, right=true, center=false }: {id:string;label:string;right?:boolean;center?:boolean}) {
    const active = sortCol === id
    return (
      <th className={`px-3 py-2.5 text-[9px] uppercase tracking-wide font-semibold cursor-pointer select-none whitespace-nowrap ${center?'text-center':right?'text-right':'text-left'}`}
        style={{color:active?'#C9A84C':'var(--text-faint)'}}
        onClick={()=>{ if(sortCol===id) setSortAsc(a=>!a); else {setSortCol(id);setSortAsc(true)} }}>
        {label}{active?(sortAsc?' ↑':' ↓'):''}
      </th>
    )
  }

  return (
    <div className="card overflow-hidden">
      {earningsFilter && (
        <div className="flex items-center gap-2 px-4 py-2" style={{background:'rgba(201,168,76,0.07)',borderBottom:'1px solid rgba(201,168,76,0.25)'}}>
          <span className="text-[11px] font-semibold" style={{color:'var(--gold)'}}>📅 Showing: Earnings This Week</span>
          <button onClick={onClearEarningsFilter} className="ml-auto text-[11px] px-2 py-0.5 rounded" style={{color:'var(--text-faint)',background:'var(--surface2)'}}>✕ Clear</button>
        </div>
      )}
      <div className="flex items-center gap-3 px-4 py-3" style={{borderBottom:'1px solid var(--border-dim)'}}>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg flex-1 max-w-xs" style={{background:'var(--surface2)',border:'1px solid var(--border-dim)'}}>
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" style={{color:'var(--text-faint)',flexShrink:0}}><circle cx="7" cy="7" r="5"/><path d="M11 11l3 3"/></svg>
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Filter stocks…"
            className="bg-transparent text-[12px] outline-none flex-1" style={{color:'var(--text)'}} />
        </div>
        <div className="text-[11px]" style={{color:'var(--text-faint)'}}>{sorted.length} holding{sorted.length!==1?'s':''}</div>
      </div>
      <div className="overflow-x-auto" style={{scrollbarWidth:'thin',scrollbarColor:'var(--border-dim) transparent'}}>
        <table className="min-w-full">
          <thead>
            <tr style={{borderBottom:'1px solid var(--border-dim)',background:'var(--surface2)'}}>
              <Th id="sym"          label="Stock"         right={false} />
              <Th id="price"        label="Price" />
              <Th id="changePct"    label="Today" />
              <th className="px-3 py-2.5 text-[9px] uppercase tracking-wide font-semibold text-center whitespace-nowrap" style={{color:'var(--text-faint)'}}>52W Range</th>
              {hasRadar && <Th id="radarScore" label="Radar" />}
              <Th id="analystUpside" label="Target" />
              <Th id="mktCap"       label="Mkt Cap" />
              <th className="px-3 py-2.5 text-[9px] uppercase tracking-wide text-right font-semibold whitespace-nowrap" style={{color:'var(--text-faint)'}}>Added</th>
              {isPaper && <Th id="entryPrice" label="Entry $" />}
              {isPaper && <Th id="shares"     label="Shares" />}
              {isPaper && <th className="px-3 py-2.5 text-[9px] uppercase tracking-wide text-right font-semibold whitespace-nowrap" style={{color:'var(--text-faint)'}}>P&amp;L</th>}
              <th className="px-3 py-2.5 text-right text-[9px] uppercase tracking-wide font-semibold whitespace-nowrap" style={{color:'var(--text-faint)'}}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((item, i) => {
              const q = MS[item.sym]
              const isLast = i === sorted.length - 1
              const chgColor = (q?.changePct??0) >= 0 ? 'var(--green)' : 'var(--red)'
              const arrow = (q?.changePct??0) >= 0 ? '▲' : '▼'
              const entVal = (item.entryPrice??0)*(item.shares??0)
              const curVal = (q?.price??0)*(item.shares??0)
              const pnl = curVal - entVal
              const pnlPct = entVal > 0 ? (pnl/entVal)*100 : 0
              const upColor = (q?.analystUpside??0) >= 0 ? 'var(--green)' : 'var(--red)'
              return (
                <tr key={item.sym} className="group" style={{borderBottom:isLast?'none':'1px solid var(--border-dim)'}}>
                  {/* Symbol */}
                  <td className="px-3 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      <StockLogo symbol={item.sym} size={28} rounded="rounded-lg" />
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Link href={`/stock/${item.sym}`} className="font-mono text-[12px] font-bold hover:underline" style={{color:'var(--gold)'}}>{item.sym}</Link>
                          {item.fromRadar && <span className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold" style={{background:'rgba(201,168,76,0.15)',color:'#C9A84C',border:'1px solid rgba(201,168,76,0.3)'}}>From Radar</span>}
                        </div>
                        <div className="text-[10px] max-w-[100px] truncate" style={{color:'var(--text-faint)'}}>{item.name}</div>
                      </div>
                    </div>
                  </td>
                  {/* Price */}
                  <td className="px-3 py-3.5 text-right font-mono text-[12px] font-semibold whitespace-nowrap" style={{fontVariantNumeric:'tabular-nums'}}>
                    {q ? fmt$(q.price) : '—'}
                  </td>
                  {/* Today */}
                  <td className="px-3 py-3.5 text-right whitespace-nowrap">
                    <div className="text-[12px] font-semibold" style={{color:chgColor}}>{arrow} {fmtPct(q?.changePct??0)}</div>
                    <div className="text-[10px]" style={{color:chgColor}}>{q?(q.change>=0?'+':'')+fmt$(Math.abs(q.change)):'—'}</div>
                  </td>
                  {/* 52W Range */}
                  <td className="px-3 py-3.5 text-center">
                    {q ? <RangeBar52W lo={q.w52Low} hi={q.w52High} cur={q.price} /> : <span style={{color:'var(--text-faint)'}}>—</span>}
                  </td>
                  {/* Radar Score */}
                  {hasRadar && (
                    <td className="px-3 py-3.5 text-right">
                      {item.radarScore ? <ScoreBadge score={item.radarScore} /> : <span style={{color:'var(--text-faint)'}}>—</span>}
                    </td>
                  )}
                  {/* Analyst Target */}
                  <td className="px-3 py-3.5 text-right whitespace-nowrap">
                    {q ? (
                      <div>
                        <div className="font-mono text-[12px] font-semibold">{fmt$(q.analystTarget)}</div>
                        <div className="text-[10px] font-semibold" style={{color:upColor}}>{fmtPct(q.analystUpside)} upside</div>
                      </div>
                    ) : '—'}
                  </td>
                  {/* Mkt Cap */}
                  <td className="px-3 py-3.5 text-right font-mono text-[11px]" style={{color:'var(--text-dim)'}}>
                    {q ? fmtK(q.mktCap) : '—'}
                  </td>
                  {/* Added On */}
                  <td className="px-3 py-3.5 text-right text-[10px]" style={{color:'var(--text-faint)'}}>
                    {new Date(item.addedOn).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'2-digit'})}
                  </td>
                  {/* Paper: Entry Price */}
                  {isPaper && (
                    <td className="px-3 py-3.5 text-right">
                      <input type="number" value={item.entryPrice??''} onChange={e=>onUpdateItem(item.sym,'entryPrice',parseFloat(e.target.value)||0)}
                        className="w-20 text-right text-[11px] font-mono px-2 py-1 rounded outline-none"
                        style={{background:'var(--surface2)',border:'1px solid var(--border-dim)',color:'var(--text)'}} />
                    </td>
                  )}
                  {/* Paper: Shares */}
                  {isPaper && (
                    <td className="px-3 py-3.5 text-right">
                      <input type="number" value={item.shares??''} onChange={e=>onUpdateItem(item.sym,'shares',parseFloat(e.target.value)||0)}
                        className="w-16 text-right text-[11px] font-mono px-2 py-1 rounded outline-none"
                        style={{background:'var(--surface2)',border:'1px solid var(--border-dim)',color:'var(--text)'}} />
                    </td>
                  )}
                  {/* Paper: P&L */}
                  {isPaper && (
                    <td className="px-3 py-3.5 text-right whitespace-nowrap">
                      <div className="text-[12px] font-bold" style={{color:pnl>=0?'var(--green)':'var(--red)'}}>{pnl>=0?'+':''}{fmt$(pnl)}</div>
                      <div className="text-[10px]" style={{color:pnl>=0?'var(--green)':'var(--red)'}}>{fmtPct(pnlPct)}</div>
                    </td>
                  )}
                  {/* Actions */}
                  <td className="px-3 py-3.5 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={()=>onAnalyze(item.sym,item.name)}
                        className="px-2 py-1 rounded text-[10px] font-semibold transition-all hover:bg-[rgba(201,168,76,0.1)]"
                        style={{border:'1px solid rgba(201,168,76,0.35)',color:'#C9A84C'}}>
                        Analysis →
                      </button>
                      <button onClick={()=>onCompare(item.sym)}
                        className="px-2 py-1 rounded text-[10px] font-semibold transition-all"
                        style={{border:compareSyms.includes(item.sym)?'1px solid rgba(96,165,250,0.45)':'1px solid rgba(255,255,255,0.15)',color:compareSyms.includes(item.sym)?'#60A5FA':'var(--text-dim)',background:compareSyms.includes(item.sym)?'rgba(96,165,250,0.1)':'transparent'}}>
                        {compareSyms.includes(item.sym)?'✓ Cmp':'+ Cmp'}
                      </button>
                      {/* Alert bell */}
                      <div className="relative">
                        <button onClick={()=>setAlertOpen(a=>a===item.sym?null:item.sym)}
                          className="w-7 h-7 rounded flex items-center justify-center text-[14px] relative transition-all"
                          style={{color:alertOpen===item.sym?'#C9A84C':'var(--text-faint)'}}>
                          🔔
                          {item.hasAlert && <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-[#C9A84C]" />}
                        </button>
                        {alertOpen===item.sym && <AlertDropdown sym={item.sym} hasAlert={!!item.hasAlert} onClose={()=>setAlertOpen(null)} />}
                      </div>
                      {/* Remove */}
                      {confirmRemove===item.sym ? (
                        <div className="flex items-center gap-1">
                          <button onClick={()=>{onRemove(item.sym);setConfirmRemove(null)}}
                            className="px-2 py-1 rounded text-[10px] font-bold" style={{background:'rgba(248,113,113,0.15)',color:'#F87171',border:'1px solid rgba(248,113,113,0.3)'}}>
                            Confirm
                          </button>
                          <button onClick={()=>setConfirmRemove(null)} className="text-[11px]" style={{color:'var(--text-faint)'}}>✕</button>
                        </div>
                      ) : (
                        <button onClick={()=>setConfirmRemove(item.sym)}
                          className="w-7 h-7 rounded flex items-center justify-center transition-all text-[13px]"
                          style={{color:'var(--text-faint)'}}
                          onMouseEnter={e=>(e.currentTarget as HTMLElement).style.color='#F87171'}
                          onMouseLeave={e=>(e.currentTarget as HTMLElement).style.color='var(--text-faint)'}>
                          ✕
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {sorted.length === 0 && (
          <div className="py-12 text-center text-[13px]" style={{color:'var(--text-faint)'}}>
            {search ? `No stocks match "${search}"` : 'No stocks yet — click Add Stock to start watching.'}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Charts View ───────────────────────────────────────────────────────────────
function ChartsView({ items, perfRange, setPerfRange }: { items: WatchItem[]; perfRange: string; setPerfRange: (r: string) => void }) {
  const hasRadar = items.some(i => i.fromRadar)
  const sectorMap: Record<string, number> = {}
  items.forEach(item => { sectorMap[item.sector] = (sectorMap[item.sector]??0) + 1 })
  const sectorData = Object.entries(sectorMap).map(([name, value]) => ({ name, value, pct: Math.round((value/items.length)*100) }))
  const perfData = [...items].map(item => ({ sym:item.sym, ret:MS[item.sym]?.returnSinceAdded??0 })).sort((a,b)=>b.ret-a.ret)
  const scatterData = items.filter(i=>i.fromRadar && i.radarScore).map(item => ({ x:item.radarScore??0, y:MS[item.sym]?.returnSinceAdded??0, sym:item.sym }))

  return (
    <div className="grid grid-cols-2 gap-4">
      {/* Perf vs S&P */}
      <div className="card p-4 col-span-2">
        <div className="flex items-center justify-between mb-4">
          <div className="text-[13px] font-semibold">Watchlist Performance vs S&amp;P 500</div>
          <div className="flex gap-1">
            {['1M','3M','6M','1Y'].map(r=>(
              <button key={r} onClick={()=>setPerfRange(r)}
                className="px-2.5 py-1 rounded text-[11px] font-medium transition-all"
                style={{background:perfRange===r?'rgba(201,168,76,0.15)':'transparent',color:perfRange===r?'#C9A84C':'var(--text-faint)',border:perfRange===r?'1px solid rgba(201,168,76,0.3)':'1px solid transparent'}}>
                {r}
              </button>
            ))}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={PERF_DATA[perfRange]}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="d" tick={{fill:'var(--text-faint)',fontSize:10}} axisLine={false} tickLine={false} />
            <YAxis tick={{fill:'var(--text-faint)',fontSize:10}} axisLine={false} tickLine={false} tickFormatter={v=>`${v}%`} />
            <Tooltip contentStyle={{background:'var(--surface2)',border:'1px solid var(--border)',borderRadius:8}} formatter={(v:number)=>[`${v.toFixed(1)}%`]} />
            <Line type="monotone" dataKey="wl" stroke="#C9A84C" strokeWidth={2} dot={false} name="Watchlist" />
            <Line type="monotone" dataKey="spy" stroke="#6B7280" strokeWidth={1.5} dot={false} name="S&P 500" strokeDasharray="5 4" />
          </LineChart>
        </ResponsiveContainer>
        <div className="flex gap-5 mt-2 justify-center">
          <div className="flex items-center gap-1.5 text-[11px]"><div className="w-5 h-0.5 bg-[#C9A84C] rounded" />Watchlist</div>
          <div className="flex items-center gap-1.5 text-[11px]" style={{color:'var(--text-faint)'}}><div className="w-5 h-px bg-[#6B7280]" style={{borderTop:'1px dashed #6B7280',height:0}} />S&P 500</div>
        </div>
      </div>

      {/* Sector Donut */}
      <div className="card p-4">
        <div className="text-[13px] font-semibold mb-3">Sector Allocation</div>
        <ResponsiveContainer width="100%" height={150}>
          <PieChart>
            <Pie data={sectorData} cx="50%" cy="50%" innerRadius={42} outerRadius={65} dataKey="value" stroke="none">
              {sectorData.map(({name},idx)=><Cell key={idx} fill={SECTOR_COLORS[name]??`hsl(${idx*47},60%,50%)`} />)}
            </Pie>
            <Tooltip contentStyle={{background:'var(--surface2)',border:'1px solid var(--border)',borderRadius:8}} formatter={(v,name)=>[`${v} stock${Number(v)!==1?'s':''}`,name]} />
          </PieChart>
        </ResponsiveContainer>
        <div className="flex flex-col gap-1.5 mt-2">
          {sectorData.map(({name,pct},idx)=>(
            <div key={name} className="flex items-center gap-2 text-[11px]">
              <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{background:SECTOR_COLORS[name]??`hsl(${idx*47},60%,50%)`}} />
              <span style={{color:'var(--text-dim)'}}>{name}</span>
              <span className="ml-auto font-semibold" style={{color:'var(--text-faint)'}}>{pct}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* Individual Perf Bar */}
      <div className="card p-4">
        <div className="text-[13px] font-semibold mb-3">Return Since Added</div>
        <ResponsiveContainer width="100%" height={Math.max(160, perfData.length * 34)}>
          <BarChart data={perfData} layout="vertical" margin={{left:4,right:8,top:0,bottom:0}}>
            <XAxis type="number" tick={{fill:'var(--text-faint)',fontSize:9}} axisLine={false} tickLine={false} tickFormatter={v=>`${v}%`} />
            <YAxis type="category" dataKey="sym" tick={{fill:'var(--gold)',fontSize:11,fontWeight:600}} axisLine={false} tickLine={false} width={38} />
            <Tooltip contentStyle={{background:'var(--surface2)',border:'1px solid var(--border)',borderRadius:8}} formatter={(v:number)=>[`${v.toFixed(1)}%`,'Return']} />
            <Bar dataKey="ret" radius={[0,4,4,0]}>
              {perfData.map(({ret},idx)=><Cell key={idx} fill={ret>=0?'#34D399':'#F87171'} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Radar Score Scatter */}
      {hasRadar && scatterData.length > 1 && (
        <div className="card p-4 col-span-2">
          <div className="text-[13px] font-semibold mb-0.5">Are High Radar Scores Delivering?</div>
          <div className="text-[11px] mb-3" style={{color:'var(--text-faint)'}}>Radar Score vs Return Since Signal · gold dot = stock</div>
          <ResponsiveContainer width="100%" height={180}>
            <ScatterChart margin={{left:0,right:8,bottom:20}}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="x" type="number" name="Radar Score" domain={[60,100]} tick={{fill:'var(--text-faint)',fontSize:10}} axisLine={false} tickLine={false} label={{value:'Radar Score',position:'insideBottom',offset:-10,fill:'var(--text-faint)',fontSize:10}} />
              <YAxis dataKey="y" type="number" name="Return" tick={{fill:'var(--text-faint)',fontSize:10}} axisLine={false} tickLine={false} tickFormatter={v=>`${v}%`} />
              <Tooltip contentStyle={{background:'var(--surface2)',border:'1px solid var(--border)',borderRadius:8}} formatter={(v:number,n:string)=>[n==='y'?`${v.toFixed(1)}%`:v,n==='x'?'Radar Score':'Return']} />
              <Scatter data={scatterData} fill="#C9A84C" r={7} />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}

// ── Compare Drawer ────────────────────────────────────────────────────────────
function CompareDrawer({ syms, onRemoveSym, onClose }: { syms: string[]; onRemoveSym: (sym: string) => void; onClose: () => void }) {
  if (syms.length < 2) return null
  const [a, b] = syms
  const qa = MS[a], qb = MS[b]
  const aiSummary = qa && qb
    ? `Based on these metrics, ${a} ${qa.epsGrowth > qb.epsGrowth ? 'shows stronger earnings acceleration' : 'offers a more conservative growth profile'} (EPS growth ${qa.epsGrowth.toFixed(0)}% vs ${qb.epsGrowth.toFixed(0)}%), while ${b} ${qb.pe < qa.pe ? 'trades at a more attractive P/E multiple' : 'commands a premium valuation'} (P/E ${qb.pe.toFixed(1)}x vs ${qa.pe.toFixed(1)}x). ${qa.analystUpside > qb.analystUpside ? a : b} carries higher analyst conviction with ${Math.max(qa.analystUpside,qb.analystUpside).toFixed(1)}% consensus upside.`
    : 'Select 2 or more stocks to see an AI comparison.'

  const chartData = COMPARE_MONTHS.map((m, i) => {
    const pt: Record<string, string|number> = { m }
    syms.forEach(s => { pt[s] = COMPARE_DATA[s]?.[i] ?? 0 })
    return pt
  })
  const metrics = [
    { label:'P/E Ratio',    fn:(s:string) => MS[s]?.pe.toFixed(1) ?? '—' },
    { label:'EPS Growth',   fn:(s:string) => `+${MS[s]?.epsGrowth.toFixed(0)}%` },
    { label:'Rev Growth',   fn:(s:string) => `+${MS[s]?.revGrowth.toFixed(0)}%` },
    { label:'Gross Margin', fn:(s:string) => `${MS[s]?.grossMargin.toFixed(1)}%` },
    { label:'Analyst Target',fn:(s:string) => MS[s] ? fmt$(MS[s].analystTarget) : '—' },
    { label:'Target Upside',fn:(s:string) => MS[s] ? fmtPct(MS[s].analystUpside) : '—' },
    { label:'Return Added', fn:(s:string) => MS[s] ? fmtPct(MS[s].returnSinceAdded) : '—' },
  ]
  return (
    <div className="fixed bottom-0 left-60 right-0 z-[100]" style={{background:'var(--surface2)',borderTop:'1px solid var(--border)',boxShadow:'0 -8px 40px rgba(0,0,0,0.5)'}}>
      <div className="flex items-center justify-between px-6 py-3" style={{borderBottom:'1px solid var(--border-dim)'}}>
        <div className="flex items-center gap-3">
          <span className="text-[13px] font-semibold">Compare</span>
          {syms.map((s,i) => (
            <span key={s} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold"
              style={{background:`${COMPARE_COLORS[i]}22`,color:COMPARE_COLORS[i],border:`1px solid ${COMPARE_COLORS[i]}44`}}>
              {s}
              <button onClick={()=>onRemoveSym(s)} className="text-[10px] ml-1 opacity-60 hover:opacity-100">✕</button>
            </span>
          ))}
          {syms.length < 4 && <span className="text-[10px]" style={{color:'var(--text-faint)'}}>click + Cmp on more stocks (max 4)</span>}
        </div>
        <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/[0.06]" style={{color:'var(--text-faint)'}}>✕</button>
      </div>
      <div className="flex gap-5 px-6 py-4 overflow-x-auto" style={{maxHeight:300,overflowY:'auto'}}>
        {/* AI Summary */}
        <div className="flex-shrink-0 w-56">
          <div className="text-[9px] uppercase tracking-[2px] mb-2" style={{color:'var(--gold)'}}>AI Summary · Claude</div>
          <p className="text-[12px] leading-relaxed" style={{color:'var(--text-dim)'}}>{aiSummary}</p>
        </div>
        {/* Metrics table */}
        <div className="flex-shrink-0">
          <table className="text-[12px]">
            <thead>
              <tr>
                <th className="text-left pr-5 pb-2 text-[9px] uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Metric</th>
                {syms.map((s,i)=><th key={s} className="text-right px-3 pb-2 text-[11px] font-bold" style={{color:COMPARE_COLORS[i]}}>{s}</th>)}
              </tr>
            </thead>
            <tbody>
              {metrics.map(({label,fn})=>(
                <tr key={label} style={{borderBottom:'1px solid rgba(255,255,255,0.04)'}}>
                  <td className="pr-5 py-1.5 whitespace-nowrap text-[11px]" style={{color:'var(--text-faint)'}}>{label}</td>
                  {syms.map((s,i)=><td key={s} className="text-right px-3 py-1.5 font-mono font-semibold whitespace-nowrap text-[11px]" style={{color:COMPARE_COLORS[i]}}>{fn(s)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Mini chart */}
        <div className="flex-1 min-w-[180px]">
          <div className="text-[11px] font-semibold mb-2">6-Month Performance</div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={chartData}>
              <XAxis dataKey="m" tick={{fill:'var(--text-faint)',fontSize:9}} axisLine={false} tickLine={false} />
              <YAxis tick={{fill:'var(--text-faint)',fontSize:9}} axisLine={false} tickLine={false} tickFormatter={v=>`${v}%`} />
              <Tooltip contentStyle={{background:'var(--surface2)',border:'1px solid var(--border)',borderRadius:8}} formatter={(v:number,n:string)=>[`${v.toFixed(1)}%`,n]} />
              {syms.map((s,i)=><Line key={s} type="monotone" dataKey={s} stroke={COMPARE_COLORS[i]} strokeWidth={2} dot={false} name={s} />)}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}

// ── Stock Drawer ──────────────────────────────────────────────────────────────
function StockDrawer({ sym, onClose }: { sym: string; onClose: () => void }) {
  const [tab, setTab] = useState<'overview'|'valuation'|'earnings'|'technicals'|'insider'|'news'>('overview')
  const q = MS[sym]
  const v = VALUATION_EXT[sym]
  const t = TECH_DATA[sym]
  const e = EARNINGS_DATA[sym]
  const a = ANALYST_DATA[sym]
  const ins = INSIDER_DATA[sym]
  if (!q) return null
  const signalColor = (s: string) => s==='Strong Buy'?'#34D399':s==='Buy'?'#60A5FA':s==='Neutral'?'#9CA3AF':s==='Sell'?'#F97316':'#EF4444'
  const tabs: Array<typeof tab> = ['overview','valuation','earnings','technicals','insider','news']
  return (
    <div className="fixed inset-0 z-[150]" onClick={onClose} style={{background:'rgba(0,0,0,0.5)'}}>
      <div className="absolute top-0 right-0 h-full w-[480px] flex flex-col overflow-hidden"
        style={{background:'var(--surface2)',borderLeft:'1px solid var(--border)',boxShadow:'-12px 0 60px rgba(0,0,0,0.6)'}}
        onClick={e=>e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4" style={{borderBottom:'1px solid var(--border-dim)'}}>
          <div className="flex items-center gap-3">
            <StockLogo symbol={sym} size={36} rounded="rounded-xl" />
            <div>
              <div className="font-bold text-[16px]" style={{color:'var(--gold)'}}>{sym}</div>
              <div className="text-[11px]" style={{color:'var(--text-faint)'}}>{q.sector} · {fmt$(q.price)}</div>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/[0.08]" style={{color:'var(--text-faint)'}}>✕</button>
        </div>
        {/* Tabs */}
        <div className="flex gap-0.5 px-4 py-2.5 overflow-x-auto" style={{borderBottom:'1px solid var(--border-dim)',background:'var(--surface)'}}>
          {tabs.map(t2 => (
            <button key={t2} onClick={()=>setTab(t2)}
              className="px-3 py-1 rounded text-[11px] font-medium capitalize transition-all flex-shrink-0"
              style={{background:tab===t2?'rgba(201,168,76,0.15)':'transparent',color:tab===t2?'#C9A84C':'var(--text-faint)',border:tab===t2?'1px solid rgba(201,168,76,0.3)':'1px solid transparent'}}>
              {t2}
            </button>
          ))}
        </div>
        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5" style={{scrollbarWidth:'thin',scrollbarColor:'var(--border-dim) transparent'}}>
          {tab==='overview' && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                {[{l:'Today',v:`${fmtPct(q.changePct)}`,c:q.changePct>=0?'var(--green)':'var(--red)'},{l:'Mkt Cap',v:fmtK(q.mktCap),c:'var(--text)'},{l:'Gross Margin',v:`${q.grossMargin.toFixed(1)}%`,c:'var(--gold)'},{l:'EPS Growth',v:`+${q.epsGrowth.toFixed(0)}%`,c:'#34D399'}].map(x=>(
                  <div key={x.l} className="rounded-xl p-3" style={{background:'rgba(255,255,255,0.03)',border:'1px solid var(--border-dim)'}}>
                    <div className="text-[9px] uppercase tracking-wide mb-1" style={{color:'var(--text-faint)'}}>{x.l}</div>
                    <div className="text-[15px] font-bold" style={{color:x.c}}>{x.v}</div>
                  </div>
                ))}
              </div>
              {a && <div className="rounded-xl p-4" style={{background:'rgba(201,168,76,0.05)',border:'1px solid rgba(201,168,76,0.12)'}}>
                <div className="text-[9px] uppercase tracking-wide mb-2" style={{color:'var(--gold)'}}>Analyst Consensus</div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[14px]" style={{color:signalColor(a.consensus)}}>{a.consensus}</span>
                  <span className="text-[11px]" style={{color:'var(--text-faint)'}}>{a.analysts} analysts · PT {fmt$(a.targetMid)}</span>
                </div>
                <div className="text-[10px] mt-1" style={{color:'var(--text-faint)'}}>{a.recentAction}</div>
              </div>}
              {t && <div className="rounded-xl p-4" style={{background:'rgba(255,255,255,0.03)',border:'1px solid var(--border-dim)'}}>
                <div className="text-[9px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Technical Signal</div>
                <div className="flex items-center gap-3">
                  <span className="text-[13px] font-bold px-2.5 py-1 rounded-full" style={{background:`${signalColor(t.signal)}22`,color:signalColor(t.signal),border:`1px solid ${signalColor(t.signal)}44`}}>{t.signal}</span>
                  <span className="text-[11px]" style={{color:'var(--text-faint)'}}>RSI {t.rsi.toFixed(1)} · vs 50D {t.vs50ma>0?'+':''}{t.vs50ma.toFixed(1)}%</span>
                </div>
              </div>}
            </div>
          )}
          {tab==='valuation' && v && (
            <div className="flex flex-col gap-2">
              {[{l:'P/E Ratio',v:v.pe.toFixed(1)},{l:'Fwd P/E',v:v.fwdPe.toFixed(1)},{l:'P/S',v:v.ps.toFixed(1)},{l:'P/B',v:v.pb.toFixed(1)},{l:'PEG',v:v.peg.toFixed(2)},{l:'P/FCF',v:v.pfcf.toFixed(1)},{l:'FCF Yield',v:`${v.fcfYield.toFixed(1)}%`},{l:'vs 52W High',v:`${v.w52HighPct.toFixed(1)}%`}].map(row=>(
                <div key={row.l} className="flex items-center justify-between px-3 py-2.5 rounded-lg" style={{background:'rgba(255,255,255,0.03)',border:'1px solid var(--border-dim)'}}>
                  <span className="text-[12px]" style={{color:'var(--text-dim)'}}>{row.l}</span>
                  <span className="font-mono font-semibold text-[13px]">{row.v}</span>
                </div>
              ))}
            </div>
          )}
          {tab==='earnings' && e && (
            <div className="flex flex-col gap-3">
              <div className="rounded-xl p-4" style={{background:e.daysTo<=14?'rgba(201,168,76,0.08)':'rgba(255,255,255,0.03)',border:`1px solid ${e.daysTo<=14?'rgba(201,168,76,0.25)':'var(--border-dim)'}`}}>
                <div className="text-[9px] uppercase tracking-wide mb-1" style={{color:e.daysTo<=14?'#C9A84C':'var(--text-faint)'}}>Next Earnings</div>
                <div className="text-[18px] font-bold">{e.nextDate}</div>
                <div className="text-[11px] mt-0.5" style={{color:'var(--text-faint)'}}>{e.daysTo} days away</div>
              </div>
              {[{l:'Last EPS Beat/Miss',v:`${e.lastBeat>0?'+':''}${e.lastBeat.toFixed(1)}%`,c:e.lastBeat>0?'#34D399':'#F87171'},{l:'EPS Growth YoY',v:`${e.epsGrowthYoY>0?'+':''}${e.epsGrowthYoY.toFixed(0)}%`,c:e.epsGrowthYoY>0?'#34D399':'#F87171'},{l:'Rev Growth YoY',v:`+${e.revGrowthYoY.toFixed(1)}%`,c:'#60A5FA'},{l:'Estimate Trend',v:e.estTrend,c:e.estTrend==='Rising'?'#34D399':e.estTrend==='Falling'?'#F87171':'#9CA3AF'}].map(row=>(
                <div key={row.l} className="flex items-center justify-between px-3 py-2.5 rounded-lg" style={{background:'rgba(255,255,255,0.03)',border:'1px solid var(--border-dim)'}}>
                  <span className="text-[12px]" style={{color:'var(--text-dim)'}}>{row.l}</span>
                  <span className="font-semibold text-[13px]" style={{color:row.c}}>{row.v}</span>
                </div>
              ))}
            </div>
          )}
          {tab==='technicals' && t && (
            <div className="flex flex-col gap-2">
              <div className="rounded-xl p-4 mb-2" style={{background:`${signalColor(t.signal)}11`,border:`1px solid ${signalColor(t.signal)}33`}}>
                <div className="text-[10px] uppercase tracking-wide mb-1" style={{color:'var(--text-faint)'}}>Overall Signal</div>
                <div className="text-[20px] font-bold" style={{color:signalColor(t.signal)}}>{t.signal}</div>
              </div>
              {[{l:'RSI (14)',v:t.rsi.toFixed(1),note:t.rsi>70?'Overbought':t.rsi<30?'Oversold':'Neutral'},{l:'vs 50D MA',v:`${t.vs50ma>0?'+':''}${t.vs50ma.toFixed(1)}%`,note:t.vs50ma>0?'Above':'Below'},{l:'vs 200D MA',v:`${t.vs200ma>0?'+':''}${t.vs200ma.toFixed(1)}%`,note:t.vs200ma>0?'Uptrend':'Downtrend'},{l:'Volume Trend',v:t.volTrend,note:''}].map(row=>(
                <div key={row.l} className="flex items-center justify-between px-3 py-2.5 rounded-lg" style={{background:'rgba(255,255,255,0.03)',border:'1px solid var(--border-dim)'}}>
                  <span className="text-[12px]" style={{color:'var(--text-dim)'}}>{row.l}</span>
                  <div className="text-right">
                    <div className="font-mono font-semibold text-[13px]">{row.v}</div>
                    {row.note && <div className="text-[9px]" style={{color:'var(--text-faint)'}}>{row.note}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
          {tab==='insider' && (
            <div className="flex flex-col gap-2">
              {(ins ?? []).map((r,i) => (
                <div key={i} className="rounded-xl p-3" style={{background:'rgba(255,255,255,0.03)',border:'1px solid var(--border-dim)',borderLeft:`3px solid ${r.type==='Buy'?'#34D399':'#F87171'}`}}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[12px] font-semibold">{r.executive}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{background:r.type==='Buy'?'rgba(52,211,153,0.15)':'rgba(248,113,113,0.15)',color:r.type==='Buy'?'#34D399':'#F87171'}}>{r.type}</span>
                  </div>
                  <div className="text-[10px]" style={{color:'var(--text-faint)'}}>{r.title} · {r.shares.toLocaleString()} shares · {fmtK(r.value)} · {r.date}</div>
                </div>
              ))}
              {(!ins || ins.length===0) && <div className="text-center py-8 text-[12px]" style={{color:'var(--text-faint)'}}>No recent insider activity</div>}
            </div>
          )}
          {tab==='news' && (
            <div className="flex flex-col gap-3">
              {[{h:'Strong earnings beat drives momentum',src:'Bloomberg',t:'2h ago',pos:true},{h:`${sym} raises full-year guidance on AI tailwinds`,src:'Reuters',t:'5h ago',pos:true},{h:'Analyst upgrades to Strong Buy ahead of catalyst',src:'WSJ',t:'1d ago',pos:true}].map((n,i)=>(
                <div key={i} className="rounded-xl p-3 cursor-pointer hover:bg-white/[0.03] transition-colors" style={{background:'rgba(255,255,255,0.02)',border:'1px solid var(--border-dim)'}}>
                  <div className="text-[12px] font-medium mb-1.5" style={{color:'var(--text)'}}>{n.h}</div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px]" style={{color:'var(--text-faint)'}}>{n.src}</span>
                    <span className="text-[10px]" style={{color:'var(--text-faint)'}}>·</span>
                    <span className="text-[10px]" style={{color:'var(--text-faint)'}}>{n.t}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        {/* Footer */}
        <div className="px-5 py-4 flex gap-2" style={{borderTop:'1px solid var(--border-dim)'}}>
          <Link href={`/stock/${sym}`} className="flex-1 py-2.5 rounded-lg text-[12px] font-semibold text-center transition-all"
            style={{background:'rgba(201,168,76,0.15)',border:'1px solid rgba(201,168,76,0.35)',color:'#C9A84C'}}>
            View Full AI Analysis →
          </Link>
          <Link href={`/portfolio-compare?wl=custom`} className="px-4 py-2.5 rounded-lg text-[12px] font-semibold text-center transition-all"
            style={{background:'rgba(255,255,255,0.06)',border:'1px solid var(--border-dim)',color:'var(--text-dim)'}}>
            Compare vs Portfolio →
          </Link>
        </div>
      </div>
    </div>
  )
}

// ── Analysis Tab ──────────────────────────────────────────────────────────────
function AnalysisTab({ items, listName, isPaper, onOpenDrawer, onEarningsFilter }: {
  items: WatchItem[]; listName: string; isPaper?: boolean; onOpenDrawer: (sym: string) => void
  onEarningsFilter?: () => void
}) {
  const [openPanels, setOpenPanels] = useState<Record<string,boolean>>({health:true,valuation:true,momentum:false,earnings:false,analyst:false,insider:false,outlook:true,scenario:true,dna:false,risk:false})
  const [buysOnly, setBuysOnly] = useState(false)
  const [bearProb, setBearProb] = useState(25)
  const [bullProb, setBullProb] = useState(25)

  const toggle = (id: string) => setOpenPanels(p=>({...p,[id]:!p[id]}))

  // Health score
  const valid = items.filter(i=>MS[i.sym])
  const avgGM = valid.length ? valid.reduce((s,i)=>s+(MS[i.sym]?.grossMargin??0),0)/valid.length : 0
  const avgEG = valid.length ? valid.reduce((s,i)=>s+Math.min(MS[i.sym]?.epsGrowth??0,200),0)/valid.length : 0
  const avgUp = valid.length ? valid.reduce((s,i)=>s+(MS[i.sym]?.analystUpside??0),0)/valid.length : 0
  const avgBeta = valid.length ? valid.reduce((s,i)=>s+(MS[i.sym]?.changePct??0),0)/valid.length : 0
  const sectors = [...new Set(items.map(i=>i.sector))]
  const healthScore = Math.min(avgGM/70*100*0.35 + Math.min(avgEG/100*100,100)*0.30 + Math.max(avgUp/20*100,0)*0.20 + (sectors.length/5*100)*0.15, 100)
  const grade = healthScore>=80?'A':healthScore>=65?'B':healthScore>=50?'C':'D'
  const gradeColor = grade==='A'?'#34D399':grade==='B'?'#60A5FA':grade==='C'?'#F59E0B':'#EF4444'

  // Sector distribution for bar
  const sectorMap: Record<string,number> = {}
  items.forEach(i=>{sectorMap[i.sector]=(sectorMap[i.sector]??0)+1})
  const sectorArr = Object.entries(sectorMap).sort((a,b)=>b[1]-a[1])
  const topSector = sectorArr[0]?.[0] ?? ''
  const topConc = sectorArr[0] ? Math.round(sectorArr[0][1]/items.length*100) : 0

  // Scenario / DCF helpers
  const baseProb = Math.max(0, 100 - bearProb - bullProb)
  const probWeightedCagr = (-0.05 * bearProb/100) + (0.10 * baseProb/100) + (0.20 * bullProb/100)
  function impliedGrowth(sym: string): number {
    const v = VALUATION_EXT[sym]; if (!v) return 0.10
    const {pe, fwdPe} = v
    return (pe > fwdPe && fwdPe > 0) ? Math.min(Math.max((pe/fwdPe-1)/2, 0.05), 0.30) : 0.10
  }
  function qualityStars(sym: string): number {
    const p = PROFILE_EXT[sym]; if (!p) return 0
    const q = MS[sym]; if (!q) return 0
    let s = 0
    if (q.grossMargin > 40) s++; if (q.grossMargin > 60) s++
    if (p.roe > 0.15) s++; if (p.roe > 0.25) s++
    if (p.currentRatio > 1.5) s++
    return s
  }
  function moatLabel(sym: string) { const gm = MS[sym]?.grossMargin??0; return gm>50?'Wide':gm>30?'Narrow':'None' }
  function moatColor(sym: string) { const gm = MS[sym]?.grossMargin??0; return gm>50?'#34D399':gm>30?'var(--gold)':'var(--text-faint)' }

  // Paper portfolio total value for scenario
  const paperTotal = isPaper ? items.reduce((s,i) => s + (MS[i.sym]?.price??0)*(i.shares??0), 0) : 0
  const scenarioBase = isPaper ? paperTotal : 100000 // notional $100k for non-paper

  // Panel header helper
  function PanelHeader({id,title,badge}:{id:string;title:string;badge?:string}) {
    return (
      <button onClick={()=>toggle(id)} className="w-full flex items-center justify-between px-4 py-3 group"
        style={{borderBottom:openPanels[id]?'1px solid var(--border-dim)':'none'}}>
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-semibold">{title}</span>
          {badge && <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{background:'rgba(201,168,76,0.15)',color:'#C9A84C',border:'1px solid rgba(201,168,76,0.2)'}}>{badge}</span>}
        </div>
        <span className="text-[11px] transition-transform" style={{color:'var(--text-faint)',transform:openPanels[id]?'rotate(180deg)':'none'}}>▾</span>
      </button>
    )
  }

  const signalColor = (s: string) => s==='Strong Buy'?'#34D399':s==='Buy'?'#60A5FA':s==='Neutral'?'#9CA3AF':s==='Sell'?'#F97316':'#EF4444'

  return (
    <div className="flex flex-col gap-4">

      {/* Quick Actions Bar */}
      <div className="flex items-center gap-2 flex-wrap">
        <Link href={`/portfolio-compare?wl=${items[0]?.sym??''}`}
          className="px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1.5"
          style={{background:'rgba(201,168,76,0.15)',border:'1px solid rgba(201,168,76,0.35)',color:'#C9A84C'}}>
          ⇄ Compare in Portfolio Compare →
        </Link>
        {[
          {label:'📡 Run Radar', action:()=>{}},
          {label:'⬇ Export CSV', action:()=>{
            const header = ['Ticker','Company','Price','Today Change %','Target Price','Analyst Upside %','Mkt Cap','Date Added']
            const rows = items.map(i => {
              const q = MS[i.sym]
              return [
                i.sym,
                `"${i.name}"`,
                q?.price ?? '',
                q?.changePct ?? '',
                q?.analystTarget ?? '',
                q?.analystUpside ?? '',
                q ? (q.mktCap >= 1e12 ? (q.mktCap/1e12).toFixed(2)+'T' : (q.mktCap/1e9).toFixed(1)+'B') : '',
                i.addedOn,
              ].join(',')
            })
            const csv = [header.join(','), ...rows].join('\n')
            const blob = new Blob([csv], {type:'text/csv'})
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `${listName.replace(/\s+/g,'-')}-${new Date().toISOString().split('T')[0]}.csv`
            a.click()
            URL.revokeObjectURL(url)
          }},
          {label:'📅 Earnings This Week', action: onEarningsFilter ?? (()=>{})},
        ].map(btn=>(
          <button key={btn.label} onClick={btn.action}
            className="px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all"
            style={{background:'rgba(255,255,255,0.05)',border:'1px solid var(--border-dim)',color:'var(--text-dim)'}}>
            {btn.label}
          </button>
        ))}
      </div>

      {/* Panel A: Health Score */}
      <div className="card overflow-hidden">
        <PanelHeader id="health" title="Watchlist Health Score" badge={`Grade ${grade}`} />
        {openPanels.health && (
          <div className="p-4 flex flex-col gap-4">
            <div className="flex items-center gap-6">
              {/* Circular score */}
              <div className="relative flex-shrink-0" style={{width:88,height:88}}>
                <svg width="88" height="88" viewBox="0 0 88 88">
                  <circle cx="44" cy="44" r="36" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7"/>
                  <circle cx="44" cy="44" r="36" fill="none" stroke={gradeColor} strokeWidth="7" strokeLinecap="round"
                    strokeDasharray={`${2*Math.PI*36}`} strokeDashoffset={`${2*Math.PI*36*(1-healthScore/100)}`}
                    transform="rotate(-90 44 44)" style={{transition:'stroke-dashoffset 0.6s ease'}}/>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <div className="text-[20px] font-black" style={{color:gradeColor}}>{grade}</div>
                  <div className="text-[10px]" style={{color:'var(--text-faint)'}}>{healthScore.toFixed(0)}/100</div>
                </div>
              </div>
              {/* 4 KPI cards */}
              <div className="grid grid-cols-2 gap-2 flex-1">
                {[
                  {l:'Avg Gross Margin', v:`${avgGM.toFixed(1)}%`, c:'var(--gold)'},
                  {l:'Top Sector Conc.', v:`${topConc}% ${topSector.split(' ')[0]}`, c:'#60A5FA'},
                  {l:'Avg EPS Growth',   v:`+${Math.min(avgEG,999).toFixed(0)}%`, c:'#34D399'},
                  {l:'Analyst Upside',   v:fmtPct(avgUp), c:avgUp>=0?'#34D399':'#F87171'},
                ].map(k=>(
                  <div key={k.l} className="rounded-lg p-2.5" style={{background:'rgba(255,255,255,0.03)',border:'1px solid var(--border-dim)'}}>
                    <div className="text-[9px] uppercase tracking-wide mb-0.5" style={{color:'var(--text-faint)'}}>{k.l}</div>
                    <div className="text-[13px] font-bold" style={{color:k.c}}>{k.v}</div>
                  </div>
                ))}
              </div>
            </div>
            {/* Sector bar */}
            <div>
              <div className="text-[10px] uppercase tracking-wide mb-2" style={{color:'var(--text-faint)'}}>Sector Allocation</div>
              <div className="flex h-3 rounded-full overflow-hidden gap-0.5">
                {sectorArr.map(([name,count])=>(
                  <div key={name} title={`${name}: ${Math.round(count/items.length*100)}%`}
                    style={{width:`${count/items.length*100}%`,background:SECTOR_COLORS[name]??'#6B7280',minWidth:4}} />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
                {sectorArr.slice(0,5).map(([name,count])=>(
                  <div key={name} className="flex items-center gap-1 text-[10px]">
                    <div className="w-2 h-2 rounded-sm" style={{background:SECTOR_COLORS[name]??'#6B7280'}} />
                    <span style={{color:'var(--text-faint)'}}>{name.split(' ')[0]} {Math.round(count/items.length*100)}%</span>
                  </div>
                ))}
              </div>
            </div>
            {/* Improvement bullets */}
            <div className="flex flex-col gap-2">
              <div className="text-[10px] uppercase tracking-wide mb-1" style={{color:'var(--text-faint)'}}>Improvement Opportunities</div>
              {[
                topConc>40 ? {text:`Reduce ${topSector} concentration from ${topConc}% → target <30%`, pts:'+8 pts'} : null,
                avgGM<50 ? {text:`Avg gross margin ${avgGM.toFixed(0)}% is below 50% threshold — consider higher-quality names`, pts:'+6 pts'} : null,
                items.length<5 ? {text:'Add 2+ more positions for better diversification', pts:'+10 pts'} : null,
                avgUp<5 ? {text:'Many holdings near analyst consensus — look for higher-upside opportunities', pts:'+5 pts'} : null,
              ].filter(Boolean).slice(0,3).map((tip,i)=>(
                <div key={i} className="flex items-start gap-2.5 px-3 py-2 rounded-lg" style={{background:'rgba(201,168,76,0.05)',border:'1px solid rgba(201,168,76,0.1)'}}>
                  <div className="flex-1 text-[11px]" style={{color:'var(--text-dim)'}}>{tip!.text}</div>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{background:'rgba(52,211,153,0.15)',color:'#34D399',border:'1px solid rgba(52,211,153,0.25)'}}>{tip!.pts}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Panel B: Valuation Deep Dive */}
      <div className="card overflow-hidden">
        <PanelHeader id="valuation" title="Valuation Deep Dive" />
        {openPanels.valuation && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-[11px]">
              <thead>
                <tr style={{background:'var(--surface)',borderBottom:'1px solid var(--border-dim)'}}>
                  {['Symbol','P/E','Fwd P/E','P/S','P/B','PEG','P/FCF','FCF Yield','vs 52W Hi'].map(h=>(
                    <th key={h} className={`px-3 py-2.5 font-semibold text-[9px] uppercase tracking-wide whitespace-nowrap ${h==='Symbol'?'text-left':'text-right'}`} style={{color:'var(--text-faint)'}}>{h}</th>
                  ))}
                  <th className="px-3 py-2.5 text-right text-[9px] uppercase tracking-wide font-semibold" style={{color:'var(--text-faint)'}}>Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item,i)=>{
                  const v2 = VALUATION_EXT[item.sym]
                  const isLast = i===items.length-1
                  if (!v2) return null
                  const pegColor = v2.peg<=1?'#34D399':v2.peg<=2?'#F59E0B':'#F87171'
                  const fcfColor = v2.fcfYield>=3?'#34D399':v2.fcfYield>=1.5?'#F59E0B':'#9CA3AF'
                  return (
                    <tr key={item.sym} className="hover:bg-white/[0.02] cursor-pointer" style={{borderBottom:isLast?'none':'1px solid var(--border-dim)'}} onClick={()=>onOpenDrawer(item.sym)}>
                      <td className="px-3 py-2.5"><span className="font-mono font-bold text-[11px]" style={{color:'var(--gold)'}}>{item.sym}</span></td>
                      <td className="px-3 py-2.5 text-right font-mono">{v2.pe.toFixed(1)}x</td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:'#60A5FA'}}>{v2.fwdPe.toFixed(1)}x</td>
                      <td className="px-3 py-2.5 text-right font-mono">{v2.ps.toFixed(1)}x</td>
                      <td className="px-3 py-2.5 text-right font-mono">{v2.pb.toFixed(1)}x</td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:pegColor}}>{v2.peg.toFixed(2)}</td>
                      <td className="px-3 py-2.5 text-right font-mono">{v2.pfcf.toFixed(1)}x</td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:fcfColor}}>{v2.fcfYield.toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:v2.w52HighPct>=-5?'#F59E0B':'var(--text-faint)'}}>{v2.w52HighPct.toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right"><button className="text-[9px] px-1.5 py-0.5 rounded" style={{background:'rgba(255,255,255,0.06)',color:'var(--text-faint)'}}>Details →</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Panel C: Momentum & Technicals */}
      <div className="card overflow-hidden">
        <PanelHeader id="momentum" title="Momentum & Technicals" />
        {openPanels.momentum && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-[11px]">
              <thead>
                <tr style={{background:'var(--surface)',borderBottom:'1px solid var(--border-dim)'}}>
                  {['Symbol','RSI 14','vs 50D MA','vs 200D MA','Volume','Signal'].map(h=>(
                    <th key={h} className={`px-3 py-2.5 font-semibold text-[9px] uppercase tracking-wide whitespace-nowrap ${h==='Symbol'?'text-left':'text-right'}`} style={{color:'var(--text-faint)'}}>{h}</th>
                  ))}
                  <th className="px-3 py-2.5 text-right text-[9px] uppercase tracking-wide font-semibold" style={{color:'var(--text-faint)'}}>Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item,i)=>{
                  const t2 = TECH_DATA[item.sym]
                  if (!t2) return null
                  const isLast = i===items.length-1
                  const rsiColor = t2.rsi>70?'#EF4444':t2.rsi<30?'#34D399':'var(--text)'
                  const maColor = (v:number) => v>0?'#34D399':v<0?'#F87171':'var(--text-faint)'
                  return (
                    <tr key={item.sym} className="hover:bg-white/[0.02] cursor-pointer" style={{borderBottom:isLast?'none':'1px solid var(--border-dim)'}} onClick={()=>onOpenDrawer(item.sym)}>
                      <td className="px-3 py-2.5"><span className="font-mono font-bold" style={{color:'var(--gold)'}}>{item.sym}</span></td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:rsiColor}}>{t2.rsi.toFixed(1)}</td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:maColor(t2.vs50ma)}}>{t2.vs50ma>0?'+':''}{t2.vs50ma.toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:maColor(t2.vs200ma)}}>{t2.vs200ma>0?'+':''}{t2.vs200ma.toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right text-[10px]" style={{color:'var(--text-faint)'}}>{t2.volTrend}</td>
                      <td className="px-3 py-2.5 text-right">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{background:`${signalColor(t2.signal)}20`,color:signalColor(t2.signal),border:`1px solid ${signalColor(t2.signal)}40`}}>{t2.signal}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right"><button className="text-[9px] px-1.5 py-0.5 rounded" style={{background:'rgba(255,255,255,0.06)',color:'var(--text-faint)'}}>Details →</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Panel D: Earnings Radar */}
      <div className="card overflow-hidden">
        <PanelHeader id="earnings" title="Earnings Radar" badge={`${items.filter(i=>(EARNINGS_DATA[i.sym]?.daysTo??99)<=14).length} upcoming <14d`} />
        {openPanels.earnings && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-[11px]">
              <thead>
                <tr style={{background:'var(--surface)',borderBottom:'1px solid var(--border-dim)'}}>
                  {['Symbol','Next Earnings','Days','Last Beat','EPS Growth','Rev Growth','Est Trend'].map(h=>(
                    <th key={h} className={`px-3 py-2.5 font-semibold text-[9px] uppercase tracking-wide whitespace-nowrap ${h==='Symbol'?'text-left':'text-right'}`} style={{color:'var(--text-faint)'}}>{h}</th>
                  ))}
                  <th className="px-3 py-2.5 text-right text-[9px] font-semibold uppercase tracking-wide" style={{color:'var(--text-faint)'}}>Action</th>
                </tr>
              </thead>
              <tbody>
                {[...items].sort((a,b)=>(EARNINGS_DATA[a.sym]?.daysTo??999)-(EARNINGS_DATA[b.sym]?.daysTo??999)).map((item,i,arr)=>{
                  const e2 = EARNINGS_DATA[item.sym]
                  if (!e2) return null
                  const isLast = i===arr.length-1
                  const isHot = e2.daysTo<=14
                  return (
                    <tr key={item.sym} className="hover:bg-white/[0.02] cursor-pointer" style={{borderBottom:isLast?'none':'1px solid var(--border-dim)',background:isHot?'rgba(201,168,76,0.03)':undefined}} onClick={()=>onOpenDrawer(item.sym)}>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold" style={{color:'var(--gold)'}}>{item.sym}</span>
                          {isHot && <span className="text-[8px] px-1 py-0.5 rounded" style={{background:'rgba(201,168,76,0.2)',color:'#C9A84C'}}>HOT</span>}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold">{e2.nextDate}</td>
                      <td className="px-3 py-2.5 text-right" style={{color:isHot?'#C9A84C':'var(--text-faint)'}}>{e2.daysTo}d</td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:e2.lastBeat>=0?'#34D399':'#F87171'}}>{e2.lastBeat>0?'+':''}{e2.lastBeat.toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:e2.epsGrowthYoY>=0?'#34D399':'#F87171'}}>{e2.epsGrowthYoY>0?'+':''}{e2.epsGrowthYoY.toFixed(0)}%</td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:'#60A5FA'}}>+{e2.revGrowthYoY.toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right">
                        <span className="text-[10px] font-semibold" style={{color:e2.estTrend==='Rising'?'#34D399':e2.estTrend==='Falling'?'#F87171':'#9CA3AF'}}>{e2.estTrend}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right"><button className="text-[9px] px-1.5 py-0.5 rounded" style={{background:'rgba(255,255,255,0.06)',color:'var(--text-faint)'}}>Details →</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Panel E: Analyst Consensus Cards */}
      <div className="card overflow-hidden">
        <PanelHeader id="analyst" title="Analyst Consensus" />
        {openPanels.analyst && (
          <div className="p-4 grid grid-cols-3 gap-3">
            {items.map(item=>{
              const a2 = ANALYST_DATA[item.sym]
              const q2 = MS[item.sym]
              if (!a2 || !q2) return null
              const sc = signalColor(a2.consensus)
              const rangePct = a2.targetHigh>a2.targetLow ? (q2.price-a2.targetLow)/(a2.targetHigh-a2.targetLow)*100 : 50
              return (
                <button key={item.sym} onClick={()=>onOpenDrawer(item.sym)}
                  className="rounded-xl p-3 text-left hover:bg-white/[0.03] transition-colors"
                  style={{background:'rgba(255,255,255,0.02)',border:'1px solid var(--border-dim)'}}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono font-bold text-[12px]" style={{color:'var(--gold)'}}>{item.sym}</span>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{background:`${sc}20`,color:sc,border:`1px solid ${sc}40`}}>{a2.consensus}</span>
                  </div>
                  <div className="font-bold text-[14px] mb-0.5">{fmt$(a2.targetMid)}</div>
                  <div className="text-[9px] mb-2" style={{color:'var(--text-faint)'}}>{fmt$(a2.targetLow)} — {fmt$(a2.targetHigh)} · {a2.analysts} analysts</div>
                  {/* Range bar */}
                  <div className="relative h-1.5 rounded-full mb-2" style={{background:'rgba(255,255,255,0.08)'}}>
                    <div className="absolute h-full rounded-full" style={{width:`${Math.min(rangePct,100)}%`,background:sc}} />
                    <div className="absolute w-2 h-2 rounded-full -top-0.5 -ml-1 bg-white" style={{left:`${Math.min(rangePct,100)}%`,border:`1px solid ${sc}`}} />
                  </div>
                  <div className="text-[9px]" style={{color:'var(--text-faint)'}}>{a2.recentAction}</div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Panel F: Insider Activity */}
      <div className="card overflow-hidden">
        <PanelHeader id="insider" title="Insider Activity" />
        {openPanels.insider && (
          <div>
            <div className="flex items-center gap-3 px-4 py-2.5" style={{borderBottom:'1px solid var(--border-dim)',background:'var(--surface)'}}>
              <button onClick={()=>setBuysOnly(b=>!b)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-all"
                style={{background:buysOnly?'rgba(52,211,153,0.15)':'transparent',border:buysOnly?'1px solid rgba(52,211,153,0.3)':'1px solid var(--border-dim)',color:buysOnly?'#34D399':'var(--text-faint)'}}>
                <div className="w-1.5 h-1.5 rounded-full" style={{background:buysOnly?'#34D399':'var(--text-faint)'}} />
                Buys Only
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-[11px]">
                <thead>
                  <tr style={{background:'var(--surface)',borderBottom:'1px solid var(--border-dim)'}}>
                    {['Symbol','Executive','Title','Type','Shares','Value','Date'].map(h=>(
                      <th key={h} className={`px-3 py-2.5 font-semibold text-[9px] uppercase tracking-wide whitespace-nowrap ${h==='Symbol'||h==='Executive'||h==='Title'?'text-left':'text-right'}`} style={{color:'var(--text-faint)'}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.flatMap(item=>(INSIDER_DATA[item.sym]??[]).filter(r=>!buysOnly||r.type==='Buy').map((r,j)=>({...r,sym:item.sym,key:`${item.sym}-${j}`}))).map((row,i,arr)=>{
                    const isLast = i===arr.length-1
                    return (
                      <tr key={row.key} className="hover:bg-white/[0.02] cursor-pointer" style={{borderBottom:isLast?'none':'1px solid var(--border-dim)',borderLeft:`3px solid ${row.type==='Buy'?'#34D399':'#F87171'}`}} onClick={()=>onOpenDrawer(row.sym)}>
                        <td className="px-3 py-2.5 font-mono font-bold" style={{color:'var(--gold)'}}>{row.sym}</td>
                        <td className="px-3 py-2.5" style={{color:'var(--text-dim)'}}>{row.executive}</td>
                        <td className="px-3 py-2.5 text-[10px]" style={{color:'var(--text-faint)'}}>{row.title}</td>
                        <td className="px-3 py-2.5 text-right">
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{background:row.type==='Buy'?'rgba(52,211,153,0.15)':'rgba(248,113,113,0.15)',color:row.type==='Buy'?'#34D399':'#F87171'}}>{row.type}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">{row.shares.toLocaleString()}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{fmtK(row.value)}</td>
                        <td className="px-3 py-2.5 text-right text-[10px]" style={{color:'var(--text-faint)'}}>{row.date}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ── Panel G: 5-Year Outlook ────────────────────────────────────────── */}
      <div className="card overflow-hidden">
        <PanelHeader id="outlook" title="5-Year Outlook" badge="DCF Bear / Base / Bull" />
        {openPanels.outlook && (
          <div className="p-4">
            <p className="text-[11px] mb-4" style={{color:'var(--text-faint)'}}>
              Growth rate implied from P/E → Fwd P/E compression. Bear = 60% of base · Bull = 160% of base.
              {isPaper ? ` Values use actual position sizes.` : ' Based on equal-weight $10,000 per position.'}
            </p>
            <div className="flex gap-3 overflow-x-auto pb-2" style={{scrollbarWidth:'thin',scrollbarColor:'var(--border-dim) transparent'}}>
              {[...items].filter(i=>MS[i.sym]).sort((a,b)=>impliedGrowth(b.sym)-impliedGrowth(a.sym)).map(item=>{
                const q = MS[item.sym]!
                const g = impliedGrowth(item.sym)
                const posVal = isPaper && item.entryPrice && item.shares
                  ? q.price * item.shares
                  : 10000
                const base5 = posVal * Math.pow(1+g, 5)
                const bear5 = posVal * Math.pow(1+g*0.6, 5)
                const bull5 = posVal * Math.pow(1+g*1.6, 5)
                const upside = (base5-posVal)/posVal*100
                const uColor = upside>50?'#34D399':'var(--gold)'
                return (
                  <button key={item.sym} onClick={()=>onOpenDrawer(item.sym)}
                    className="rounded-xl p-4 flex-shrink-0 w-44 text-left hover:bg-white/[0.03] transition-colors"
                    style={{background:'rgba(255,255,255,0.02)',border:'1px solid var(--border-dim)'}}>
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-mono font-bold text-[13px]" style={{color:'var(--gold)'}}>{item.sym}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded font-semibold" style={{background:`${uColor}18`,color:uColor}}>{upside>0?'+':''}{upside.toFixed(0)}%</span>
                    </div>
                    <div className="text-[9px] uppercase tracking-wide mb-0.5" style={{color:'var(--text-faint)'}}>Today</div>
                    <div className="font-mono text-[12px] font-semibold mb-3">{fmtK(posVal)}</div>
                    <div className="flex flex-col gap-1.5">
                      {[{l:'🐻 Bear',v:bear5,c:'var(--red)'},{l:'📊 Base',v:base5,c:'var(--gold)'},{l:'🚀 Bull',v:bull5,c:'#34D399'}].map(s=>(
                        <div key={s.l} className="flex items-center justify-between text-[10px]">
                          <span style={{color:s.c}}>{s.l}</span>
                          <span className="font-mono font-semibold">{fmtK(s.v)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2.5 pt-2.5 text-[9px]" style={{borderTop:'1px solid var(--border-dim)',color:'var(--text-faint)'}}>
                      Est. {(g*100).toFixed(0)}%/yr CAGR
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── Panel H: Scenario Analysis ─────────────────────────────────────── */}
      <div className="card overflow-hidden">
        <PanelHeader id="scenario" title="Scenario Analysis — 5 Years" badge={isPaper?`Base: ${fmtK(scenarioBase)}`:'$100K Notional'} />
        {openPanels.scenario && (
          <div className="p-4">
            {/* Probability sliders */}
            <div className="flex items-center gap-5 mb-4 flex-wrap">
              {[
                {label:'Bear',color:'var(--red)',val:bearProb,set:setBearProb},
                {label:'Bull',color:'#34D399',val:bullProb,set:setBullProb},
              ].map(sl=>(
                <div key={sl.label} className="flex items-center gap-2.5">
                  <span className="text-[10px] font-bold w-8" style={{color:sl.color}}>{sl.label}</span>
                  <input type="range" min={5} max={70} value={sl.val} onChange={e=>sl.set(Number(e.target.value))}
                    className="w-28" style={{accentColor:'var(--gold)'}} />
                  <span className="font-mono text-[11px] w-8" style={{color:'var(--gold)'}}>{sl.val}%</span>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold" style={{color:'var(--gold)'}}>Base (auto):</span>
                <span className="font-mono text-[11px]" style={{color:'var(--text-faint)'}}>{baseProb}%</span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-[12px]">
                <thead>
                  <tr style={{borderBottom:'1px solid var(--border-dim)'}}>
                    {['Scenario','CAGR','Value in 5yr','Gain / Loss','Probability'].map((h,i)=>(
                      <th key={h} className={`pb-2.5 text-[9px] uppercase tracking-wide font-semibold ${i>0?'text-right':'text-left'}`} style={{color:'var(--text-faint)'}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {([
                    {label:'🐻 Bear',cagr:-0.05,prob:bearProb/100,color:'var(--red)'},
                    {label:'📊 Base',cagr:0.10,prob:baseProb/100,color:'var(--gold)'},
                    {label:'🚀 Bull',cagr:0.20,prob:bullProb/100,color:'#34D399'},
                    {label:'🎯 Prob-Weighted',cagr:probWeightedCagr,prob:1,color:'var(--text)'},
                    {label:'📈 S&P 500 Baseline',cagr:0.10,prob:1,color:'var(--text-faint)'},
                  ] as {label:string;cagr:number;prob:number;color:string}[]).map(s=>{
                    const val5 = scenarioBase * Math.pow(1+s.cagr,5)
                    const chg  = val5 - scenarioBase
                    return (
                      <tr key={s.label} style={{borderBottom:'1px solid var(--border-dim)'}}>
                        <td className="py-2.5 pr-6 font-semibold text-[12px]" style={{color:s.color}}>{s.label}</td>
                        <td className="py-2.5 text-right font-mono" style={{color:s.color}}>{s.cagr>=0?'+':''}{(s.cagr*100).toFixed(1)}%</td>
                        <td className="py-2.5 text-right font-mono">{fmtK(val5)}</td>
                        <td className="py-2.5 text-right font-mono" style={{color:chg>=0?'#34D399':'var(--red)'}}>{chg>=0?'+':''}{fmtK(Math.abs(chg))}</td>
                        <td className="py-2.5 text-right font-mono" style={{color:'var(--text-faint)'}}>{s.prob<1?`${(s.prob*100).toFixed(0)}%`:'—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ── Panel I: Growth DNA ────────────────────────────────────────────── */}
      <div className="card overflow-hidden">
        <PanelHeader id="dna" title="Growth DNA" />
        {openPanels.dna && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-[11px]">
              <thead>
                <tr style={{background:'var(--surface)',borderBottom:'1px solid var(--border-dim)'}}>
                  {['Symbol','Gross Margin','Op Margin','Net Margin','ROE','ROA','Quality','Stage'].map((h,i)=>(
                    <th key={h} className={`px-3 py-2.5 font-semibold text-[9px] uppercase tracking-wide whitespace-nowrap ${i===0?'text-left':'text-right'}`} style={{color:'var(--text-faint)'}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item,i)=>{
                  const q = MS[item.sym]; const p = PROFILE_EXT[item.sym]
                  if (!q || !p) return null
                  const isLast = i===items.length-1
                  const gm = q.grossMargin
                  const stars = qualityStars(item.sym)
                  const stage = gm>60?'Premium':gm>40?'Growth':gm>20?'Mature':'Value'
                  const stageColor = gm>60?'#60A5FA':gm>40?'#34D399':gm>20?'var(--gold)':'var(--text-faint)'
                  const mColor = (v:number, hi:number, lo:number) => v>hi?'#34D399':v>lo?'var(--gold)':v<0?'var(--red)':'var(--text)'
                  return (
                    <tr key={item.sym} className="hover:bg-white/[0.02] cursor-pointer" style={{borderBottom:isLast?'none':'1px solid var(--border-dim)'}} onClick={()=>onOpenDrawer(item.sym)}>
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-bold text-[11px]" style={{color:'var(--gold)'}}>{item.sym}</div>
                        <div className="text-[9px]" style={{color:'var(--text-faint)'}}>{item.name.split(' ')[0]}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:mColor(gm,60,40)}}>{gm.toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:mColor(p.opMargin*100,15,0)}}>{(p.opMargin*100).toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:mColor(p.netMargin*100,10,0)}}>{(p.netMargin*100).toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:mColor(p.roe*100,15,0)}}>{(p.roe*100).toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:mColor(p.roa*100,5,0)}}>{(p.roa*100).toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right">
                        <span className="font-mono text-[12px]" style={{color:'var(--gold)'}}>{'★'.repeat(stars)}{'☆'.repeat(5-stars)}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{background:`${stageColor}18`,color:stageColor}}>{stage}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Panel J: Risk & Quality Scorecard ─────────────────────────────── */}
      <div className="card overflow-hidden">
        <PanelHeader id="risk" title="Risk & Quality Scorecard" />
        {openPanels.risk && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-[11px]">
              <thead>
                <tr style={{background:'var(--surface)',borderBottom:'1px solid var(--border-dim)'}}>
                  {['Symbol','Beta','Curr Ratio','Div Yield','P/FCF','Moat','Risk Level','Conviction'].map((h,i)=>(
                    <th key={h} className={`px-3 py-2.5 font-semibold text-[9px] uppercase tracking-wide whitespace-nowrap ${i===0?'text-left':'text-right'}`} style={{color:'var(--text-faint)'}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item,i)=>{
                  const q = MS[item.sym]; const p = PROFILE_EXT[item.sym]; const v = VALUATION_EXT[item.sym]
                  if (!q || !p) return null
                  const isLast = i===items.length-1
                  const risk = p.beta>1.3?'High':p.beta>0.9?'Moderate':'Low'
                  const riskColor = p.beta>1.3?'var(--red)':p.beta>0.9?'var(--gold)':'#34D399'
                  const mLabel = moatLabel(item.sym); const mColor = moatColor(item.sym)
                  const analystConv = ANALYST_DATA[item.sym]?.consensus ?? 'Hold'
                  const convColor = analystConv==='Strong Buy'?'#34D399':analystConv==='Buy'?'#60A5FA':analystConv==='Hold'?'var(--gold)':'var(--red)'
                  return (
                    <tr key={item.sym} className="hover:bg-white/[0.02] cursor-pointer" style={{borderBottom:isLast?'none':'1px solid var(--border-dim)'}} onClick={()=>onOpenDrawer(item.sym)}>
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-bold text-[11px]" style={{color:'var(--gold)'}}>{item.sym}</div>
                        <div className="text-[9px]" style={{color:'var(--text-faint)'}}>{item.sector.split(' ')[0]}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:p.beta>1.3?'var(--red)':p.beta<0.8?'#34D399':'var(--text)'}}>{p.beta.toFixed(2)}</td>
                      <td className="px-3 py-2.5 text-right font-mono" style={{color:p.currentRatio>2?'#34D399':p.currentRatio<1?'var(--red)':'var(--text)'}}>{p.currentRatio.toFixed(2)}</td>
                      <td className="px-3 py-2.5 text-right font-mono">{p.divYield!=null?`${(p.divYield*100).toFixed(2)}%`:'—'}</td>
                      <td className="px-3 py-2.5 text-right font-mono">{v?.pfcf.toFixed(1)??'—'}</td>
                      <td className="px-3 py-2.5 text-right">
                        <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{background:`${mColor}18`,color:mColor}}>{mLabel}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{background:`${riskColor}18`,color:riskColor}}>{risk}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{background:`${convColor}18`,color:convColor}}>{analystConv}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function WatchlistPage() {
  const router = useRouter()
  const [lists, setLists] = useState<WatchlistDef[]>(DEFAULT_LISTS)
  const [activeListId, setActiveListId] = useState('wl1')
  const [innerTab, setInnerTab] = useState<'holdings'|'charts'|'analysis'>('holdings')
  const [earningsFilter, setEarningsFilter] = useState(false)
  const [drawerSym, setDrawerSym] = useState<string|null>(null)
  const [perfRange, setPerfRange] = useState('3M')
  const [compareSyms, setCompareSyms] = useState<string[]>([])
  const [showCompare, setShowCompare] = useState(false)
  const [analysis, setAnalysis] = useState<{sym:string;name:string}|null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [addForm, setAddForm] = useState({sym:'',name:''})
  const [renamingId, setRenamingId] = useState<string|null>(null)
  const [renameVal, setRenameVal] = useState('')
  const renameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    try { const s = localStorage.getItem(LS_KEY); if (s) setLists(JSON.parse(s)) } catch {}
  }, [])

  useEffect(() => {
    if (renamingId) setTimeout(() => renameRef.current?.select(), 30)
  }, [renamingId])

  function saveLists(updated: WatchlistDef[]) {
    setLists(updated)
    try { localStorage.setItem(LS_KEY, JSON.stringify(updated)) } catch {}
  }

  const activeList = lists.find(l => l.id === activeListId) ?? lists[0]

  function handleCompare(sym: string) {
    setCompareSyms(prev => {
      if (prev.includes(sym)) { const n = prev.filter(s=>s!==sym); if(n.length<2) setShowCompare(false); return n }
      if (prev.length >= 4) return prev
      const n = [...prev, sym]
      if (n.length >= 2) setShowCompare(true)
      return n
    })
  }

  function removeFromList(sym: string) {
    saveLists(lists.map(l => l.id===activeListId ? {...l, items:l.items.filter(i=>i.sym!==sym)} : l))
  }

  function updateItem(sym: string, field: 'entryPrice'|'shares', val: number) {
    saveLists(lists.map(l => l.id===activeListId ? {...l, items:l.items.map(i=>i.sym===sym?{...i,[field]:val}:i)} : l))
  }

  function addNewList() {
    if (lists.length >= 6) return
    const id = `wl${Date.now()}`
    const updated = [...lists, {id, name:`Watchlist ${lists.length+1}`, items:[]}]
    saveLists(updated); setActiveListId(id)
  }

  function commitRename() {
    if (!renamingId || !renameVal.trim()) { setRenamingId(null); return }
    saveLists(lists.map(l => l.id===renamingId ? {...l, name:renameVal.trim()} : l))
    setRenamingId(null)
  }

  function addStock(e: React.FormEvent) {
    e.preventDefault()
    const sym = addForm.sym.trim().toUpperCase()
    if (!sym || activeList.items.some(i=>i.sym===sym)) { setShowAdd(false); return }
    const mock = MS[sym]
    const newItem: WatchItem = {
      sym, name: addForm.name.trim() || mock?.sector || sym,
      sector: mock?.sector ?? 'Other', addedOn: new Date().toISOString().slice(0,10),
    }
    saveLists(lists.map(l => l.id===activeListId ? {...l, items:[...l.items, newItem]} : l))
    setAddForm({sym:'',name:''}); setShowAdd(false)
  }

  return (
    <AppShell>
      <div className="w-full" style={{paddingBottom: showCompare ? 320 : 0}}>
        {/* Header */}
        <div className="flex items-end justify-between mb-5">
          <div>
            <div className="text-[9px] uppercase tracking-[2px] mb-1" style={{color:'var(--gold)'}}>Research</div>
            <h1 className="font-serif text-3xl font-bold">Watchlist</h1>
          </div>
          <button onClick={()=>setShowAdd(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-semibold"
            style={{background:'rgba(201,168,76,0.18)',border:'1px solid rgba(201,168,76,0.45)',color:'#C9A84C'}}>
            <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M8 2v12M2 8h12"/></svg>
            Add Stock
          </button>
        </div>

        {/* Watchlist Tabs */}
        <div className="flex items-center gap-1 mb-5 overflow-x-auto pb-1">
          {lists.map((list, idx) => (
            <div key={list.id} className="relative flex-shrink-0 flex items-center gap-1">
              {renamingId === list.id ? (
                <input ref={renameRef} value={renameVal} onChange={e=>setRenameVal(e.target.value)}
                  onBlur={commitRename} onKeyDown={e=>{if(e.key==='Enter')commitRename();if(e.key==='Escape')setRenamingId(null)}}
                  className="px-3 py-1.5 rounded-lg text-[12px] font-medium outline-none"
                  style={{background:'rgba(201,168,76,0.15)',border:'1px solid rgba(201,168,76,0.45)',color:'#C9A84C',minWidth:80}} />
              ) : (
                <button
                  onClick={()=>{setActiveListId(list.id);setInnerTab('holdings')}}
                  onDoubleClick={()=>{setRenamingId(list.id);setRenameVal(list.name)}}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all"
                  style={{
                    background:activeListId===list.id?'rgba(201,168,76,0.15)':'var(--surface)',
                    border:activeListId===list.id?'1px solid rgba(201,168,76,0.35)':'1px solid var(--border-dim)',
                    color:activeListId===list.id?'#C9A84C':'var(--text-dim)',
                  }}>
                  {list.name}
                  {list.isPaper && <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{background:'rgba(167,139,250,0.15)',color:'#A78BFA',border:'1px solid rgba(167,139,250,0.3)'}}>Paper</span>}
                  {idx === 1 && list.items.some(i=>i.fromRadar) && <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{background:'rgba(201,168,76,0.12)',color:'#C9A84C'}}>Radar</span>}
                </button>
              )}
              {/* Quick Switch: Compare vs Portfolio */}
              <button
                onClick={()=>router.push(`/portfolio-compare?wl=${list.id}`)}
                title={`Compare ${list.name} vs your portfolio`}
                className="px-2 py-1.5 rounded-lg text-[10px] font-semibold transition-all flex items-center gap-1 flex-shrink-0"
                style={{border:'1px solid rgba(201,168,76,0.22)',color:'rgba(201,168,76,0.65)',background:'transparent'}}
                onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.borderColor='rgba(201,168,76,0.5)';(e.currentTarget as HTMLElement).style.color='#C9A84C'}}
                onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.borderColor='rgba(201,168,76,0.22)';(e.currentTarget as HTMLElement).style.color='rgba(201,168,76,0.65)'}}>
                Compare →
              </button>
            </div>
          ))}
          {lists.length < 6 && (
            <button onClick={addNewList}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all flex-shrink-0"
              style={{border:'1px dashed var(--border-dim)',color:'var(--text-faint)'}}>
              <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 2v12M2 8h12"/></svg>
              New Watchlist
            </button>
          )}
          <span className="ml-2 text-[10px] flex-shrink-0" style={{color:'var(--text-faint)'}}>Double-click tab to rename</span>
        </div>

        {activeList && (
          <>
            {/* Paper Banner */}
            {activeList.isPaper && (
              <div className="mb-4 px-4 py-3 rounded-xl flex items-center gap-3"
                style={{background:'var(--surface)',borderLeft:'3px solid #A78BFA',border:'1px solid rgba(167,139,250,0.15)',borderLeftWidth:'3px',borderLeftColor:'#A78BFA'}}>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="#A78BFA" strokeWidth="1.5" strokeLinecap="round" className="flex-shrink-0"><circle cx="8" cy="8" r="6"/><path d="M8 5v3.5M8 11h.01"/></svg>
                <p className="text-[12px] flex-1" style={{color:'var(--text-dim)'}}>
                  <strong style={{color:'#A78BFA'}}>Paper Portfolio</strong> — Simulated positions only. No real money involved. Track how your thesis would have performed.
                </p>
              </div>
            )}

            {/* KPI Cards */}
            <KPICards items={activeList.items} isPaper={activeList.isPaper} />

            {/* Heat Map (paper only) */}
            {activeList.isPaper && (
              <HeatMap items={activeList.items} onSelect={sym => {
                const el = document.getElementById(`row-${sym}`)
                if (el) el.scrollIntoView({behavior:'smooth',block:'center'})
              }} />
            )}

            {/* Inner tabs */}
            <div className="flex gap-1 mb-4">
              {(['holdings','charts','analysis'] as const).map(tab => (
                <button key={tab} onClick={()=>setInnerTab(tab)}
                  className="px-4 py-1.5 rounded-lg text-[12px] font-medium capitalize transition-all"
                  style={{background:innerTab===tab?'var(--surface2)':'transparent',border:innerTab===tab?'1px solid var(--border-dim)':'1px solid transparent',color:innerTab===tab?'var(--text)':'var(--text-faint)'}}>
                  {tab}
                  {tab==='analysis' && <span className="ml-1.5 text-[9px] px-1 py-0.5 rounded-full" style={{background:'rgba(201,168,76,0.2)',color:'#C9A84C'}}>New</span>}
                </button>
              ))}
            </div>

            {innerTab === 'holdings' ? (
              <HoldingsTable
                items={activeList.items}
                isPaper={activeList.isPaper}
                compareSyms={compareSyms}
                onCompare={handleCompare}
                onAnalyze={(sym,name)=>setAnalysis({sym,name})}
                onRemove={removeFromList}
                onUpdateItem={updateItem}
                earningsFilter={earningsFilter}
                onClearEarningsFilter={() => setEarningsFilter(false)}
              />
            ) : innerTab === 'charts' ? (
              <ChartsView items={activeList.items} perfRange={perfRange} setPerfRange={setPerfRange} />
            ) : (
              <AnalysisTab
                items={activeList.items}
                listName={activeList.name}
                isPaper={activeList.isPaper}
                onOpenDrawer={sym=>setDrawerSym(sym)}
                onEarningsFilter={() => { setEarningsFilter(true); setInnerTab('holdings') }}
              />
            )}
          </>
        )}
      </div>

      {/* Compare Drawer */}
      {showCompare && compareSyms.length >= 2 && (
        <CompareDrawer syms={compareSyms} onRemoveSym={sym=>{handleCompare(sym)}} onClose={()=>{setShowCompare(false);setCompareSyms([])}} />
      )}

      {/* Analysis Modal */}
      {analysis && <AnalysisModal sym={analysis.sym} name={analysis.name} onClose={()=>setAnalysis(null)} />}

      {/* Stock Drawer */}
      {drawerSym && <StockDrawer sym={drawerSym} onClose={()=>setDrawerSym(null)} />}

      {/* Add Stock Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{background:'rgba(0,0,0,0.75)',backdropFilter:'blur(8px)'}} onClick={e=>{if(e.target===e.currentTarget)setShowAdd(false)}}>
          <div className="w-full max-w-sm rounded-2xl p-5" style={{background:'var(--surface2)',border:'1px solid var(--border)'}}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-[15px]">Add to {activeList?.name}</h2>
              <button onClick={()=>setShowAdd(false)} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/[0.08]" style={{color:'var(--text-faint)'}}>✕</button>
            </div>
            <form onSubmit={addStock} className="flex flex-col gap-3">
              <div>
                <label className="block text-[10px] uppercase tracking-wide mb-1.5" style={{color:'var(--text-faint)'}}>Ticker Symbol</label>
                <input autoFocus value={addForm.sym} onChange={e=>setAddForm(f=>({...f,sym:e.target.value.toUpperCase()}))}
                  placeholder="e.g. TSLA, NVDA, AAPL"
                  className="w-full px-3 py-2.5 rounded-lg font-mono text-[14px] outline-none"
                  style={{background:'var(--bg2)',border:'1px solid var(--border-dim)',color:'var(--text)'}} />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wide mb-1.5" style={{color:'var(--text-faint)'}}>Company Name (optional)</label>
                <input value={addForm.name} onChange={e=>setAddForm(f=>({...f,name:e.target.value}))}
                  placeholder="e.g. Tesla Inc."
                  className="w-full px-3 py-2.5 rounded-lg text-[13px] outline-none"
                  style={{background:'var(--bg2)',border:'1px solid var(--border-dim)',color:'var(--text)'}} />
              </div>
              <button type="submit" disabled={!addForm.sym.trim()}
                className="w-full py-2.5 rounded-lg text-[13px] font-semibold mt-1 transition-opacity"
                style={{background:'rgba(201,168,76,0.18)',border:'1px solid rgba(201,168,76,0.45)',color:'#C9A84C',opacity:addForm.sym.trim()?1:0.4}}>
                Add to Watchlist
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  )
}

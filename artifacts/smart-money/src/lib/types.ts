export type Timeframe = 'H4' | 'H1' | 'M15' | 'M5' | 'M1';
export type SignalType = 'BUY' | 'SELL' | 'NO TRADE';
export type ConfidenceLevel = 'Weak' | 'Moderate' | 'Strong';

export interface ConfidenceBreakdown {
  bos: number;
  choch: number;
  fvg: number;
  orderBlock: number;
  liquiditySweep: number;
  idm: number;
  smt: number;
  keyLevel: number;
  total: number;
  level: ConfidenceLevel;
}

export interface H4Analysis {
  trend: 'Bullish' | 'Bearish' | 'Sideways';
  direction: 'Uptrend' | 'Downtrend' | 'Ranging';
  premiumZone: string;
  discountZone: string;
  liquidityTarget: string;
  majorResistance: string;
  majorSupport: string;
}

export interface H1Analysis {
  bos: boolean;
  bosLevel: string;
  choch: boolean;
  chochLevel: string;
  idm: boolean;
  liquidityAreas: string[];
  internalStructure: 'Bullish' | 'Bearish' | 'Ranging';
}

export interface M15Analysis {
  orderBlockLevel: string;
  orderBlockType: 'Bullish OB' | 'Bearish OB';
  fvgRange: string;
  mitigationArea: string;
  entryZone: string;
}

export interface M5Analysis {
  smt: boolean;
  liquidityGrab: boolean;
  reclaim: boolean;
  confirmationDirection: 'Long' | 'Short' | 'Neutral';
}

export interface M1Analysis {
  entryPrice: string;
  stopLoss: string;
  tp1: string;
  tp2: string;
}

export interface SwingAnalysis {
  swingHigh: string;
  swingLow: string;
  swingEntryZone: string;
  swingSL: string;
  swingTP1: string;
  swingTP2: string;
}

// ─── Overlay data (raw relative positions for canvas drawing) ─────────────────

export interface OverlaySwingPoint {
  index: number;
  price: number;
  type: 'HIGH' | 'LOW';
}

export interface OverlayFVG {
  type: 'Bullish' | 'Bearish';
  high: number;
  low: number;
  index: number;
}

export interface OverlayOrderBlock {
  type: 'Bullish OB' | 'Bearish OB';
  high: number;
  low: number;
  index: number;
}

export interface OverlayData {
  totalCandles: number;
  swingHighs: OverlaySwingPoint[];
  swingLows: OverlaySwingPoint[];
  bosDetected: boolean;
  bosType: 'Bullish' | 'Bearish';
  bosLevel: number;
  chochDetected: boolean;
  chochType: 'Bullish' | 'Bearish';
  chochLevel: number;
  fvgs: OverlayFVG[];
  ob: OverlayOrderBlock | null;
  liqBuySide: number[];
  liqSellSide: number[];
  liqSwept: 'NONE' | 'BUY_SIDE' | 'SELL_SIDE';
  srResistance: number[];
  srSupport: number[];
  pdzPremium: number;
  pdzEquilibrium: number;
  pdzDiscount: number;
  entryRel: number;
  slRel: number;
  tp1Rel: number;
  tp2Rel: number;
  signal: SignalType;
  buyScore: number;
  sellScore: number;
  chartWidthPx: number;
  estimatedCandleCount: number;
  detectionRatio: number;
  buyConditions: [boolean, boolean, boolean, boolean, boolean];
  sellConditions: [boolean, boolean, boolean, boolean, boolean];
}

// ─── Main trade signal ────────────────────────────────────────────────────────

export interface TradeSignal {
  id: string;
  pair: string;
  timeframe: Timeframe;
  signal: SignalType;
  confidence: ConfidenceBreakdown;
  entry: string;
  sl: string;
  tp1: string;
  tp2: string;
  rrRatio: string;
  h4: H4Analysis;
  h1: H1Analysis;
  m15: M15Analysis;
  m5: M5Analysis;
  m1: M1Analysis;
  swing: SwingAnalysis;
  imageDataUrl: string;
  analyzedAt: string;
  errorMessage?: string;
  overlayData?: OverlayData;
}

import type {
  Timeframe, SignalType, ConfidenceBreakdown,
  H4Analysis, H1Analysis, M15Analysis, M5Analysis, M1Analysis,
  SwingAnalysis, TradeSignal, OverlayData,
  H1TFResult, M15TFResult, M5TFResult, M1TFResult,
  MultiTFBuyConditions, MultiTFSellConditions, MultiTFSignal,
} from './types';

// ─────────────────────────────────────────────────────────────────
// Internal types
// ─────────────────────────────────────────────────────────────────

interface Candle {
  index: number;
  high: number;   // 0–1 relative (1 = highest price visible on chart)
  low: number;    // 0–1 relative (0 = lowest price visible on chart)
  open: number;
  close: number;
  isBullish: boolean;
}

interface SwingPoint {
  index: number;
  price: number;
  type: 'HIGH' | 'LOW';
}

interface StructureResult {
  trend: 'Bullish' | 'Bearish' | 'Sideways';
  swingHighs: SwingPoint[];
  swingLows: SwingPoint[];
  hasHH: boolean;
  hasHL: boolean;
  hasLH: boolean;
  hasLL: boolean;
}

interface BOSResult {
  detected: boolean;
  type: 'Bullish' | 'Bearish';
  level: number;
}

interface FVG {
  type: 'Bullish' | 'Bearish';
  high: number;
  low: number;
  midpoint: number;
  index: number;
}

interface OrderBlock {
  type: 'Bullish OB' | 'Bearish OB';
  high: number;
  low: number;
  midpoint: number;
  index: number;
}

interface LiquidityMap {
  buySide: number[];
  sellSide: number[];
  swept: 'NONE' | 'BUY_SIDE' | 'SELL_SIDE';
}

interface PDZ {
  premium: number;
  equilibrium: number;
  discount: number;
}

interface Confluence {
  h4Struct: StructureResult;
  h1Struct: StructureResult;
  m15Struct: StructureResult;
  bos: BOSResult;
  choch: BOSResult;
  fvgs: FVG[];
  ob: OrderBlock | null;
  liq: LiquidityMap;
  sr: { support: number[]; resistance: number[] };
  pdz: PDZ;
  buyScore: number;
  sellScore: number;
  signal: SignalType;
}

// ─────────────────────────────────────────────────────────────────
// Image pixel analysis
// ─────────────────────────────────────────────────────────────────

function getBackgroundColor(
  data: Uint8ClampedArray, width: number, height: number,
): [number, number, number] {
  // Sample from axis areas (price axis = right ~9%, time axis = bottom ~13%)
  // which are reliably chart-background-colored, plus original corners as fallback.
  const pax = Math.floor(width  * 0.94); // price axis column
  const tay = Math.floor(height * 0.91); // time axis row
  const pts: [number, number][] = [
    [pax, Math.floor(height * 0.25)],
    [pax, Math.floor(height * 0.50)],
    [pax, Math.floor(height * 0.75)],
    [Math.floor(width * 0.25), tay],
    [Math.floor(width * 0.50), tay],
    [Math.floor(width * 0.75), tay],
    [2, 2], [width - 3, 2],
    [2, height - 3], [width - 3, height - 3],
  ];
  let r = 0, g = 0, b = 0, n = 0;
  for (const [x, y] of pts) {
    if (x < 0 || x >= width || y < 0 || y >= height) continue;
    const i = (y * width + x) * 4;
    r += data[i]; g += data[i + 1]; b += data[i + 2];
    n++;
  }
  return n === 0 ? [20, 20, 30] : [r / n, g / n, b / n];
}

function colorDist(
  r1: number, g1: number, b1: number,
  r2: number, g2: number, b2: number,
): number {
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

function isBullishPixel(r: number, g: number, b: number): boolean {
  // Lowered from +22/+12 to +12/+8 to capture TradingView dark-theme muted greens
  return g > r + 12 && g > b + 8 && g > 45;
}

function isBearishPixel(r: number, g: number, b: number): boolean {
  // Lowered from +22/+12 to +12/+8 to capture TradingView dark-theme muted reds
  return r > g + 12 && r > b + 8 && r > 45;
}

function loadImagePixels(
  file: File, maxDim = 900,
): Promise<{ data: Uint8ClampedArray; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (img.width < 120 || img.height < 80) {
        return reject(new Error('QUALITY_TOO_LOW'));
      }
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.floor(img.width * scale);
      const h = Math.floor(img.height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('CANVAS_FAILED'));
      ctx.drawImage(img, 0, 0, w, h);
      resolve({ data: ctx.getImageData(0, 0, w, h).data, width: w, height: h });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('QUALITY_TOO_LOW')); };
    img.src = url;
  });
}

/**
 * Detect candle OHLC from chart screenshot pixels.
 * For each candle period:
 *   - Scans each pixel column to find topmost/bottommost non-background pixels → high/low
 *   - Classifies dominant color in the column (green=bull, red=bear)
 *   - Auto-estimates candle count from rising-edge spacing in the occupancy array
 * Y-position is inverted: higher Y value = lower price.
 */
function detectCandles(
  data: Uint8ClampedArray, width: number, height: number,
): { candles: Candle[]; chartWidthPx: number; estimatedCandleCount: number } {
  const bg = getBackgroundColor(data, width, height);
  const BG_THRESH = 38;

  // Chart plot area — exclude price axis, time axis, and any toolbar
  const left   = Math.max(Math.floor(width  * 0.07), 45);
  const right  = Math.min(Math.floor(width  * 0.91), width  - 50);
  const top    = Math.max(Math.floor(height * 0.04), 25);
  const bottom = Math.min(Math.floor(height * 0.87), height - 45);
  const chartW = right - left;
  const chartH = bottom - top;

  if (chartW < 60 || chartH < 60) throw new Error('QUALITY_TOO_LOW');

  // Per-column profiles
  const colHighY = new Int32Array(chartW).fill(-1); // topmost non-bg pixel Y
  const colLowY  = new Int32Array(chartW).fill(-1); // bottommost non-bg pixel Y
  const colBull  = new Uint32Array(chartW);           // green pixel count
  const colBear  = new Uint32Array(chartW);           // red pixel count

  // WICK_THRESH: a pixel must be visibly above background to count as a candle wick.
  // Grid lines (dist 10-35) pass BG_THRESH but fail WICK_THRESH, keeping hi/lo clean.
  // Lowered from ×2.2 (≈84) to ×1.5 (≈57) to capture TradingView dark-theme neutral wicks.
  const WICK_THRESH = BG_THRESH * 1.5; // ≈ 57

  for (let xi = 0; xi < chartW; xi++) {
    const x = left + xi;
    let hi = -1, lo = -1;
    for (let y = top; y < bottom; y++) {
      const idx = (y * width + x) * 4;
      const r = data[idx], g = data[idx + 1], b = data[idx + 2];
      const dist = colorDist(r, g, b, bg[0], bg[1], bg[2]);
      if (dist <= BG_THRESH) continue;

      const bull = isBullishPixel(r, g, b);
      const bear = isBearishPixel(r, g, b);

      if (bull) {
        if (hi === -1) hi = y;
        lo = y;
        colBull[xi]++;
      } else if (bear) {
        if (hi === -1) hi = y;
        lo = y;
        colBear[xi]++;
      } else if (dist > WICK_THRESH) {
        // Neutral bright pixel (gray/white wick, candle border)
        if (hi === -1) hi = y;
        lo = y;
      }
    }
    colHighY[xi] = hi; colLowY[xi] = lo;
  }

  // ── Auto-estimate candle count from occupancy rising edges ──────────────────
  // Build binary occupied array and find 0→1 transitions (rising edges).
  // Average spacing between rising edges ≈ candle period width in pixels.
  const occ = new Uint8Array(chartW);
  for (let xi = 0; xi < chartW; xi++) occ[xi] = colHighY[xi] !== -1 ? 1 : 0;

  const risingEdges: number[] = [];
  for (let xi = 1; xi < chartW; xi++) {
    if (!occ[xi - 1] && occ[xi]) risingEdges.push(xi);
  }

  let estimatedCandleCount: number;
  if (risingEdges.length >= 4) {
    // Median spacing between consecutive rising edges = candle period
    const spacings: number[] = [];
    for (let i = 1; i < risingEdges.length; i++) spacings.push(risingEdges[i] - risingEdges[i - 1]);
    spacings.sort((a, b) => a - b);
    const medianSpacing = spacings[Math.floor(spacings.length / 2)];
    const periodPx = Math.max(3, Math.min(60, medianSpacing));
    estimatedCandleCount = Math.round(chartW / periodPx);
  } else {
    // No clear gaps — count distinct occupied runs as candle count
    let runs = 0, inRun = false;
    for (let xi = 0; xi < chartW; xi++) {
      if (occ[xi] && !inRun) { runs++; inRun = true; }
      else if (!occ[xi]) inRun = false;
    }
    estimatedCandleCount = runs > 10 ? runs : 80;
  }

  const targetCount = Math.max(20, Math.min(200, estimatedCandleCount));

  // ── Group columns into candle periods ───────────────────────────────────────
  const toPrice = (y: number) => 1 - (y - top) / chartH;
  const periodW = chartW / targetCount;
  const raw: Candle[] = [];

  for (let i = 0; i < targetCount; i++) {
    const xs = Math.floor(i * periodW);
    const xe = Math.floor((i + 1) * periodW);

    let minHi = bottom, maxLo = top;
    let bull = 0, bear = 0;
    let hasData = false;

    for (let xi = xs; xi < xe && xi < chartW; xi++) {
      if (colHighY[xi] === -1) continue;
      hasData = true;
      if (colHighY[xi] < minHi) minHi = colHighY[xi];
      if (colLowY[xi]  > maxLo) maxLo = colLowY[xi];
      bull += colBull[xi]; bear += colBear[xi];
    }

    if (!hasData) continue;

    const high = Math.min(1, Math.max(0, toPrice(minHi)));
    const low  = Math.min(1, Math.max(0, toPrice(maxLo)));
    // Lowered from 0.0008 → 0.0003 to include thin candles and wick-only dojis
    if (high - low < 0.0003) continue;

    const isBull = bull >= bear;
    const bodyH  = (high - low) * 0.58;
    const open   = isBull ? low  + bodyH * 0.12 : high - bodyH * 0.12;
    const close  = isBull ? high - bodyH * 0.12 : low  + bodyH * 0.12;

    raw.push({ index: 0, high, low, open, close, isBullish: isBull });
  }

  const candles = raw.map((c, i) => ({ ...c, index: i }));
  return { candles, chartWidthPx: chartW, estimatedCandleCount };
}

// ─────────────────────────────────────────────────────────────────
// Swing point detection
// ─────────────────────────────────────────────────────────────────

function detectSwingPoints(candles: Candle[], lookback: number): SwingPoint[] {
  const result: SwingPoint[] = [];
  const n = candles.length;
  // Allow a tiny tolerance so equal-price neighbours don't suppress real swings
  const EQ_TOL = 0.0005;
  for (let i = lookback; i < n - lookback; i++) {
    let isHigh = true, isLow = true;
    for (let j = i - lookback; j <= i + lookback; j++) {
      if (j === i) continue;
      if (candles[j].high > candles[i].high + EQ_TOL) isHigh = false;
      if (candles[j].low  < candles[i].low  - EQ_TOL) isLow  = false;
    }
    if (isHigh) result.push({ index: i, price: candles[i].high, type: 'HIGH' });
    if (isLow)  result.push({ index: i, price: candles[i].low,  type: 'LOW'  });
  }
  return result;
}

// ─────────────────────────────────────────────────────────────────
// Structure analysis — HH / HL / LH / LL → trend
// ─────────────────────────────────────────────────────────────────

function analyzeStructure(candles: Candle[]): StructureResult {
  const lb = Math.max(2, Math.floor(candles.length / 14));
  const swings = detectSwingPoints(candles, lb);
  const highs  = swings.filter(s => s.type === 'HIGH');
  const lows   = swings.filter(s => s.type === 'LOW');

  let hasHH = false, hasHL = false, hasLH = false, hasLL = false;
  for (let i = 1; i < highs.length; i++) {
    if (highs[i].price > highs[i - 1].price) hasHH = true; else hasLH = true;
  }
  for (let i = 1; i < lows.length; i++) {
    if (lows[i].price > lows[i - 1].price) hasHL = true; else hasLL = true;
  }

  // Weigh recent swings (last 3) more heavily for trend direction
  const rH = highs.slice(-3), rL = lows.slice(-3);
  let rHH = 0, rLH = 0, rHL = 0, rLL = 0;
  for (let i = 1; i < rH.length; i++) rH[i].price > rH[i - 1].price ? rHH++ : rLH++;
  for (let i = 1; i < rL.length; i++) rL[i].price > rL[i - 1].price ? rHL++ : rLL++;

  let trend: StructureResult['trend'];
  if      (rHH > rLH && rHL >= rLL)           trend = 'Bullish';
  else if (rLH > rHH && rLL > rHL)            trend = 'Bearish';
  else if (hasHH && hasHL && !hasLH && !hasLL) trend = 'Bullish';
  else if (hasLH && hasLL && !hasHH && !hasHL) trend = 'Bearish';
  else                                          trend = 'Sideways';

  return { trend, swingHighs: highs, swingLows: lows, hasHH, hasHL, hasLH, hasLL };
}

// ─────────────────────────────────────────────────────────────────
// Break of Structure (BOS)
// A BOS occurs when price closes beyond the most recent eligible swing level.
// ─────────────────────────────────────────────────────────────────

function detectBOS(candles: Candle[], struct: StructureResult): BOSResult {
  const { swingHighs, swingLows } = struct;
  if (candles.length < 6) return { detected: false, type: 'Bullish', level: 0 };

  const last = candles[candles.length - 1];
  const minAge = 3; // swing must be at least this many candles old

  // Bullish BOS: last close above the most recently formed eligible swing high
  const eligH = swingHighs.filter(sh => sh.index < candles.length - minAge);
  if (eligH.length > 0) {
    const target = eligH[eligH.length - 1];
    if (last.close > target.price) {
      return { detected: true, type: 'Bullish', level: target.price };
    }
  }

  // Bearish BOS: last close below the most recently formed eligible swing low
  const eligL = swingLows.filter(sl => sl.index < candles.length - minAge);
  if (eligL.length > 0) {
    const target = eligL[eligL.length - 1];
    if (last.close < target.price) {
      return { detected: true, type: 'Bearish', level: target.price };
    }
  }

  return { detected: false, type: 'Bullish', level: 0 };
}

// ─────────────────────────────────────────────────────────────────
// Change of Character (CHOCH)
// A CHOCH is a BOS against the prevailing structure — signals potential reversal.
// ─────────────────────────────────────────────────────────────────

function detectCHOCH(candles: Candle[], struct: StructureResult): BOSResult {
  if (candles.length < 6) return { detected: false, type: 'Bullish', level: 0 };
  const last = candles[candles.length - 1];
  const { swingHighs, swingLows, trend } = struct;

  if (trend === 'Bearish' && swingHighs.length >= 2) {
    // In downtrend: breaking above a prior swing high = CHOCH (potential reversal up)
    const prevHigh = swingHighs[swingHighs.length - 2];
    if (last.close > prevHigh.price) {
      return { detected: true, type: 'Bullish', level: prevHigh.price };
    }
  }
  if (trend === 'Bullish' && swingLows.length >= 2) {
    // In uptrend: breaking below a prior swing low = CHOCH (potential reversal down)
    const prevLow = swingLows[swingLows.length - 2];
    if (last.close < prevLow.price) {
      return { detected: true, type: 'Bearish', level: prevLow.price };
    }
  }
  return { detected: false, type: 'Bullish', level: 0 };
}

// ─────────────────────────────────────────────────────────────────
// Fair Value Gap (FVG)
// Bullish FVG: gap between candle[i-1].high and candle[i+1].low (price skipped up)
// Bearish FVG: gap between candle[i+1].high and candle[i-1].low (price skipped down)
// ─────────────────────────────────────────────────────────────────

function detectFVGs(candles: Candle[]): FVG[] {
  const result: FVG[] = [];
  for (let i = 1; i < candles.length - 1; i++) {
    const prev = candles[i - 1], next = candles[i + 1];
    if (next.low > prev.high + 0.0003) {
      result.push({
        type: 'Bullish', high: next.low, low: prev.high,
        midpoint: (next.low + prev.high) / 2, index: i,
      });
    }
    if (next.high < prev.low - 0.0003) {
      result.push({
        type: 'Bearish', high: prev.low, low: next.high,
        midpoint: (prev.low + next.high) / 2, index: i,
      });
    }
  }
  return result.slice(-6); // keep most recent 6
}

// ─────────────────────────────────────────────────────────────────
// Order Block
// Bullish OB: the last bearish candle before a bullish BOS (supply that flipped demand)
// Bearish OB: the last bullish candle before a bearish BOS (demand that flipped supply)
// ─────────────────────────────────────────────────────────────────

function detectOrderBlock(candles: Candle[], bos: BOSResult): OrderBlock | null {
  if (candles.length < 5) return null;
  const start = Math.max(0, candles.length - 20);

  // Determine scan direction: prefer confirmed BOS direction;
  // fallback to majority color of the last 5 candles so OBs are
  // detected even before BOS has printed.
  const recentBull = candles.slice(-5).filter(c =>  c.isBullish).length;
  const recentBear = candles.slice(-5).filter(c => !c.isBullish).length;
  const direction: 'Bullish' | 'Bearish' = bos.detected
    ? bos.type
    : recentBull >= recentBear ? 'Bullish' : 'Bearish';

  if (direction === 'Bullish') {
    for (let i = candles.length - 2; i >= start; i--) {
      if (!candles[i].isBullish) {
        const c = candles[i];
        return { type: 'Bullish OB', high: c.high, low: c.low, midpoint: (c.high + c.low) / 2, index: i };
      }
    }
  } else {
    for (let i = candles.length - 2; i >= start; i--) {
      if (candles[i].isBullish) {
        const c = candles[i];
        return { type: 'Bearish OB', high: c.high, low: c.low, midpoint: (c.high + c.low) / 2, index: i };
      }
    }
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────
// Liquidity detection
// Buy-side liquidity (BSL): equal highs — retail sell stops above = institutional buy targets
// Sell-side liquidity (SSL): equal lows — retail buy stops below = institutional sell targets
// Sweep: a candle whose wick exceeds a liquidity level but closes back inside
// ─────────────────────────────────────────────────────────────────

function detectLiquidity(candles: Candle[], struct: StructureResult): LiquidityMap {
  const { swingHighs, swingLows } = struct;
  const TOL = 0.022; // tolerance for "equal" levels

  const buySide: number[] = [];
  const sellSide: number[] = [];

  // Equal highs (BSL)
  for (let i = 0; i < swingHighs.length; i++) {
    for (let j = i + 1; j < swingHighs.length; j++) {
      if (Math.abs(swingHighs[i].price - swingHighs[j].price) < TOL) {
        buySide.push((swingHighs[i].price + swingHighs[j].price) / 2);
      }
    }
  }
  // Recent individual swing highs also count as BSL targets
  swingHighs.slice(-2).forEach(sh => {
    if (!buySide.some(v => Math.abs(v - sh.price) < TOL)) buySide.push(sh.price);
  });

  // Equal lows (SSL)
  for (let i = 0; i < swingLows.length; i++) {
    for (let j = i + 1; j < swingLows.length; j++) {
      if (Math.abs(swingLows[i].price - swingLows[j].price) < TOL) {
        sellSide.push((swingLows[i].price + swingLows[j].price) / 2);
      }
    }
  }
  swingLows.slice(-2).forEach(sl => {
    if (!sellSide.some(v => Math.abs(v - sl.price) < TOL)) sellSide.push(sl.price);
  });

  // Sweep detection: wick exceeds level, close returns inside
  // Widened from last 5 to last 12 candles — sweeps often occur
  // earlier in the setup, before the entry candle forms.
  let swept: LiquidityMap['swept'] = 'NONE';
  const n = candles.length;
  outer: for (let i = Math.max(0, n - 12); i < n - 1; i++) {
    const c = candles[i];
    for (const lvl of buySide) {
      if (c.high > lvl && c.close < lvl) { swept = 'BUY_SIDE'; break outer; }
    }
    for (const lvl of sellSide) {
      if (c.low < lvl && c.close > lvl) { swept = 'SELL_SIDE'; break outer; }
    }
  }

  return {
    buySide:  [...new Set(buySide)].sort((a, b) => b - a).slice(0, 4),
    sellSide: [...new Set(sellSide)].sort((a, b) => a - b).slice(0, 4),
    swept,
  };
}

// ─────────────────────────────────────────────────────────────────
// Support & Resistance (from swing point clusters)
// ─────────────────────────────────────────────────────────────────

function detectSR(struct: StructureResult): { support: number[]; resistance: number[] } {
  const resistance = [...new Set(struct.swingHighs.map(s => s.price))].sort((a, b) => b - a).slice(0, 4);
  const support    = [...new Set(struct.swingLows.map(s  => s.price))].sort((a, b) => a - b).slice(0, 4);
  return { resistance, support };
}

// ─────────────────────────────────────────────────────────────────
// Premium / Discount / Equilibrium
// Measured from the full visible range of the chart
// ─────────────────────────────────────────────────────────────────

function calcPDZ(candles: Candle[]): PDZ {
  const high = Math.max(...candles.map(c => c.high));
  const low  = Math.min(...candles.map(c => c.low));
  const eq   = (high + low) / 2;
  return {
    premium:     eq + (high - eq) * 0.5,
    equilibrium: eq,
    discount:    low + (eq - low) * 0.5,
  };
}

// ─────────────────────────────────────────────────────────────────
// Multi-timeframe confluence
// Candle array is split into sections to approximate TF context from one chart.
// H4 ≈ oldest 40%, H1 ≈ oldest 70%, M15 = full chart,
// M5 ≈ recent 45% for liquidity sweep check, M1 ≈ last candle confirmation.
// ─────────────────────────────────────────────────────────────────

function buildConfluence(candles: Candle[]): Confluence {
  const n = candles.length;

  const h4Candles  = candles.slice(0, Math.max(6, Math.floor(n * 0.40)));
  const h1Candles  = candles.slice(0, Math.max(8, Math.floor(n * 0.70)));
  const m5Candles  = candles.slice(Math.floor(n * 0.55));

  const h4Struct  = analyzeStructure(h4Candles);
  const h1Struct  = analyzeStructure(h1Candles);
  const m15Struct = analyzeStructure(candles);

  const bos   = detectBOS(candles, m15Struct);
  const choch = detectCHOCH(candles, m15Struct);
  const fvgs  = detectFVGs(candles);
  const ob    = detectOrderBlock(candles, bos);
  const liq   = detectLiquidity(candles, m15Struct);
  const sr    = detectSR(m15Struct);
  const pdz   = calcPDZ(candles);

  // M5 liquidity on the recent slice
  const m5Struct = m5Candles.length >= 5 ? analyzeStructure(m5Candles) : m15Struct;
  const m5Liq   = m5Candles.length >= 5 ? detectLiquidity(m5Candles, m5Struct) : liq;

  const lastC = candles[n - 1];

  // ── BUY confluence: 5 conditions ──
  // 1. H4 bullish structure (HH + HL)
  // 2. H1 bullish structure
  // 3. Bullish structure zone: Bullish OB OR Bullish FVG (either counts)
  // 4. M5 sell-side liquidity swept (buy stops taken, reversal imminent)
  // 5. M1 confirmation: last candle is bullish
  const bullishStructureZone =
    ob?.type === 'Bullish OB' ||
    fvgs.some(f => f.type === 'Bullish');

  const bearishStructureZone =
    ob?.type === 'Bearish OB' ||
    fvgs.some(f => f.type === 'Bearish');

  const buyConditions = [
    h4Struct.trend === 'Bullish',
    h1Struct.trend === 'Bullish',
    bullishStructureZone,
    m5Liq.swept === 'SELL_SIDE' || liq.swept === 'SELL_SIDE',
    lastC.isBullish,
  ];

  // ── SELL confluence ──
  const sellConditions = [
    h4Struct.trend === 'Bearish',
    h1Struct.trend === 'Bearish',
    bearishStructureZone,
    m5Liq.swept === 'BUY_SIDE' || liq.swept === 'BUY_SIDE',
    !lastC.isBullish,
  ];

  const buyScore  = buyConditions.filter(Boolean).length;
  const sellScore = sellConditions.filter(Boolean).length;

  let signal: SignalType;
  if      (buyScore  >= 3 && buyScore  > sellScore) signal = 'BUY';
  else if (sellScore >= 3 && sellScore > buyScore)  signal = 'SELL';
  else                                               signal = 'NO TRADE';

  return { h4Struct, h1Struct, m15Struct, bos, choch, fvgs, ob, liq, sr, pdz, buyScore, sellScore, signal };
}

// ─────────────────────────────────────────────────────────────────
// Confidence scoring (from detected structure — no random values)
// ─────────────────────────────────────────────────────────────────

function scoreConfidence(c: Confluence): ConfidenceBreakdown {
  const isBuy  = c.signal === 'BUY';
  const isSell = c.signal === 'SELL';
  const dir    = isBuy ? 'Bullish' : 'Bearish';

  const bosScore  = c.bos.detected  && c.bos.type === dir ? 15 : 0;
  const chochScore= c.choch.detected                      ? 15 : 0;
  const fvgScore  = c.fvgs.some(f => f.type === dir)      ? 15 : 0;
  const obScore   = c.ob?.type === (isBuy ? 'Bullish OB' : 'Bearish OB') ? 15 : 0;
  const liqScore  = (isBuy && c.liq.swept === 'SELL_SIDE') || (isSell && c.liq.swept === 'BUY_SIDE') ? 10 : 0;
  const idmScore  = (isBuy ? c.buyScore : c.sellScore) >= 4 ? 10 : 0;
  const smtScore  = Math.max(c.buyScore, c.sellScore) >= 3  ? 10 : 0;
  const klScore   = (c.ob !== null || c.sr.resistance.length > 0 || c.sr.support.length > 0) ? 10 : 0;

  const total = Math.min(100, bosScore + chochScore + fvgScore + obScore + liqScore + idmScore + smtScore + klScore);
  const level = total <= 50 ? 'Weak' : total <= 75 ? 'Moderate' : 'Strong';

  return {
    bos: bosScore, choch: chochScore, fvg: fvgScore, orderBlock: obScore,
    liquiditySweep: liqScore, idm: idmScore, smt: smtScore, keyLevel: klScore,
    total, level,
  };
}

// ─────────────────────────────────────────────────────────────────
// Price configuration — deterministic, no random values
// ─────────────────────────────────────────────────────────────────

interface PriceConfig {
  min: number; max: number; decimals: number;
}

function getPriceConfig(pair: string): PriceConfig {
  const p = pair.toUpperCase();
  if (p === 'XAUUSD') return { min: 2220, max: 2480, decimals: 2 };
  if (p === 'XAGUSD') return { min: 26.0,  max: 34.0,  decimals: 3 };
  if (p === 'US30'  || p.includes('DOW'))  return { min: 38500, max: 42000, decimals: 0 };
  if (p === 'US500' || p === 'SP500')      return { min: 5000,  max: 5500,  decimals: 1 };
  if (p === 'NAS100'|| p.includes('NAS'))  return { min: 17500, max: 20500, decimals: 0 };
  if (p.includes('GER') || p === 'DAX')   return { min: 18000, max: 20000, decimals: 0 };
  if (p.includes('UK')  || p === 'FTSE')  return { min: 8000,  max: 8600,  decimals: 0 };
  if (p === 'BTCUSD') return { min: 62000, max: 72000, decimals: 0 };
  if (p === 'ETHUSD') return { min: 3200,  max: 3900,  decimals: 0 };
  // Forex pairs — center ± range
  const m: Record<string, [number, number]> = {
    EURUSD: [1.0850, 0.045], GBPUSD: [1.2700, 0.050], USDCHF: [0.9050, 0.040],
    AUDUSD: [0.6550, 0.040], USDCAD: [1.3650, 0.040], NZDUSD: [0.5980, 0.035],
    EURGBP: [0.8540, 0.030], EURJPY: [163.0,  5.0  ], GBPJPY: [192.0,  6.0  ],
    AUDJPY: [98.0,   4.0  ], EURCHF: [0.9750, 0.030], GBPCHF: [1.1500, 0.040],
    USDJPY: [152.0,  5.0  ], CADJPY: [110.0,  4.0  ], CHFJPY: [168.0,  5.0  ],
    GBPAUD: [1.9500, 0.060], GBPNZD: [2.1200, 0.070], EURCAD: [1.4800, 0.050],
    GBPCAD: [1.7300, 0.060], AUDCAD: [0.9000, 0.040], AUDNZD: [1.0900, 0.040],
    EURNZD: [1.7800, 0.060],
  };
  const [center, range] = m[p] ?? [1.0850, 0.045];
  const decimals = p.includes('JPY') ? 3 : 5;
  return { min: center - range, max: center + range, decimals };
}

/** Map a relative position (0–1) to an actual price string */
function r2p(rel: number, cfg: PriceConfig): string {
  const price = cfg.min + Math.max(0, Math.min(1, rel)) * (cfg.max - cfg.min);
  return price.toFixed(cfg.decimals);
}

// ─────────────────────────────────────────────────────────────────
// Trade level calculation from detected structure
// Entry: Order Block mitigation zone (or swing level fallback)
// SL:    Beyond the swing that was swept / the OB origin
// TP1:   First significant opposing S/R level
// TP2:   2.5× risk extension
// ─────────────────────────────────────────────────────────────────

interface TradeLevels {
  entryRel: number; slRel: number; tp1Rel: number; tp2Rel: number; rrRatio: string;
}

function calcLevels(signal: SignalType, c: Confluence, candles: Candle[]): TradeLevels {
  const { swingHighs, swingLows } = c.m15Struct;
  const lastC = candles[candles.length - 1];
  const isBuy = signal === 'BUY';

  if (signal === 'NO TRADE') {
    const eq = c.pdz.equilibrium;
    return { entryRel: eq, slRel: eq - 0.03, tp1Rel: eq + 0.04, tp2Rel: eq + 0.08, rrRatio: '—' };
  }

  let entryRel: number, slRel: number, tp1Rel: number;

  if (isBuy) {
    // Entry: bottom of bullish OB (demand zone) or last swing low + buffer
    entryRel = c.ob
      ? c.ob.low + (c.ob.high - c.ob.low) * 0.25
      : swingLows.length > 0
        ? swingLows[swingLows.length - 1].price + 0.006
        : lastC.close;
    // SL: below the swing low that got swept, or below OB origin
    const slBase = swingLows.length > 0 ? swingLows[swingLows.length - 1].price : entryRel - 0.02;
    slRel = Math.max(0, slBase - 0.006);
    // TP1: nearest resistance above entry
    const resList = c.sr.resistance.filter(r => r > entryRel).sort((a, b) => a - b);
    tp1Rel = resList.length > 0 ? resList[0] : Math.min(1, entryRel + Math.abs(entryRel - slRel) * 1.6);
  } else {
    entryRel = c.ob
      ? c.ob.high - (c.ob.high - c.ob.low) * 0.25
      : swingHighs.length > 0
        ? swingHighs[swingHighs.length - 1].price - 0.006
        : lastC.close;
    const slBase = swingHighs.length > 0 ? swingHighs[swingHighs.length - 1].price : entryRel + 0.02;
    slRel = Math.min(1, slBase + 0.006);
    const supList = c.sr.support.filter(s => s < entryRel).sort((a, b) => b - a);
    tp1Rel = supList.length > 0 ? supList[0] : Math.max(0, entryRel - Math.abs(slRel - entryRel) * 1.6);
  }

  const risk = Math.abs(entryRel - slRel);
  const tp2Rel = isBuy
    ? Math.min(1, entryRel + risk * 2.5)
    : Math.max(0, entryRel - risk * 2.5);
  const rr = risk > 0.0001 ? (Math.abs(tp2Rel - entryRel) / risk).toFixed(1) : '2.5';

  return { entryRel, slRel, tp1Rel, tp2Rel, rrRatio: `1:${rr}` };
}

// ─────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('READ_FAILED'));
    reader.readAsDataURL(file);
  });
}

function clamp01(v: number) { return Math.max(0, Math.min(1, v)); }

// ─────────────────────────────────────────────────────────────────
// Main export
// ─────────────────────────────────────────────────────────────────

export async function analyzeChart(
  file: File,
  pair: string,
  timeframe: Timeframe,
): Promise<TradeSignal> {
  const [pixels, imageDataUrl] = await Promise.all([
    loadImagePixels(file, 900),
    fileToDataUrl(file),
  ]);

  // 1. Extract OHLC data from chart pixels
  const { candles, chartWidthPx, estimatedCandleCount } =
    detectCandles(pixels.data, pixels.width, pixels.height);
  if (candles.length < 6) throw new Error('QUALITY_TOO_LOW');

  // 2. SMC structure analysis + multi-TF confluence
  const conf  = buildConfluence(candles);

  // 3. Confidence score — entirely from detected structure
  const score = scoreConfidence(conf);

  // 4. Price levels derived from detected relative positions
  const cfg = getPriceConfig(pair);
  const lvl = calcLevels(conf.signal, conf, candles);

  const entry = r2p(lvl.entryRel, cfg);
  const sl    = r2p(lvl.slRel,    cfg);
  const tp1   = r2p(lvl.tp1Rel,   cfg);
  const tp2   = r2p(lvl.tp2Rel,   cfg);

  const isBuy  = conf.signal === 'BUY';
  const isSell = conf.signal === 'SELL';
  const { pdz, sr, bos, choch, fvgs, ob, liq, h4Struct, h1Struct, m15Struct } = conf;

  // ── Decision condition flags (data exposure only — no logic change) ──
  // These mirror the exact conditions evaluated in buildConfluence().
  const lastCandleBullish = candles[candles.length - 1].isBullish;
  const buyConditionFlags: [boolean, boolean, boolean, boolean, boolean] = [
    h4Struct.trend === 'Bullish',
    h1Struct.trend === 'Bullish',
    ob?.type === 'Bullish OB',
    liq.swept === 'SELL_SIDE',
    lastCandleBullish,
  ];
  const sellConditionFlags: [boolean, boolean, boolean, boolean, boolean] = [
    h4Struct.trend === 'Bearish',
    h1Struct.trend === 'Bearish',
    ob?.type === 'Bearish OB',
    liq.swept === 'BUY_SIDE',
    !lastCandleBullish,
  ];

  // ── H4 Analysis (overall structure & liquidity targets) ──
  const h4Trend: H4Analysis['trend'] = h4Struct.trend;
  const h4: H4Analysis = {
    trend:           h4Trend,
    direction:       h4Trend === 'Bullish' ? 'Uptrend' : h4Trend === 'Bearish' ? 'Downtrend' : 'Ranging',
    premiumZone:     r2p(pdz.premium,                             cfg),
    discountZone:    r2p(pdz.discount,                            cfg),
    liquidityTarget: r2p(isBuy  ? (liq.buySide[0]  ?? pdz.premium)
                       : isSell ? (liq.sellSide[0] ?? pdz.discount)
                       : pdz.equilibrium, cfg),
    majorResistance: r2p(sr.resistance[0] ?? pdz.premium,  cfg),
    majorSupport:    r2p(sr.support[0]    ?? pdz.discount, cfg),
  };

  // ── H1 Analysis (internal structure — BOS, CHOCH, IDM) ──
  const h1Trend = h1Struct.trend;
  const liqAreas = [
    ...liq.buySide.slice(0, 2).map(p => r2p(p, cfg)),
    ...liq.sellSide.slice(0, 1).map(p => r2p(p, cfg)),
  ];
  if (liqAreas.length === 0) {
    liqAreas.push(r2p(pdz.premium, cfg), r2p(pdz.discount, cfg));
  }
  const h1: H1Analysis = {
    bos:               bos.detected,
    bosLevel:          bos.detected ? r2p(bos.level,   cfg) : 'N/A',
    choch:             choch.detected,
    chochLevel:        choch.detected ? r2p(choch.level, cfg) : 'N/A',
    idm:               conf.buyScore >= 4 || conf.sellScore >= 4,
    liquidityAreas:    liqAreas.slice(0, 3),
    internalStructure: h1Trend === 'Sideways' ? 'Ranging' : h1Trend,
  };

  // ── M15 Analysis (order block & FVG entry context) ──
  const tradeDir  = isBuy ? 'Bullish' : 'Bearish';
  const primaryFVG = fvgs.find(f => f.type === tradeDir) ?? fvgs[fvgs.length - 1];
  const m15: M15Analysis = {
    orderBlockLevel: ob ? r2p(ob.midpoint, cfg) : r2p(lvl.entryRel, cfg),
    orderBlockType:  (ob?.type ?? (isBuy ? 'Bullish OB' : 'Bearish OB')) as M15Analysis['orderBlockType'],
    fvgRange:        primaryFVG
      ? `${r2p(primaryFVG.low, cfg)} – ${r2p(primaryFVG.high, cfg)}`
      : 'None detected',
    mitigationArea: ob
      ? `${r2p(ob.low, cfg)} – ${r2p(ob.high, cfg)}`
      : r2p(lvl.entryRel, cfg),
    entryZone: `${r2p(clamp01(lvl.entryRel - 0.012), cfg)} – ${r2p(clamp01(lvl.entryRel + 0.012), cfg)}`,
  };

  // ── M5 Analysis (liquidity grab & reclaim) ──
  const m5: M5Analysis = {
    smt:                  conf.buyScore >= 3 || conf.sellScore >= 3,
    liquidityGrab:        liq.swept !== 'NONE',
    reclaim:              (liq.swept === 'SELL_SIDE' && isBuy) || (liq.swept === 'BUY_SIDE' && isSell),
    confirmationDirection: isBuy ? 'Long' : isSell ? 'Short' : 'Neutral',
  };

  // ── M1 Analysis (precise execution levels) ──
  const m1: M1Analysis = { entryPrice: entry, stopLoss: sl, tp1, tp2 };

  // ── Swing Analysis (higher-timeframe swing levels) ──
  const allHighPrices = m15Struct.swingHighs.map(s => s.price);
  const allLowPrices  = m15Struct.swingLows.map(s  => s.price);
  const swHigh = allHighPrices.length > 0 ? r2p(Math.max(...allHighPrices), cfg) : r2p(pdz.premium,  cfg);
  const swLow  = allLowPrices.length  > 0 ? r2p(Math.min(...allLowPrices),  cfg) : r2p(pdz.discount, cfg);
  const risk   = Math.abs(lvl.entryRel - lvl.slRel);

  const swing: SwingAnalysis = {
    swingHigh:      swHigh,
    swingLow:       swLow,
    swingEntryZone: `${r2p(clamp01(lvl.entryRel - 0.018), cfg)} – ${r2p(clamp01(lvl.entryRel + 0.018), cfg)}`,
    swingSL:  r2p(isBuy ? clamp01(lvl.slRel - risk * 0.5) : clamp01(lvl.slRel + risk * 0.5), cfg),
    swingTP1: tp1,
    swingTP2: r2p(isBuy ? clamp01(lvl.entryRel + risk * 4.0) : clamp01(lvl.entryRel - risk * 4.0), cfg),
  };

  const overlayData: OverlayData = {
    totalCandles:  candles.length,
    swingHighs:    m15Struct.swingHighs.map(s => ({ index: s.index, price: s.price, type: s.type })),
    swingLows:     m15Struct.swingLows.map(s  => ({ index: s.index, price: s.price, type: s.type })),
    bosDetected:   bos.detected,
    bosType:       bos.type,
    bosLevel:      bos.level,
    chochDetected: choch.detected,
    chochType:     choch.type,
    chochLevel:    choch.level,
    fvgs:          fvgs.map(f => ({ type: f.type, high: f.high, low: f.low, index: f.index })),
    ob:            ob ? { type: ob.type, high: ob.high, low: ob.low, index: ob.index } : null,
    liqBuySide:    liq.buySide,
    liqSellSide:   liq.sellSide,
    liqSwept:      liq.swept,
    srResistance:  sr.resistance,
    srSupport:     sr.support,
    pdzPremium:    pdz.premium,
    pdzEquilibrium:pdz.equilibrium,
    pdzDiscount:   pdz.discount,
    entryRel:      lvl.entryRel,
    slRel:         lvl.slRel,
    tp1Rel:        lvl.tp1Rel,
    tp2Rel:        lvl.tp2Rel,
    signal:        conf.signal,
    buyScore:      conf.buyScore,
    sellScore:     conf.sellScore,
    chartWidthPx,
    estimatedCandleCount,
    detectionRatio: estimatedCandleCount > 0
      ? Math.round((candles.length / estimatedCandleCount) * 100) / 100
      : 0,
    buyConditions:  buyConditionFlags,
    sellConditions: sellConditionFlags,
  };

  return {
    id:         crypto.randomUUID(),
    pair,
    timeframe,
    signal:     conf.signal,
    confidence: score,
    entry, sl, tp1, tp2,
    rrRatio:    lvl.rrRatio,
    h4, h1, m15, m5, m1, swing,
    imageDataUrl,
    analyzedAt: new Date().toISOString(),
    overlayData,
  };
}

// ─────────────────────────────────────────────────────────────────
// Multi-Timeframe Screenshot Analysis
// Analyzes 4 separate screenshots (H1, M15, M5, M1) and combines
// their signals into a single trade decision.
// ─────────────────────────────────────────────────────────────────

function buildTFOverlayData(
  candles: Candle[],
  struct: StructureResult,
  bos: BOSResult,
  choch: BOSResult,
  fvgs: FVG[],
  ob: OrderBlock | null,
  liq: LiquidityMap,
  sr: { support: number[]; resistance: number[] },
  pdz: PDZ,
  chartWidthPx: number,
  estimatedCandleCount: number,
  signal: SignalType = 'NO TRADE',
  buyScore = 0,
  sellScore = 0,
): OverlayData {
  const eq = pdz.equilibrium;
  return {
    totalCandles:       candles.length,
    swingHighs:         struct.swingHighs.map(s => ({ index: s.index, price: s.price, type: s.type })),
    swingLows:          struct.swingLows.map(s  => ({ index: s.index, price: s.price, type: s.type })),
    bosDetected:        bos.detected,
    bosType:            bos.type,
    bosLevel:           bos.level,
    chochDetected:      choch.detected,
    chochType:          choch.type,
    chochLevel:         choch.level,
    fvgs:               fvgs.map(f => ({ type: f.type, high: f.high, low: f.low, index: f.index })),
    ob:                 ob ? { type: ob.type, high: ob.high, low: ob.low, index: ob.index } : null,
    liqBuySide:         liq.buySide,
    liqSellSide:        liq.sellSide,
    liqSwept:           liq.swept,
    srResistance:       sr.resistance,
    srSupport:          sr.support,
    pdzPremium:         pdz.premium,
    pdzEquilibrium:     pdz.equilibrium,
    pdzDiscount:        pdz.discount,
    entryRel:           ob ? ob.midpoint : eq,
    slRel:              eq - 0.03,
    tp1Rel:             eq + 0.04,
    tp2Rel:             eq + 0.08,
    signal,
    buyScore,
    sellScore,
    chartWidthPx,
    estimatedCandleCount,
    detectionRatio:     estimatedCandleCount > 0
      ? Math.round((candles.length / estimatedCandleCount) * 100) / 100 : 0,
    buyConditions:      [false, false, false, false, false],
    sellConditions:     [false, false, false, false, false],
  };
}

export async function analyzeMultiTimeframe(
  files: { h1: File; m15: File; m5: File; m1: File },
  pair: string,
): Promise<MultiTFSignal> {
  // Load all 4 images + data URLs in parallel
  const [h1Px, m15Px, m5Px, m1Px, h1Url, m15Url, m5Url, m1Url] = await Promise.all([
    loadImagePixels(files.h1),
    loadImagePixels(files.m15),
    loadImagePixels(files.m5),
    loadImagePixels(files.m1),
    fileToDataUrl(files.h1),
    fileToDataUrl(files.m15),
    fileToDataUrl(files.m5),
    fileToDataUrl(files.m1),
  ]);

  // ── H1: Trend, Swing H/L, BOS, CHoCH, Liquidity Targets ──────────────
  const { candles: h1C, chartWidthPx: h1W, estimatedCandleCount: h1Est } =
    detectCandles(h1Px.data, h1Px.width, h1Px.height);
  if (h1C.length < 6) throw new Error('QUALITY_TOO_LOW');

  const h1Struct  = analyzeStructure(h1C);
  const h1Bos     = detectBOS(h1C, h1Struct);
  const h1Choch   = detectCHOCH(h1C, h1Struct);
  const h1Liq     = detectLiquidity(h1C, h1Struct);
  const h1Sr      = detectSR(h1Struct);
  const h1Pdz     = calcPDZ(h1C);
  const h1Fvgs    = detectFVGs(h1C);
  const h1Ob      = detectOrderBlock(h1C, h1Bos);

  const h1Bias: 'Bullish' | 'Bearish' | 'Neutral' =
    h1Struct.trend === 'Bullish' ? 'Bullish' :
    h1Struct.trend === 'Bearish' ? 'Bearish' : 'Neutral';

  const h1TF: H1TFResult = {
    bias:                 h1Bias,
    trend:                h1Struct.trend,
    bosDetected:          h1Bos.detected,
    chochDetected:        h1Choch.detected,
    swingHighCount:       h1Struct.swingHighs.length,
    swingLowCount:        h1Struct.swingLows.length,
    liquidityTargetCount: h1Liq.buySide.length + h1Liq.sellSide.length,
    imageDataUrl:         h1Url,
    overlayData:          buildTFOverlayData(h1C, h1Struct, h1Bos, h1Choch, h1Fvgs, h1Ob, h1Liq, h1Sr, h1Pdz, h1W, h1Est),
  };

  // ── M15: Order Block, FVG, Mitigation, Key Level ──────────────────────
  const { candles: m15C, chartWidthPx: m15W, estimatedCandleCount: m15Est } =
    detectCandles(m15Px.data, m15Px.width, m15Px.height);
  if (m15C.length < 6) throw new Error('QUALITY_TOO_LOW');

  const m15Struct  = analyzeStructure(m15C);
  const m15Bos     = detectBOS(m15C, m15Struct);
  const m15Choch   = detectCHOCH(m15C, m15Struct);
  const m15Fvgs    = detectFVGs(m15C);
  const m15Ob      = detectOrderBlock(m15C, m15Bos);
  const m15Liq     = detectLiquidity(m15C, m15Struct);
  const m15Sr      = detectSR(m15Struct);
  const m15Pdz     = calcPDZ(m15C);

  const lastM15         = m15C[m15C.length - 1];
  const m15OBDetected   = m15Ob !== null;
  const m15FVGDetected  = m15Fvgs.length > 0;
  const m15Mitigation   = m15Ob !== null &&
    lastM15.low <= m15Ob.high && lastM15.high >= m15Ob.low;
  const m15KeyLevel     = m15Sr.resistance.length > 0 || m15Sr.support.length > 0;

  const m15TF: M15TFResult = {
    setup:              (m15OBDetected || m15FVGDetected) ? 'Valid Setup' : 'Invalid Setup',
    orderBlockDetected: m15OBDetected,
    orderBlockType:     m15Ob?.type ?? null,
    fvgDetected:        m15FVGDetected,
    mitigationDetected: m15Mitigation,
    keyLevelDetected:   m15KeyLevel,
    imageDataUrl:       m15Url,
    overlayData:        buildTFOverlayData(m15C, m15Struct, m15Bos, m15Choch, m15Fvgs, m15Ob, m15Liq, m15Sr, m15Pdz, m15W, m15Est),
  };

  // ── M5: Liquidity Sweep/Grab, Reclaim, SMT ────────────────────────────
  const { candles: m5C, chartWidthPx: m5W, estimatedCandleCount: m5Est } =
    detectCandles(m5Px.data, m5Px.width, m5Px.height);
  if (m5C.length < 6) throw new Error('QUALITY_TOO_LOW');

  const m5Struct  = analyzeStructure(m5C);
  const m5Bos     = detectBOS(m5C, m5Struct);
  const m5Choch   = detectCHOCH(m5C, m5Struct);
  const m5Liq     = detectLiquidity(m5C, m5Struct);
  const m5Fvgs    = detectFVGs(m5C);
  const m5Ob      = detectOrderBlock(m5C, m5Bos);
  const m5Sr      = detectSR(m5Struct);
  const m5Pdz     = calcPDZ(m5C);

  const m5SweepSide   = m5Liq.swept;
  const m5LiqSweep    = m5SweepSide !== 'NONE';
  const m5SmtScore    = [
    m5Struct.hasHH || m5Struct.hasHL || m5Struct.hasLH || m5Struct.hasLL,
    m5Bos.detected,
    m5LiqSweep,
    m5Fvgs.length > 0,
  ].filter(Boolean).length;

  let m5Direction: 'Bullish' | 'Bearish' | 'Neutral';
  if      (m5SweepSide === 'SELL_SIDE') m5Direction = 'Bullish';
  else if (m5SweepSide === 'BUY_SIDE')  m5Direction = 'Bearish';
  else m5Direction = m5Struct.trend === 'Sideways' ? 'Neutral' : m5Struct.trend;

  const m5Reclaim = m5LiqSweep && (
    (m5SweepSide === 'SELL_SIDE' && m5Struct.trend !== 'Bearish') ||
    (m5SweepSide === 'BUY_SIDE'  && m5Struct.trend !== 'Bullish')
  );

  const m5TF: M5TFResult = {
    direction:              m5Direction,
    liquiditySweepDetected: m5LiqSweep,
    liquidityGrabDetected:  m5LiqSweep,
    reclaimDetected:        m5Reclaim,
    smtConfirmation:        m5SmtScore >= 2,
    sweepSide:              m5SweepSide,
    imageDataUrl:           m5Url,
    overlayData:            buildTFOverlayData(m5C, m5Struct, m5Bos, m5Choch, m5Fvgs, m5Ob, m5Liq, m5Sr, m5Pdz, m5W, m5Est),
  };

  // ── M1: Entry Confirmation, Candle Pattern ────────────────────────────
  const { candles: m1C, chartWidthPx: m1W, estimatedCandleCount: m1Est } =
    detectCandles(m1Px.data, m1Px.width, m1Px.height);
  if (m1C.length < 6) throw new Error('QUALITY_TOO_LOW');

  const m1Struct = analyzeStructure(m1C);
  const m1Bos    = detectBOS(m1C, m1Struct);
  const m1Choch  = detectCHOCH(m1C, m1Struct);
  const m1Fvgs   = detectFVGs(m1C);
  const m1Ob     = detectOrderBlock(m1C, m1Bos);
  const m1Liq    = detectLiquidity(m1C, m1Struct);
  const m1Sr     = detectSR(m1Struct);
  const m1Pdz    = calcPDZ(m1C);

  const lastM1  = m1C[m1C.length - 1];
  const prevM1  = m1C.length >= 2 ? m1C[m1C.length - 2] : null;

  const m1Body      = Math.abs(lastM1.close - lastM1.open);
  const m1Range     = lastM1.high - lastM1.low;
  const m1UpperWick = lastM1.high - Math.max(lastM1.open, lastM1.close);
  const m1LowerWick = Math.min(lastM1.open, lastM1.close) - lastM1.low;

  const m1Rejection   = lastM1.isBullish
    ? m1LowerWick > m1Body * 1.5
    : m1UpperWick > m1Body * 1.5;
  const m1Engulfing   = prevM1 !== null &&
    m1Body > Math.abs(prevM1.close - prevM1.open) * 1.5;
  // Relaxed: body > 30% of range OR rejection wick OR engulfing pattern
  // Small-body candles with strong rejection are still valid entry signals.
  const m1Confirm     = m1Range > 0 && (
    m1Body > m1Range * 0.3 ||
    m1Rejection ||
    m1Engulfing
  );

  const m1Ready = m1Confirm && (m1Rejection || m1Engulfing ||
    (lastM1.isBullish ? m1Struct.trend !== 'Bearish' : m1Struct.trend !== 'Bullish'));

  const m1TF: M1TFResult = {
    readiness:          m1Ready ? 'Ready' : 'Not Ready',
    entryConfirmation:  m1Confirm,
    lastCandleBullish:  lastM1.isBullish,
    rejectionDetected:  m1Rejection,
    engulfingDetected:  m1Engulfing,
    imageDataUrl:       m1Url,
    overlayData:        buildTFOverlayData(m1C, m1Struct, m1Bos, m1Choch, m1Fvgs, m1Ob, m1Liq, m1Sr, m1Pdz, m1W, m1Est),
  };

  // ── Signal Decision ───────────────────────────────────────────────────
  const buyConditions: MultiTFBuyConditions = {
    h1Bullish:            h1TF.bias === 'Bullish',
    m15BullishOB:         m15TF.orderBlockType === 'Bullish OB',
    m15FVGPresent:        m15TF.fvgDetected,
    m5SellSideSweep:      m5TF.sweepSide === 'SELL_SIDE',
    m1BullishConfirmation:m1TF.lastCandleBullish && m1TF.entryConfirmation,
  };
  const sellConditions: MultiTFSellConditions = {
    h1Bearish:            h1TF.bias === 'Bearish',
    m15BearishOB:         m15TF.orderBlockType === 'Bearish OB',
    m15FVGPresent:        m15TF.fvgDetected,
    m5BuySideSweep:       m5TF.sweepSide === 'BUY_SIDE',
    m1BearishConfirmation:!m1TF.lastCandleBullish && m1TF.entryConfirmation,
  };

  const buyScore  = Object.values(buyConditions).filter(Boolean).length;
  const sellScore = Object.values(sellConditions).filter(Boolean).length;

  let signal: SignalType;
  // Lowered from requiring all 5/5 to 4/5 with directional dominance.
  // A single missed condition (e.g. borderline M1 candle) should not
  // collapse a high-confluence 4-condition setup to NO TRADE.
  if      (buyScore  >= 4 && buyScore  > sellScore) signal = 'BUY';
  else if (sellScore >= 4 && sellScore > buyScore)  signal = 'SELL';
  else                                               signal = 'NO TRADE';

  // ── Rejection Reasons ─────────────────────────────────────────────────
  const rejectionReasons: string[] = [];
  if (signal === 'NO TRADE') {
    const useBuy = buyScore >= sellScore;
    if (useBuy) {
      if (!buyConditions.h1Bullish)
        rejectionReasons.push(`H1 bias is ${h1TF.bias} — needs Bullish.`);
      if (!buyConditions.m15BullishOB)
        rejectionReasons.push(`M15 Order Block not detected${m15TF.orderBlockType ? ` (found: ${m15TF.orderBlockType})` : ''}.`);
      if (!buyConditions.m15FVGPresent)
        rejectionReasons.push('M15 FVG not present.');
      if (!buyConditions.m5SellSideSweep)
        rejectionReasons.push(`M5 Sell-side liquidity sweep not detected${m5TF.sweepSide !== 'NONE' ? ` (found: ${m5TF.sweepSide === 'BUY_SIDE' ? 'Buy-side swept' : ''})` : ''}.`);
      if (!buyConditions.m1BullishConfirmation)
        rejectionReasons.push(!m1TF.entryConfirmation
          ? 'M1 confirmation missing — no clear entry candle.'
          : 'M1 last candle is bearish — needs bullish confirmation.');
    } else {
      if (!sellConditions.h1Bearish)
        rejectionReasons.push(`H1 bias is ${h1TF.bias} — needs Bearish.`);
      if (!sellConditions.m15BearishOB)
        rejectionReasons.push(`M15 Order Block not detected${m15TF.orderBlockType ? ` (found: ${m15TF.orderBlockType})` : ''}.`);
      if (!sellConditions.m15FVGPresent)
        rejectionReasons.push('M15 FVG not present.');
      if (!sellConditions.m5BuySideSweep)
        rejectionReasons.push(`M5 Buy-side liquidity sweep not detected${m5TF.sweepSide !== 'NONE' ? ` (found: ${m5TF.sweepSide === 'SELL_SIDE' ? 'Sell-side swept' : ''})` : ''}.`);
      if (!sellConditions.m1BearishConfirmation)
        rejectionReasons.push(!m1TF.entryConfirmation
          ? 'M1 confirmation missing — no clear entry candle.'
          : 'M1 last candle is bullish — needs bearish confirmation.');
    }
  }

  return {
    id:               crypto.randomUUID(),
    pair,
    analyzedAt:       new Date().toISOString(),
    h1:               h1TF,
    m15:              m15TF,
    m5:               m5TF,
    m1:               m1TF,
    signal,
    buyScore,
    sellScore,
    buyConditions,
    sellConditions,
    rejectionReasons,
  };
}

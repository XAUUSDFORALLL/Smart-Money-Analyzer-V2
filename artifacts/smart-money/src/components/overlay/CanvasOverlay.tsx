import { useRef, useEffect, useState, useCallback } from 'react';
import type { TradeSignal, OverlayData } from '@/lib/types';
import { LayerPanel, DEFAULT_LAYERS } from './LayerPanel';
import type { LayerState } from './LayerPanel';
import { ZoomIn, ZoomOut, RotateCcw, Eye } from 'lucide-react';

// ─── Chart area constants (must match detectCandles() in analysisEngine.ts) ───
// These percentages describe where the chart plot area sits inside the image.
const CL = 0.07;   // chart left edge  (~7% of image width)
const CR = 0.91;   // chart right edge (~91% of image width)
const CT = 0.04;   // chart top edge   (~4% of image height)
const CB = 0.87;   // chart bottom edge (~87% of image height)

// ─── Coordinate helpers ───────────────────────────────────────────────────────

/** Candle index → X fraction of image (0-1) */
function idxToXF(index: number, total: number): number {
  return CL + (index + 0.5) / Math.max(1, total) * (CR - CL);
}

/** Relative price (0=low, 1=high) → Y fraction of image (0=top of image) */
function priceToYF(relPrice: number): number {
  return CT + (1 - Math.max(0, Math.min(1, relPrice))) * (CB - CT);
}

// ─── Color palette ────────────────────────────────────────────────────────────
const C = {
  swingHigh:    '#f59e0b',
  swingLow:     '#f59e0b',
  bosBull:      '#22c55e',
  bosBear:      '#ef4444',
  chochBull:    '#86efac',
  chochBear:    '#fca5a5',
  obBullFill:   'rgba(34,197,94,0.18)',
  obBullStroke: '#22c55e',
  obBearFill:   'rgba(239,68,68,0.18)',
  obBearStroke: '#ef4444',
  fvgBullFill:  'rgba(59,130,246,0.18)',
  fvgBullStroke:'#3b82f6',
  fvgBearFill:  'rgba(168,85,247,0.18)',
  fvgBearStroke:'#a855f7',
  buySideLiq:   '#38bdf8',
  sellSideLiq:  '#fb923c',
  liqSweep:     '#e879f9',
  support:      '#22d3ee',
  resistance:   '#f43f5e',
  premiumFill:  'rgba(239,68,68,0.07)',
  premiumLine:  '#ef4444',
  discountFill: 'rgba(34,197,94,0.07)',
  discountLine: '#22c55e',
  equil:        '#64748b',
  entry:        '#fbbf24',
  sl:           '#ef4444',
  tp1:          '#22c55e',
  tp2:          '#4ade80',
};

// ─── Drawing primitives ───────────────────────────────────────────────────────

function drawLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  align: 'left' | 'right' = 'left',
  bgAlpha = 0.75,
) {
  ctx.save();
  ctx.font = 'bold 10px monospace';
  ctx.textBaseline = 'middle';
  const m = ctx.measureText(text);
  const pw = 5, ph = 3;
  const bx = align === 'right' ? x - m.width - pw * 2 : x;
  ctx.globalAlpha = bgAlpha;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(bx - pw * 0.5, y - 7 - ph, m.width + pw * 2, 14 + ph * 2);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.fillText(text, bx + pw * 0.5, y);
  ctx.restore();
}

function drawHLine(
  ctx: CanvasRenderingContext2D,
  yF: number, W: number, H: number,
  color: string,
  dash: number[] = [],
  lineWidth = 1.5,
  label?: string,
  labelAlign: 'left' | 'right' = 'right',
) {
  const y = yF * H;
  const x1 = CL * W;
  const x2 = CR * W;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.setLineDash(dash);
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
  if (label) {
    drawLabel(ctx, label, labelAlign === 'right' ? x2 : x1, y, color, labelAlign);
  }
}

function drawZone(
  ctx: CanvasRenderingContext2D,
  yTopF: number, yBotF: number,
  xStartF: number, xEndF: number,
  W: number, H: number,
  fillColor: string,
  strokeColor: string,
  dash: number[] = [],
  label?: string,
) {
  const yTop = yTopF * H;
  const yBot = yBotF * H;
  const x1   = xStartF * W;
  const x2   = xEndF   * W;
  ctx.save();
  ctx.fillStyle = fillColor;
  ctx.globalAlpha = 1;
  ctx.fillRect(x1, yTop, x2 - x1, yBot - yTop);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1;
  ctx.setLineDash(dash);
  ctx.globalAlpha = 0.8;
  ctx.strokeRect(x1, yTop, x2 - x1, yBot - yTop);
  ctx.restore();
  if (label) {
    const midY = (yTop + yBot) / 2;
    drawLabel(ctx, label, x2 - 2, midY, strokeColor, 'right');
  }
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  size: number,
  color: string,
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size * 0.7, cy);
  ctx.lineTo(cx, cy + size);
  ctx.lineTo(cx - size * 0.7, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  up: boolean,
  color: string,
) {
  const size = 7;
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.95;
  ctx.beginPath();
  if (up) {
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size * 0.7, y + size * 0.3);
    ctx.lineTo(x - size * 0.7, y + size * 0.3);
  } else {
    ctx.moveTo(x, y + size);
    ctx.lineTo(x + size * 0.7, y - size * 0.3);
    ctx.lineTo(x - size * 0.7, y - size * 0.3);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ─── Main draw function ───────────────────────────────────────────────────────

function drawOverlay(
  canvas: HTMLCanvasElement,
  od: OverlayData,
  layers: LayerState,
) {
  const W = canvas.width;
  const H = canvas.height;
  if (W === 0 || H === 0) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, W, H);

  const N = od.totalCandles;
  const chartXL = CL * W;
  const chartXR = CR * W;

  // ── LAYER: Premium / Discount zones ──────────────────────────────────────
  if (layers.premiumDiscount) {
    const chartTopY  = CT * H;
    const chartBotY  = CB * H;
    const premY  = priceToYF(od.pdzPremium) * H;
    const discY  = priceToYF(od.pdzDiscount) * H;
    const equilY = priceToYF(od.pdzEquilibrium) * H;

    // Premium zone: top of chart down to premium line
    ctx.save();
    ctx.fillStyle = C.premiumFill;
    ctx.fillRect(chartXL, chartTopY, chartXR - chartXL, premY - chartTopY);
    ctx.restore();

    // Discount zone: discount line down to bottom of chart
    ctx.save();
    ctx.fillStyle = C.discountFill;
    ctx.fillRect(chartXL, discY, chartXR - chartXL, chartBotY - discY);
    ctx.restore();

    // Premium line
    drawHLine(ctx, priceToYF(od.pdzPremium), W, H, C.premiumLine, [6, 3], 1, 'Premium', 'right');
    // Discount line
    drawHLine(ctx, priceToYF(od.pdzDiscount), W, H, C.discountLine, [6, 3], 1, 'Discount', 'right');
    // Equilibrium
    ctx.save();
    ctx.strokeStyle = C.equil;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 5]);
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(chartXL, equilY);
    ctx.lineTo(chartXR, equilY);
    ctx.stroke();
    ctx.restore();
    drawLabel(ctx, 'EQ', chartXR - 2, equilY, C.equil, 'right', 0.6);
  }

  // ── LAYER: Support / Resistance ───────────────────────────────────────────
  if (layers.sr) {
    od.srResistance.forEach((r, i) => {
      drawHLine(ctx, priceToYF(r), W, H, C.resistance, [4, 3], 1.2,
        i === 0 ? 'R' : undefined, 'right');
    });
    od.srSupport.forEach((s, i) => {
      drawHLine(ctx, priceToYF(s), W, H, C.support, [4, 3], 1.2,
        i === 0 ? 'S' : undefined, 'right');
    });
  }

  // ── LAYER: FVG ────────────────────────────────────────────────────────────
  if (layers.fvg) {
    od.fvgs.forEach(fvg => {
      const xStart = idxToXF(fvg.index, N);
      const yTop   = priceToYF(fvg.high);
      const yBot   = priceToYF(fvg.low);
      if (fvg.type === 'Bullish') {
        drawZone(ctx, yTop, yBot, xStart, CR, W, H,
          C.fvgBullFill, C.fvgBullStroke, [3, 3], 'Bullish FVG');
      } else {
        drawZone(ctx, yTop, yBot, xStart, CR, W, H,
          C.fvgBearFill, C.fvgBearStroke, [3, 3], 'Bearish FVG');
      }
    });
  }

  // ── LAYER: Order Blocks ───────────────────────────────────────────────────
  if (layers.orderBlocks && od.ob) {
    const ob = od.ob;
    const xStart = idxToXF(ob.index, N);
    const yTop   = priceToYF(ob.high);
    const yBot   = priceToYF(ob.low);
    if (ob.type === 'Bullish OB') {
      drawZone(ctx, yTop, yBot, xStart, CR, W, H,
        C.obBullFill, C.obBullStroke, [], 'Bullish OB');
    } else {
      drawZone(ctx, yTop, yBot, xStart, CR, W, H,
        C.obBearFill, C.obBearStroke, [], 'Bearish OB');
    }
    // Mid-line of OB
    const midY = (priceToYF(ob.high) + priceToYF(ob.low)) / 2;
    const stroke = ob.type === 'Bullish OB' ? C.obBullStroke : C.obBearStroke;
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(xStart * W, midY * H);
    ctx.lineTo(CR * W, midY * H);
    ctx.stroke();
    ctx.restore();
  }

  // ── LAYER: BOS / CHoCH ───────────────────────────────────────────────────
  if (layers.bos) {
    if (od.bosDetected) {
      const color = od.bosType === 'Bullish' ? C.bosBull : C.bosBear;
      const arrow = od.bosType === 'Bullish' ? ' ↑' : ' ↓';
      drawHLine(ctx, priceToYF(od.bosLevel), W, H, color, [5, 3], 1.8,
        'BOS' + arrow, 'right');
    }
    if (od.chochDetected) {
      const color = od.chochType === 'Bullish' ? C.chochBull : C.chochBear;
      const arrow = od.chochType === 'Bullish' ? ' ↑' : ' ↓';
      drawHLine(ctx, priceToYF(od.chochLevel), W, H, color, [3, 3], 1.8,
        'CHoCH' + arrow, 'right');
    }
  }

  // ── LAYER: Liquidity ─────────────────────────────────────────────────────
  if (layers.liquidity) {
    od.liqBuySide.forEach((lvl, i) => {
      drawHLine(ctx, priceToYF(lvl), W, H, C.buySideLiq, [6, 2], 1.2,
        i === 0 ? 'BSL' : undefined, 'right');
    });
    od.liqSellSide.forEach((lvl, i) => {
      drawHLine(ctx, priceToYF(lvl), W, H, C.sellSideLiq, [6, 2], 1.2,
        i === 0 ? 'SSL' : undefined, 'right');
    });

    // Liquidity sweep markers
    if (od.liqSwept !== 'NONE') {
      const sweptLevels = od.liqSwept === 'BUY_SIDE' ? od.liqBuySide : od.liqSellSide;
      const isBuySweep  = od.liqSwept === 'BUY_SIDE';
      sweptLevels.slice(0, 1).forEach(lvl => {
        const sweepY = priceToYF(lvl) * H;
        const sweepX = (CL + (CR - CL) * 0.65) * W;
        drawArrowHead(ctx, sweepX, sweepY + (isBuySweep ? 10 : -10), !isBuySweep, C.liqSweep);
        drawLabel(ctx, 'SWEEP', sweepX + 12, sweepY + (isBuySweep ? 14 : -14), C.liqSweep, 'left');
      });
    }
  }

  // ── LAYER: Swing points ──────────────────────────────────────────────────
  if (layers.swings) {
    od.swingHighs.forEach((sh, i) => {
      const x = idxToXF(sh.index, N) * W;
      const y = priceToYF(sh.price) * H;
      drawDiamond(ctx, x, y, 5, C.swingHigh);
      if (i === od.swingHighs.length - 1 || i === 0) {
        drawLabel(ctx, 'SH', x + 2, y - 10, C.swingHigh, 'left');
      }
    });
    od.swingLows.forEach((sl, i) => {
      const x = idxToXF(sl.index, N) * W;
      const y = priceToYF(sl.price) * H;
      drawDiamond(ctx, x, y, 5, C.swingLow);
      if (i === od.swingLows.length - 1 || i === 0) {
        drawLabel(ctx, 'SL', x + 2, y + 10, C.swingLow, 'left');
      }
    });
  }

  // ── LAYER: Trade Setup ───────────────────────────────────────────────────
  if (layers.tradeSetup) {
    // Entry zone (±0.012 around entry)
    const entryTopYF = priceToYF(Math.min(1, od.entryRel + 0.012));
    const entryBotYF = priceToYF(Math.max(0, od.entryRel - 0.012));
    drawZone(ctx, entryTopYF, entryBotYF, CL, CR, W, H,
      'rgba(251,191,36,0.12)', C.entry, [4, 4]);

    // Entry line
    drawHLine(ctx, priceToYF(od.entryRel), W, H, C.entry, [], 2, 'Entry', 'right');
    // SL
    drawHLine(ctx, priceToYF(od.slRel),    W, H, C.sl,    [5, 3], 2, 'SL', 'right');
    // TP1
    drawHLine(ctx, priceToYF(od.tp1Rel),   W, H, C.tp1,   [5, 3], 2, 'TP1', 'right');
    // TP2
    drawHLine(ctx, priceToYF(od.tp2Rel),   W, H, C.tp2,   [5, 3], 2, 'TP2', 'right');

    // Risk/reward shading between SL and TP1
    const slYF    = priceToYF(od.slRel);
    const tp1YF   = priceToYF(od.tp1Rel);
    const entryYF = priceToYF(od.entryRel);
    if (od.signal === 'BUY') {
      drawZone(ctx, entryYF, slYF, CL, CR, W, H, 'rgba(239,68,68,0.06)', 'transparent');
      drawZone(ctx, tp1YF, entryYF, CL, CR, W, H, 'rgba(34,197,94,0.06)', 'transparent');
    } else if (od.signal === 'SELL') {
      drawZone(ctx, slYF, entryYF, CL, CR, W, H, 'rgba(239,68,68,0.06)', 'transparent');
      drawZone(ctx, entryYF, tp1YF, CL, CR, W, H, 'rgba(34,197,94,0.06)', 'transparent');
    }
  }
}

// ─── Color Legend ─────────────────────────────────────────────────────────────

function ColorLegend({ od }: { od: OverlayData }) {
  const items = [
    { color: C.swingHigh,    label: 'Swing High / Low' },
    { color: C.bosBull,      label: 'BOS Bullish' },
    { color: C.bosBear,      label: 'BOS Bearish' },
    { color: C.chochBull,    label: 'CHoCH Bullish' },
    { color: C.chochBear,    label: 'CHoCH Bearish' },
    { color: C.obBullStroke, label: 'Bullish OB' },
    { color: C.obBearStroke, label: 'Bearish OB' },
    { color: C.fvgBullStroke,label: 'Bullish FVG' },
    { color: C.fvgBearStroke,label: 'Bearish FVG' },
    { color: C.buySideLiq,   label: 'Buy Side Liq (BSL)' },
    { color: C.sellSideLiq,  label: 'Sell Side Liq (SSL)' },
    { color: C.liqSweep,     label: 'Liquidity Sweep' },
    { color: C.resistance,   label: 'Resistance' },
    { color: C.support,      label: 'Support' },
    { color: C.premiumLine,  label: 'Premium Zone' },
    { color: C.discountLine, label: 'Discount Zone' },
    { color: C.entry,        label: 'Entry' },
    { color: C.sl,           label: 'Stop Loss' },
    { color: C.tp1,          label: 'TP1' },
    { color: C.tp2,          label: 'TP2' },
  ];

  return (
    <div className="mt-2 rounded-lg border border-border bg-muted/20 p-2.5">
      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
        Color Legend
        {od.signal !== 'NO TRADE' && (
          <span className={`ml-2 font-bold ${od.signal === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>
            — {od.signal} Setup
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {items.map(({ color, label }) => (
          <div key={label} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="inline-block w-8 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
            {label}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Main CanvasOverlay component ─────────────────────────────────────────────

interface CanvasOverlayProps {
  // Single-chart mode: pass signal
  signal?: TradeSignal;
  // Multi-TF mode: pass imageDataUrl + overlayData directly
  imageDataUrl?: string;
  overlayData?: OverlayData;
  headerLabel?: string;
}

export function CanvasOverlay({ signal, imageDataUrl: directImageUrl, overlayData: directOD, headerLabel }: CanvasOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef       = useRef<HTMLImageElement>(null);
  const canvasRef    = useRef<HTMLCanvasElement>(null);

  const [layers, setLayers]       = useState<LayerState>(DEFAULT_LAYERS);
  const [scale, setScale]         = useState(1);
  const [panX, setPanX]           = useState(0);
  const [panY, setPanY]           = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart]   = useState({ x: 0, y: 0 });
  const [imgLoaded, setImgLoaded]   = useState(false);

  const resolvedImageUrl = signal?.imageDataUrl ?? directImageUrl ?? '';
  const od = signal?.overlayData ?? directOD;

  // ── Resize canvas to match rendered image ────────────────────────────────
  const syncCanvas = useCallback(() => {
    const img    = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;
    canvas.width  = img.offsetWidth;
    canvas.height = img.offsetHeight;
  }, []);

  // ── Redraw overlay ────────────────────────────────────────────────────────
  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !od) return;
    drawOverlay(canvas, od, layers);
  }, [od, layers]);

  // ── Sync + redraw together ────────────────────────────────────────────────
  const syncAndDraw = useCallback(() => {
    syncCanvas();
    redraw();
  }, [syncCanvas, redraw]);

  // ── Image load ────────────────────────────────────────────────────────────
  const handleImgLoad = useCallback(() => {
    setImgLoaded(true);
    syncAndDraw();
  }, [syncAndDraw]);

  // ── ResizeObserver keeps canvas aligned ──────────────────────────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver(() => { syncAndDraw(); });
    obs.observe(el);
    return () => obs.disconnect();
  }, [syncAndDraw]);

  // ── Redraw when layers change ─────────────────────────────────────────────
  useEffect(() => {
    if (imgLoaded) redraw();
  }, [layers, imgLoaded, redraw]);

  // ── Reset view when signal/image changes ─────────────────────────────────
  useEffect(() => {
    setScale(1);
    setPanX(0);
    setPanY(0);
    setImgLoaded(false);
  }, [signal?.id, resolvedImageUrl]);

  // ── Zoom ─────────────────────────────────────────────────────────────────
  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;

    setScale(prev => {
      const newScale = Math.min(8, Math.max(0.5, prev * factor));
      const wx = (mouseX - panX) / prev;
      const wy = (mouseY - panY) / prev;
      setPanX(mouseX - wx * newScale);
      setPanY(mouseY - wy * newScale);
      return newScale;
    });
  }, [panX, panY]);

  // ── Pan ───────────────────────────────────────────────────────────────────
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - panX, y: e.clientY - panY });
  }, [panX, panY]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return;
    setPanX(e.clientX - dragStart.x);
    setPanY(e.clientY - dragStart.y);
  }, [isDragging, dragStart]);

  const stopDrag = useCallback(() => setIsDragging(false), []);

  // ── Touch: pan + pinch ────────────────────────────────────────────────────
  const touchStartRef = useRef<{ touches: React.Touch[]; panX: number; panY: number; dist?: number; scale?: number } | null>(null);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const touches = Array.from(e.touches) as unknown as React.Touch[];
    if (touches.length === 1) {
      touchStartRef.current = { touches, panX, panY };
    } else if (touches.length === 2) {
      const dx = (touches[0] as Touch).clientX - (touches[1] as Touch).clientX;
      const dy = (touches[0] as Touch).clientY - (touches[1] as Touch).clientY;
      touchStartRef.current = { touches, panX, panY, dist: Math.hypot(dx, dy), scale };
    }
  }, [panX, panY, scale]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    const ts = touchStartRef.current;
    if (!ts) return;
    const touches = Array.from(e.touches) as unknown as Touch[];

    if (touches.length === 1 && ts.touches.length === 1) {
      const dx = touches[0].clientX - (ts.touches[0] as unknown as Touch).clientX;
      const dy = touches[0].clientY - (ts.touches[0] as unknown as Touch).clientY;
      setPanX(ts.panX + dx);
      setPanY(ts.panY + dy);
    } else if (touches.length === 2 && ts.dist && ts.scale !== undefined) {
      const dx  = touches[0].clientX - touches[1].clientX;
      const dy  = touches[0].clientY - touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const newScale = Math.min(8, Math.max(0.5, ts.scale * (dist / ts.dist)));
      setScale(newScale);
    }
  }, []);

  const handleTouchEnd = useCallback(() => { touchStartRef.current = null; }, []);

  // ── Reset zoom ────────────────────────────────────────────────────────────
  const resetView = useCallback(() => {
    setScale(1);
    setPanX(0);
    setPanY(0);
  }, []);

  const transform = `matrix(${scale},0,0,${scale},${panX},${panY})`;
  const cursor    = isDragging ? 'grabbing' : 'grab';

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Eye className="w-3.5 h-3.5 text-muted-foreground" />
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            {headerLabel ?? 'Chart Overlay'}
          </span>
          {!od && (
            <span className="text-xs text-amber-400">(No overlay data — re-analyze to enable)</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setScale(s => Math.min(8, s * 1.25))}
            className="p-1.5 rounded hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors"
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setScale(s => Math.max(0.5, s / 1.25))}
            className="p-1.5 rounded hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors"
            title="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={resetView}
            className="p-1.5 rounded hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors"
            title="Reset view"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-mono text-muted-foreground ml-1">{Math.round(scale * 100)}%</span>
        </div>
      </div>

      {/* Chart area with canvas overlay */}
      <div
        ref={containerRef}
        className="relative overflow-hidden rounded-lg bg-black/30 select-none"
        style={{ cursor, maxHeight: '540px', minHeight: '200px' }}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDrag}
        onMouseLeave={stopDrag}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div style={{ transform, transformOrigin: '0 0', willChange: 'transform' }}>
          <img
            ref={imgRef}
            src={resolvedImageUrl}
            alt="Analyzed chart"
            className="w-full block"
            style={{ display: 'block', userSelect: 'none', WebkitUserSelect: 'none' } as React.CSSProperties}
            onLoad={handleImgLoad}
            draggable={false}
            data-testid="result-chart-preview"
          />
          <canvas
            ref={canvasRef}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
            }}
          />
        </div>

        {/* Zoom hint */}
        {scale === 1 && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] text-white/40 font-mono pointer-events-none">
            scroll to zoom · drag to pan
          </div>
        )}
      </div>

      {/* Layer panel */}
      <LayerPanel layers={layers} onChange={setLayers} />

      {/* Color legend — only when overlay data available */}
      {od && <ColorLegend od={od} />}
    </div>
  );
}

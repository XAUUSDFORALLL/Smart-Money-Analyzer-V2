import type { OverlayData } from '@/lib/types';
import { Bug, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { useState } from 'react';

interface DebugPanelProps {
  od: OverlayData;
}

function StatusDot({ ok, warn }: { ok: boolean; warn?: boolean }) {
  if (ok) return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />;
  if (warn) return <AlertCircle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />;
  return <XCircle className="w-3.5 h-3.5 text-red-400/70 flex-shrink-0" />;
}

function Row({ label, value, ok, warn }: { label: string; value: string; ok: boolean; warn?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 py-1 border-b border-border/40 last:border-0">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <StatusDot ok={ok} warn={warn} />
        {label}
      </div>
      <span className="text-xs font-mono text-foreground font-semibold">{value}</span>
    </div>
  );
}

export function DebugPanel({ od }: DebugPanelProps) {
  const [open, setOpen] = useState(false);

  const candleOk  = od.totalCandles >= 15;
  const swingHOk  = od.swingHighs.length >= 2;
  const swingLOk  = od.swingLows.length >= 2;
  const srOk      = od.srResistance.length > 0 || od.srSupport.length > 0;
  const anyDetect = od.bosDetected || od.chochDetected || od.fvgs.length > 0 || od.ob !== null
                    || od.liqBuySide.length > 0 || od.liqSellSide.length > 0;

  const healthColor = !candleOk
    ? 'text-red-400'
    : !swingHOk || !swingLOk
      ? 'text-amber-400'
      : anyDetect
        ? 'text-emerald-400'
        : 'text-amber-400';

  return (
    <div className="rounded-lg border border-border/60 bg-muted/20 overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-3 py-2 hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Bug className="w-3.5 h-3.5 text-muted-foreground" />
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Detection Debug
          </span>
          <span className={`text-xs font-mono font-bold ${healthColor}`}>
            {!candleOk
              ? '⚠ LOW CANDLE COUNT'
              : !swingHOk && !swingLOk
                ? '⚠ NO SWINGS'
                : anyDetect
                  ? '✓ STRUCTURES FOUND'
                  : '⚠ WEAK DETECTION'}
          </span>
        </div>
        <span className="text-xs text-muted-foreground">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="px-3 pb-3 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-x-6">
          <div>
            <div className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest mb-1 mt-2">
              Candle Extraction
            </div>
            <Row
              label="Chart width (px)"
              value={`${od.chartWidthPx} px`}
              ok={od.chartWidthPx > 200}
            />
            <Row
              label="Estimated candles"
              value={String(od.estimatedCandleCount)}
              ok={od.estimatedCandleCount >= 20}
              warn={od.estimatedCandleCount >= 10 && od.estimatedCandleCount < 20}
            />
            <Row
              label="Candles detected"
              value={String(od.totalCandles)}
              ok={candleOk}
              warn={od.totalCandles >= 8 && !candleOk}
            />
            <Row
              label="Detection ratio"
              value={`${Math.round(od.detectionRatio * 100)}%`}
              ok={od.detectionRatio >= 0.6}
              warn={od.detectionRatio >= 0.35 && od.detectionRatio < 0.6}
            />
          </div>

          <div>
            <div className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest mb-1 mt-2">
              Swing Points
            </div>
            <Row label="Swing Highs" value={String(od.swingHighs.length)} ok={swingHOk} warn={od.swingHighs.length === 1} />
            <Row label="Swing Lows"  value={String(od.swingLows.length)}  ok={swingLOk} warn={od.swingLows.length === 1} />
          </div>

          <div>
            <div className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest mb-1 mt-2">
              Structure Detection
            </div>
            <Row label="BOS"   value={od.bosDetected   ? od.bosType   + ' detected' : 'None'} ok={od.bosDetected} />
            <Row label="CHoCH" value={od.chochDetected ? od.chochType + ' detected' : 'None'} ok={od.chochDetected} />
            <Row label="FVGs"  value={od.fvgs.length > 0 ? `${od.fvgs.length} found` : 'None'} ok={od.fvgs.length > 0} />
            <Row label="Order Block" value={od.ob ? od.ob.type : 'None'} ok={od.ob !== null} />
          </div>

          <div>
            <div className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest mb-1 mt-2">
              Liquidity & Levels
            </div>
            <Row label="Buy Side Liq"  value={od.liqBuySide.length  > 0 ? `${od.liqBuySide.length}  levels` : 'None'} ok={od.liqBuySide.length > 0} />
            <Row label="Sell Side Liq" value={od.liqSellSide.length > 0 ? `${od.liqSellSide.length} levels` : 'None'} ok={od.liqSellSide.length > 0} />
            <Row label="Liq Sweep"     value={od.liqSwept === 'NONE' ? 'None' : od.liqSwept === 'BUY_SIDE' ? 'Buy Side swept' : 'Sell Side swept'} ok={od.liqSwept !== 'NONE'} />
            <Row label="Support levels"    value={od.srSupport.length    > 0 ? `${od.srSupport.length}    found` : 'None'} ok={od.srSupport.length > 0} />
            <Row label="Resistance levels" value={od.srResistance.length > 0 ? `${od.srResistance.length} found` : 'None'} ok={od.srResistance.length > 0} />
          </div>

          <div className="sm:col-span-2">
            <div className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest mb-1 mt-2">
              Confluence Score
            </div>
            <div className="flex gap-6">
              <Row label="Buy conditions"  value={`${od.buyScore} / 5`}  ok={od.buyScore  >= 3} warn={od.buyScore  === 2} />
              <Row label="Sell conditions" value={`${od.sellScore} / 5`} ok={od.sellScore >= 3} warn={od.sellScore === 2} />
            </div>
          </div>

          {!candleOk && (
            <div className="sm:col-span-2 mt-2 rounded-md bg-amber-500/10 border border-amber-500/25 px-3 py-2">
              <p className="text-xs text-amber-400 font-medium">
                Low candle count ({od.totalCandles}). For best results upload a TradingView or MT4/MT5
                candlestick chart screenshot with standard green/red candles, good contrast, and at least 30 visible bars.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

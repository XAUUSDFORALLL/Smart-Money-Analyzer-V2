import { useState } from 'react';
import type { TradeSignal } from '@/lib/types';
import { cn } from '@/lib/utils';
import { ChevronDown, ChevronUp, CheckCircle2, XCircle } from 'lucide-react';

interface SignalDecisionPanelProps {
  signal: TradeSignal;
}

interface ConditionRow {
  label: string;
  pass: boolean;
  reason: string;
}

function PassBadge({ pass }: { pass: boolean }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold tracking-wider whitespace-nowrap',
      pass
        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
        : 'bg-red-500/15 text-red-400 border border-red-500/30'
    )}>
      {pass
        ? <CheckCircle2 className="w-3 h-3" />
        : <XCircle className="w-3 h-3" />}
      {pass ? 'PASS' : 'FAIL'}
    </span>
  );
}

function CondRow({ label, pass, reason }: ConditionRow) {
  return (
    <div className="py-2.5 border-b border-border/40 last:border-0">
      <div className="flex items-center justify-between gap-3 mb-1">
        <span className="text-sm font-semibold text-foreground">{label}</span>
        <PassBadge pass={pass} />
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed">{reason}</p>
    </div>
  );
}

export function SignalDecisionPanel({ signal }: SignalDecisionPanelProps) {
  const [open, setOpen] = useState(true);
  const od = signal.overlayData;
  if (!od) return null;

  const isSellDominant = od.sellScore > od.buyScore;
  const dir = isSellDominant ? 'SELL' : 'BUY';
  const conditions = isSellDominant ? od.sellConditions : od.buyConditions;
  const h4Trend = signal.h4.trend;
  const h1Struct = signal.h1.internalStructure;

  const obLabel = od.ob ? od.ob.type : null;

  const rows: ConditionRow[] = isSellDominant
    ? [
        {
          label: 'H4 Bearish Bias',
          pass: conditions[0],
          reason: conditions[0]
            ? 'H4 structure is Bearish — macro bias confirmed for shorts'
            : `H4 structure is ${h4Trend} — needs Bearish trend for SELL setup`,
        },
        {
          label: 'H1 Bearish Structure',
          pass: conditions[1],
          reason: conditions[1]
            ? 'H1 internal structure is Bearish'
            : `H1 structure is ${h1Struct} — needs Bearish for SELL confluence`,
        },
        {
          label: 'OB / FVG Zone',
          pass: conditions[2],
          reason: conditions[2]
            ? `Bearish structure zone confirmed (${obLabel ?? 'FVG'})`
            : obLabel
              ? `${obLabel} found — needs Bearish OB or Bearish FVG for SELL zone`
              : 'No Bearish OB or Bearish FVG detected on this timeframe',
        },
        {
          label: 'Liquidity Sweep',
          pass: conditions[3],
          reason: conditions[3]
            ? 'Buy-side liquidity swept — bearish reversal conditions met'
            : od.liqSwept === 'SELL_SIDE'
              ? 'Sell-side swept (bullish signal) — needs buy-side liquidity sweep for SELL'
              : 'No liquidity sweep detected in recent candles — needs buy-side sweep for SELL',
        },
        {
          label: 'Entry Confirmation',
          pass: conditions[4],
          reason: conditions[4]
            ? 'Last candle is bearish — entry signal confirmed for SELL'
            : 'Last candle is bullish — needs bearish confirmation candle',
        },
      ]
    : [
        {
          label: 'H4 Bullish Bias',
          pass: conditions[0],
          reason: conditions[0]
            ? 'H4 structure is Bullish — macro bias confirmed for longs'
            : `H4 structure is ${h4Trend} — needs Bullish trend for BUY setup`,
        },
        {
          label: 'H1 Bullish Structure',
          pass: conditions[1],
          reason: conditions[1]
            ? 'H1 internal structure is Bullish'
            : `H1 structure is ${h1Struct} — needs Bullish for BUY confluence`,
        },
        {
          label: 'OB / FVG Zone',
          pass: conditions[2],
          reason: conditions[2]
            ? `Bullish structure zone confirmed (${obLabel ?? 'FVG'})`
            : obLabel
              ? `${obLabel} found — needs Bullish OB or Bullish FVG for BUY zone`
              : 'No Bullish OB or Bullish FVG detected on this timeframe',
        },
        {
          label: 'Liquidity Sweep',
          pass: conditions[3],
          reason: conditions[3]
            ? 'Sell-side liquidity swept — bullish reversal conditions met'
            : od.liqSwept === 'BUY_SIDE'
              ? 'Buy-side swept (bearish signal) — needs sell-side sweep for BUY'
              : 'No liquidity sweep detected in recent candles — needs sell-side sweep for BUY',
        },
        {
          label: 'Entry Confirmation',
          pass: conditions[4],
          reason: conditions[4]
            ? 'Last candle is bullish — entry signal confirmed for BUY'
            : 'Last candle is bearish — needs bullish confirmation candle',
        },
      ];

  const failedRows = rows.filter(r => !r.pass);
  const passedCount = rows.filter(r => r.pass).length;

  const headerColor =
    signal.signal === 'BUY'
      ? 'text-emerald-400'
      : signal.signal === 'SELL'
      ? 'text-red-400'
      : 'text-zinc-400';

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/20 transition-colors text-left"
      >
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Signal Decision Breakdown
          </span>
          <span className={cn('text-xs font-bold', headerColor)}>
            — {signal.signal}
          </span>
          <span className="text-xs text-muted-foreground font-mono">
            ({passedCount}/5)
          </span>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        )}
      </button>

      {open && (
        <div className="px-4 pb-4">
          <div className="mb-1 text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest">
            {dir} Conditions
          </div>

          <div className="space-y-0">
            {rows.map(row => (
              <CondRow key={row.label} {...row} />
            ))}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-lg bg-emerald-500/8 border border-emerald-500/20 px-3 py-2.5 text-center">
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Buy Score</div>
              <div className="text-lg font-bold text-emerald-400 font-mono">{od.buyScore}<span className="text-sm text-muted-foreground font-normal"> / 5</span></div>
            </div>
            <div className="rounded-lg bg-red-500/8 border border-red-500/20 px-3 py-2.5 text-center">
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Sell Score</div>
              <div className="text-lg font-bold text-red-400 font-mono">{od.sellScore}<span className="text-sm text-muted-foreground font-normal"> / 5</span></div>
            </div>
            <div className={cn(
              'rounded-lg border px-3 py-2.5 text-center',
              signal.signal === 'BUY'
                ? 'bg-emerald-500/10 border-emerald-500/25'
                : signal.signal === 'SELL'
                ? 'bg-red-500/10 border-red-500/25'
                : 'bg-zinc-600/10 border-zinc-500/25'
            )}>
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Final Signal</div>
              <div className={cn('text-sm font-bold', headerColor)}>{signal.signal}</div>
            </div>
          </div>

          {failedRows.length > 0 && (
            <div className="mt-4 rounded-lg bg-zinc-800/50 border border-zinc-700/40 px-4 py-3">
              <div className="text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">
                Rejected Because
              </div>
              <ul className="space-y-1.5">
                {failedRows.map(r => (
                  <li key={r.label} className="flex items-start gap-2 text-xs text-zinc-400">
                    <XCircle className="w-3.5 h-3.5 text-red-400/70 flex-shrink-0 mt-0.5" />
                    <span>
                      <span className="text-zinc-300 font-medium">{r.label}:</span>{' '}
                      {r.reason}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

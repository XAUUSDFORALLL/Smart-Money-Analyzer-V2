import { useState } from 'react';
import type { MultiTFSignal } from '@/lib/types';
import { cn } from '@/lib/utils';
import {
  CheckCircle2, XCircle, ChevronDown, ChevronUp,
  TrendingUp, TrendingDown, Minus,
} from 'lucide-react';

interface Props {
  result: MultiTFSignal;
}

function PassBadge({ pass }: { pass: boolean }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold tracking-wider whitespace-nowrap',
      pass
        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
        : 'bg-red-500/15 text-red-400 border border-red-500/30',
    )}>
      {pass ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
      {pass ? 'PASS' : 'FAIL'}
    </span>
  );
}

function BiasBadge({ bias }: { bias: 'Bullish' | 'Bearish' | 'Neutral' }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold',
      bias === 'Bullish' ? 'bg-emerald-500/15 text-emerald-400' :
      bias === 'Bearish' ? 'bg-red-500/15 text-red-400' :
      'bg-zinc-600/20 text-zinc-400',
    )}>
      {bias === 'Bullish' ? <TrendingUp className="w-3 h-3" /> :
       bias === 'Bearish' ? <TrendingDown className="w-3 h-3" /> :
       <Minus className="w-3 h-3" />}
      {bias}
    </span>
  );
}

function SetupBadge({ value }: { value: string }) {
  const isValid = value === 'Valid Setup' || value === 'Ready' || value === 'Bullish' || value === 'Bearish';
  return (
    <span className={cn(
      'inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold',
      isValid
        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
        : 'bg-zinc-600/15 text-zinc-400 border border-zinc-600/25',
    )}>
      {value}
    </span>
  );
}

function StepCard({
  step,
  tf,
  output,
  details,
  children,
}: {
  step: number;
  tf: string;
  output: React.ReactNode;
  details: string[];
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-card/50 p-3 sm:p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/15 border border-primary/30 text-xs font-bold text-primary font-mono flex-shrink-0">
            {step}
          </div>
          <span className="text-sm font-bold text-foreground font-mono">{tf}</span>
        </div>
        {output}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {details.map(d => (
          <span key={d} className="text-xs text-muted-foreground">• {d}</span>
        ))}
      </div>
      {children}
    </div>
  );
}

export function MultiTFResultPanel({ result }: Props) {
  const [debugOpen, setDebugOpen] = useState(true);
  const { h1, m15, m5, m1, signal, buyScore, sellScore, buyConditions, sellConditions, rejectionReasons } = result;

  const useBuySide = buyScore >= sellScore;
  const conditions = useBuySide ? buyConditions : sellConditions;

  const signalColor =
    signal === 'BUY'  ? 'text-emerald-400' :
    signal === 'SELL' ? 'text-red-400' :
    'text-zinc-400';

  const signalBg =
    signal === 'BUY'  ? 'bg-emerald-500/10 border-emerald-500/25' :
    signal === 'SELL' ? 'bg-red-500/10 border-red-500/25' :
    'bg-zinc-600/10 border-zinc-500/25';

  const debugRows = useBuySide
    ? [
        { label: 'H1 Bullish Bias',       pass: buyConditions.h1Bullish,             detail: `H1 bias: ${h1.bias}` },
        { label: 'M15 Bullish OB',         pass: buyConditions.m15BullishOB,          detail: m15.orderBlockType ? `Found: ${m15.orderBlockType}` : 'No OB detected' },
        { label: 'M15 FVG Present',        pass: buyConditions.m15FVGPresent,         detail: m15.fvgDetected ? 'FVG present' : 'No FVG detected' },
        { label: 'M5 Liquidity Sweep',     pass: buyConditions.m5SellSideSweep,       detail: m5.sweepSide !== 'NONE' ? `Sweep: ${m5.sweepSide}` : 'No sweep detected' },
        { label: 'M1 Entry Confirmation',  pass: buyConditions.m1BullishConfirmation, detail: m1.lastCandleBullish ? 'Bullish candle' : 'Bearish candle' },
      ]
    : [
        { label: 'H1 Bearish Bias',        pass: sellConditions.h1Bearish,            detail: `H1 bias: ${h1.bias}` },
        { label: 'M15 Bearish OB',         pass: sellConditions.m15BearishOB,         detail: m15.orderBlockType ? `Found: ${m15.orderBlockType}` : 'No OB detected' },
        { label: 'M15 FVG Present',        pass: sellConditions.m15FVGPresent,        detail: m15.fvgDetected ? 'FVG present' : 'No FVG detected' },
        { label: 'M5 Liquidity Sweep',     pass: sellConditions.m5BuySideSweep,       detail: m5.sweepSide !== 'NONE' ? `Sweep: ${m5.sweepSide}` : 'No sweep detected' },
        { label: 'M1 Entry Confirmation',  pass: sellConditions.m1BearishConfirmation, detail: !m1.lastCandleBullish ? 'Bearish candle' : 'Bullish candle' },
      ];

  return (
    <div className="space-y-4">
      {/* Final Signal Banner */}
      <div className={cn('rounded-xl border px-4 py-3 flex items-center justify-between', signalBg)}>
        <div>
          <div className="text-xs text-muted-foreground uppercase tracking-widest mb-0.5">Final Signal</div>
          <div className={cn('text-2xl font-black font-mono tracking-wider', signalColor)}>{signal}</div>
        </div>
        <div className="flex gap-3">
          <div className="text-center">
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Buy Score</div>
            <div className="text-xl font-bold text-emerald-400 font-mono">{buyScore}<span className="text-sm text-muted-foreground font-normal">/5</span></div>
          </div>
          <div className="text-center">
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Sell Score</div>
            <div className="text-xl font-bold text-red-400 font-mono">{sellScore}<span className="text-sm text-muted-foreground font-normal">/5</span></div>
          </div>
        </div>
      </div>

      {/* Step Cards */}
      <div className="space-y-2">
        <StepCard
          step={1}
          tf="H1 — Structure"
          output={<BiasBadge bias={h1.bias} />}
          details={[
            `Trend: ${h1.trend}`,
            `Swing H: ${h1.swingHighCount} / Swing L: ${h1.swingLowCount}`,
            h1.bosDetected ? 'BOS detected' : 'No BOS',
            h1.chochDetected ? 'CHoCH detected' : 'No CHoCH',
            `Liq targets: ${h1.liquidityTargetCount}`,
          ]}
        />

        <StepCard
          step={2}
          tf="M15 — Setup"
          output={<SetupBadge value={m15.setup} />}
          details={[
            m15.orderBlockDetected ? `OB: ${m15.orderBlockType}` : 'No Order Block',
            m15.fvgDetected ? 'FVG present' : 'No FVG',
            m15.mitigationDetected ? 'Mitigation confirmed' : 'No mitigation',
            m15.keyLevelDetected ? 'Key level present' : 'No key level',
          ]}
        />

        <StepCard
          step={3}
          tf="M5 — Confirmation"
          output={<BiasBadge bias={m5.direction} />}
          details={[
            m5.liquiditySweepDetected ? `Liq sweep: ${m5.sweepSide}` : 'No liquidity sweep',
            m5.liquidityGrabDetected ? 'Liquidity grab detected' : 'No liq grab',
            m5.reclaimDetected ? 'Reclaim confirmed' : 'No reclaim',
            m5.smtConfirmation ? 'SMT confirmed' : 'No SMT',
          ]}
        />

        <StepCard
          step={4}
          tf="M1 — Entry"
          output={<SetupBadge value={m1.readiness} />}
          details={[
            m1.entryConfirmation ? 'Entry confirmation present' : 'No clear entry candle',
            m1.lastCandleBullish ? 'Bullish candle' : 'Bearish candle',
            m1.rejectionDetected ? 'Rejection wick detected' : 'No rejection',
            m1.engulfingDetected ? 'Engulfing pattern' : 'No engulfing',
          ]}
        />
      </div>

      {/* Signal Decision Debug */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <button
          onClick={() => setDebugOpen(v => !v)}
          className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/20 transition-colors text-left"
        >
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Signal Decision Debug
            </span>
            <span className={cn('text-xs font-bold', signalColor)}>— {signal}</span>
          </div>
          {debugOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </button>

        {debugOpen && (
          <div className="px-4 pb-4">
            <div className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest mb-2">
              {useBuySide ? 'BUY' : 'SELL'} Conditions
            </div>
            <div className="space-y-0 divide-y divide-border/40">
              {debugRows.map(row => (
                <div key={row.label} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-foreground">{row.label}</div>
                    <div className="text-xs text-muted-foreground">{row.detail}</div>
                  </div>
                  <PassBadge pass={row.pass} />
                </div>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-emerald-500/8 border border-emerald-500/20 px-3 py-2.5 text-center">
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Buy Score</div>
                <div className="text-lg font-bold text-emerald-400 font-mono">{buyScore}<span className="text-sm text-muted-foreground font-normal"> / 5</span></div>
              </div>
              <div className="rounded-lg bg-red-500/8 border border-red-500/20 px-3 py-2.5 text-center">
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Sell Score</div>
                <div className="text-lg font-bold text-red-400 font-mono">{sellScore}<span className="text-sm text-muted-foreground font-normal"> / 5</span></div>
              </div>
              <div className={cn('rounded-lg border px-3 py-2.5 text-center', signalBg)}>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Final Signal</div>
                <div className={cn('text-sm font-bold', signalColor)}>{signal}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Rejection Reason Block */}
      {rejectionReasons.length > 0 && (
        <div className="rounded-xl border border-zinc-700/40 bg-zinc-800/50 px-4 py-4">
          <div className="text-xs font-bold text-zinc-300 uppercase tracking-wider mb-3">
            Rejected Because
          </div>
          <ul className="space-y-2">
            {rejectionReasons.map((r, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-zinc-400">
                <XCircle className="w-4 h-4 text-red-400/70 flex-shrink-0 mt-0.5" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

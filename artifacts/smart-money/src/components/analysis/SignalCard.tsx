import { cn } from '@/lib/utils';
import type { TradeSignal } from '@/lib/types';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface SignalCardProps {
  signal: TradeSignal;
}

export function SignalCard({ signal }: SignalCardProps) {
  const isBuy = signal.signal === 'BUY';
  const isSell = signal.signal === 'SELL';
  const isNoTrade = signal.signal === 'NO TRADE';

  const bgClass = isBuy
    ? 'bg-gradient-to-br from-emerald-900/60 to-emerald-950/80 border-emerald-500/30'
    : isSell
    ? 'bg-gradient-to-br from-red-900/60 to-red-950/80 border-red-500/30'
    : 'bg-gradient-to-br from-zinc-800/60 to-zinc-900/80 border-zinc-600/30';

  const signalColor = isBuy ? 'text-emerald-400' : isSell ? 'text-red-400' : 'text-zinc-400';
  const badgeBg = isBuy ? 'bg-emerald-500/20 border-emerald-500/40' : isSell ? 'bg-red-500/20 border-red-500/40' : 'bg-zinc-600/20 border-zinc-500/40';
  const Icon = isBuy ? TrendingUp : isSell ? TrendingDown : Minus;

  const confidenceColor =
    signal.confidence.level === 'Strong' ? 'text-emerald-400' :
    signal.confidence.level === 'Moderate' ? 'text-amber-400' : 'text-red-400';

  const dataRow = (label: string, value: string, valueClass?: string, testId?: string) => (
    <div className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
      <span className="text-xs text-white/50 uppercase tracking-wider font-medium">{label}</span>
      <span className={cn('text-sm font-mono font-semibold', valueClass ?? 'text-white/90')} data-testid={testId}>{value}</span>
    </div>
  );

  return (
    <div className={cn('rounded-xl border p-5', bgClass)} data-testid="signal-card">
      {isNoTrade && (
        <div className="mb-4 px-3 py-2 rounded-md bg-zinc-700/40 border border-zinc-600/30 text-sm text-zinc-300 text-center font-medium">
          NO TRADE SETUP FOUND
        </div>
      )}
      <div className="flex items-center justify-between mb-5">
        <div>
          <div className={cn('text-5xl font-bold tracking-tight', signalColor)} data-testid="signal-type">
            {signal.signal}
          </div>
          <div className="text-white/50 text-sm mt-1 font-mono">
            {signal.pair} &bull; {signal.timeframe}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-semibold', badgeBg, signalColor)}>
            <Icon className="w-4 h-4" />
            <span>{signal.signal}</span>
          </div>
          <div className={cn('text-lg font-bold', confidenceColor)} data-testid="confidence-total">
            {signal.confidence.total}% <span className="text-sm font-normal">{signal.confidence.level}</span>
          </div>
        </div>
      </div>

      {(isBuy || isSell) ? (
        <div className="space-y-0">
          {dataRow('Entry', signal.entry, isBuy ? 'text-emerald-300' : 'text-red-300', 'signal-entry')}
          {dataRow('Stop Loss', signal.sl, 'text-red-400', 'signal-sl')}
          {dataRow('Take Profit 1', signal.tp1, 'text-emerald-400', 'signal-tp1')}
          {dataRow('Take Profit 2', signal.tp2, 'text-emerald-400', 'signal-tp2')}
          {dataRow('RR Ratio', signal.rrRatio, 'text-primary', 'signal-rr')}
        </div>
      ) : (
        <div className="flex items-center justify-center py-6 rounded-lg bg-zinc-800/40 border border-zinc-700/40">
          <span className="text-sm font-semibold tracking-widest text-zinc-400 uppercase">
            No Valid Setup Found
          </span>
        </div>
      )}
    </div>
  );
}

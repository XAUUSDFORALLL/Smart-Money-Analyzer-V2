import type { TradeSignal } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Trash2, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';

interface AnalysisCardProps {
  signal: TradeSignal;
  onClick: () => void;
  onDelete: (e: React.MouseEvent) => void;
}

export function AnalysisCard({ signal, onClick, onDelete }: AnalysisCardProps) {
  const isBuy = signal.signal === 'BUY';
  const isSell = signal.signal === 'SELL';

  const signalBadge = isBuy
    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
    : isSell
    ? 'bg-red-500/15 text-red-400 border-red-500/30'
    : 'bg-zinc-600/15 text-zinc-400 border-zinc-500/30';

  const confidenceColor =
    signal.confidence.level === 'Strong' ? 'text-emerald-400' :
    signal.confidence.level === 'Moderate' ? 'text-amber-400' : 'text-red-400';

  return (
    <div
      className="relative rounded-xl border border-border bg-card hover:border-primary/30 hover:bg-primary/5 transition-all duration-200 cursor-pointer group overflow-hidden"
      onClick={onClick}
      data-testid={`analysis-card-${signal.id}`}
    >
      {signal.imageDataUrl && (
        <div className="h-24 overflow-hidden bg-black/40 border-b border-border">
          <img
            src={signal.imageDataUrl}
            alt="Chart"
            className="w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity"
          />
        </div>
      )}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <div className="font-semibold text-sm text-foreground font-mono">{signal.pair}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{signal.timeframe} Timeframe</div>
          </div>
          <span className={cn('text-xs font-bold px-2.5 py-1 rounded-full border flex-shrink-0', signalBadge)}>
            {signal.signal}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mb-3">
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Entry</div>
            <div className="text-xs font-mono text-foreground">{signal.entry}</div>
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Confidence</div>
            <div className={cn('text-xs font-semibold', confidenceColor)}>
              {signal.confidence.total}% <span className="font-normal text-muted-foreground">{signal.confidence.level}</span>
            </div>
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wide">SL</div>
            <div className="text-xs font-mono text-red-400">{signal.sl}</div>
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wide">RR</div>
            <div className="text-xs font-mono text-primary">{signal.rrRatio}</div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="text-[10px] text-muted-foreground">
            {format(new Date(signal.analyzedAt), 'MMM d, yyyy HH:mm')}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onDelete}
              data-testid={`delete-analysis-${signal.id}`}
              className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
          </div>
        </div>
      </div>
    </div>
  );
}

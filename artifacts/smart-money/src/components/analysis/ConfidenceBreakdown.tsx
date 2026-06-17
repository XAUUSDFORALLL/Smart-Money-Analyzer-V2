import type { ConfidenceBreakdown as ConfBreakdown } from '@/lib/types';
import { cn } from '@/lib/utils';

interface ConfidenceBreakdownProps {
  breakdown: ConfBreakdown;
}

const COMPONENTS = [
  { key: 'bos' as const, label: 'BOS', max: 15 },
  { key: 'choch' as const, label: 'CHOCH', max: 15 },
  { key: 'fvg' as const, label: 'FVG', max: 15 },
  { key: 'orderBlock' as const, label: 'Order Block', max: 15 },
  { key: 'liquiditySweep' as const, label: 'Liquidity Sweep', max: 10 },
  { key: 'idm' as const, label: 'IDM', max: 10 },
  { key: 'smt' as const, label: 'SMT', max: 10 },
  { key: 'keyLevel' as const, label: 'Key Level', max: 10 },
];

export function ConfidenceBreakdownPanel({ breakdown }: ConfidenceBreakdownProps) {
  const levelColor =
    breakdown.level === 'Strong' ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30' :
    breakdown.level === 'Moderate' ? 'text-amber-400 bg-amber-400/10 border-amber-400/30' :
    'text-red-400 bg-red-400/10 border-red-400/30';

  const barColor =
    breakdown.level === 'Strong' ? 'bg-emerald-500' :
    breakdown.level === 'Moderate' ? 'bg-amber-500' :
    'bg-red-500';

  return (
    <div className="rounded-xl border border-border bg-card p-5" data-testid="confidence-breakdown">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-foreground uppercase tracking-wider">Confidence Breakdown</h3>
        <div className={cn('flex items-center gap-2 px-3 py-1 rounded-full border text-sm font-semibold', levelColor)}>
          <span>{breakdown.total}/100</span>
          <span className="text-xs opacity-70">{breakdown.level}</span>
        </div>
      </div>

      <div className="mb-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
          <span>Overall Score</span>
          <span className="font-mono">{breakdown.total}%</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-muted overflow-hidden">
          <div
            className={cn('h-full rounded-full transition-all duration-700', barColor)}
            style={{ width: `${breakdown.total}%` }}
            data-testid="confidence-bar"
          />
        </div>
        <div className="flex justify-between text-[10px] text-muted-foreground mt-1 font-mono">
          <span>0 Weak</span>
          <span>50 Moderate</span>
          <span>75 Strong</span>
        </div>
      </div>

      <div className="space-y-2">
        {COMPONENTS.map(({ key, label, max }) => {
          const value = breakdown[key];
          const pct = (value / max) * 100;
          const active = value > 0;
          return (
            <div key={key} className="flex items-center gap-3" data-testid={`conf-${key}`}>
              <div className={cn(
                'flex-shrink-0 w-2 h-2 rounded-full',
                active ? 'bg-emerald-500' : 'bg-muted-foreground/30'
              )} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-0.5">
                  <span className={cn('text-xs font-medium', active ? 'text-foreground' : 'text-muted-foreground')}>
                    {label}
                  </span>
                  <span className={cn('text-xs font-mono', active ? 'text-foreground' : 'text-muted-foreground')}>
                    +{value}/{max}
                  </span>
                </div>
                <div className="w-full h-1 rounded-full bg-muted overflow-hidden">
                  <div
                    className={cn('h-full rounded-full transition-all duration-500', active ? 'bg-primary' : 'bg-muted-foreground/20')}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

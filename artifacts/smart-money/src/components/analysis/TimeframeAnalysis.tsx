import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { TradeSignal } from '@/lib/types';
import { cn } from '@/lib/utils';

interface TimeframeAnalysisProps {
  signal: TradeSignal;
}

function Row({ label, value, positive }: { label: string; value: string | boolean; positive?: boolean }) {
  if (typeof value === 'boolean') {
    return (
      <div className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
        <span className="text-xs text-muted-foreground uppercase tracking-wide">{label}</span>
        <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', value ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400')}>
          {value ? 'YES' : 'NO'}
        </span>
      </div>
    );
  }
  return (
    <div className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
      <span className="text-xs text-muted-foreground uppercase tracking-wide">{label}</span>
      <span className={cn('text-sm font-mono font-medium', positive !== undefined ? (positive ? 'text-emerald-400' : 'text-red-400') : 'text-foreground')}>
        {value}
      </span>
    </div>
  );
}

export function TimeframeAnalysis({ signal }: TimeframeAnalysisProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-5" data-testid="timeframe-analysis">
      <h3 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-4">Timeframe Analysis</h3>
      <Tabs defaultValue="h4">
        <TabsList className="grid grid-cols-5 w-full mb-4 bg-muted/50">
          {['h4', 'h1', 'm15', 'm5', 'm1'].map(tf => (
            <TabsTrigger key={tf} value={tf} className="text-xs font-mono uppercase data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              {tf.toUpperCase()}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="h4" className="mt-0">
          <div className="space-y-0">
            <Row label="Trend" value={signal.h4.trend} positive={signal.h4.trend === 'Bullish'} />
            <Row label="Market Direction" value={signal.h4.direction} />
            <Row label="Premium Zone" value={signal.h4.premiumZone} />
            <Row label="Discount Zone" value={signal.h4.discountZone} />
            <Row label="Liquidity Target" value={signal.h4.liquidityTarget} />
            <Row label="Major Resistance" value={signal.h4.majorResistance} />
            <Row label="Major Support" value={signal.h4.majorSupport} />
          </div>
        </TabsContent>

        <TabsContent value="h1" className="mt-0">
          <div className="space-y-0">
            <Row label="BOS" value={signal.h1.bos} />
            <Row label="BOS Level" value={signal.h1.bosLevel} />
            <Row label="CHOCH" value={signal.h1.choch} />
            <Row label="CHOCH Level" value={signal.h1.chochLevel} />
            <Row label="IDM" value={signal.h1.idm} />
            <Row label="Internal Structure" value={signal.h1.internalStructure} positive={signal.h1.internalStructure === 'Bullish'} />
            <div className="py-2">
              <span className="text-xs text-muted-foreground uppercase tracking-wide">Liquidity Areas</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {signal.h1.liquidityAreas.map((area, i) => (
                  <span key={i} className="text-xs font-mono px-2 py-0.5 rounded bg-muted border border-border text-foreground">
                    {area}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="m15" className="mt-0">
          <div className="space-y-0">
            <Row label="Order Block Type" value={signal.m15.orderBlockType} positive={signal.m15.orderBlockType === 'Bullish OB'} />
            <Row label="Order Block Level" value={signal.m15.orderBlockLevel} />
            <Row label="FVG Range" value={signal.m15.fvgRange} />
            <Row label="Mitigation Area" value={signal.m15.mitigationArea} />
            <Row label="Entry Zone" value={signal.m15.entryZone} />
          </div>
        </TabsContent>

        <TabsContent value="m5" className="mt-0">
          <div className="space-y-0">
            <Row label="SMT Divergence" value={signal.m5.smt} />
            <Row label="Liquidity Grab" value={signal.m5.liquidityGrab} />
            <Row label="Reclaim" value={signal.m5.reclaim} />
            <Row label="Confirmation Direction" value={signal.m5.confirmationDirection} positive={signal.m5.confirmationDirection === 'Long'} />
          </div>
        </TabsContent>

        <TabsContent value="m1" className="mt-0">
          <div className="space-y-0">
            <Row label="Entry Price" value={signal.m1.entryPrice} />
            <Row label="Stop Loss" value={signal.m1.stopLoss} />
            <Row label="Take Profit 1" value={signal.m1.tp1} positive={true} />
            <Row label="Take Profit 2" value={signal.m1.tp2} positive={true} />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

import type { TradeSignal } from '@/lib/types';

interface SwingCardProps {
  signal: TradeSignal;
}

function SwingRow({ label, value, highlight }: { label: string; value: string; highlight?: 'green' | 'red' | 'neutral' }) {
  const valueClass = highlight === 'green' ? 'text-emerald-400' : highlight === 'red' ? 'text-red-400' : 'text-foreground';
  return (
    <div className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
      <span className="text-xs text-muted-foreground uppercase tracking-wide">{label}</span>
      <span className={`text-sm font-mono font-medium ${valueClass}`}>{value}</span>
    </div>
  );
}

export function SwingCard({ signal }: SwingCardProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-5" data-testid="swing-card">
      <h3 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-4">Swing Analysis</h3>
      <div className="space-y-0">
        <SwingRow label="Swing High" value={signal.swing.swingHigh} highlight="red" />
        <SwingRow label="Swing Low" value={signal.swing.swingLow} highlight="green" />
        <SwingRow label="Swing Entry Zone" value={signal.swing.swingEntryZone} />
        <SwingRow label="Swing SL" value={signal.swing.swingSL} highlight="red" />
        <SwingRow label="Swing TP1" value={signal.swing.swingTP1} highlight="green" />
        <SwingRow label="Swing TP2" value={signal.swing.swingTP2} highlight="green" />
      </div>
    </div>
  );
}

import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Layers } from 'lucide-react';

export type LayerKey =
  | 'swings'
  | 'bos'
  | 'orderBlocks'
  | 'fvg'
  | 'liquidity'
  | 'sr'
  | 'premiumDiscount'
  | 'tradeSetup';

export type LayerState = Record<LayerKey, boolean>;

export const DEFAULT_LAYERS: LayerState = {
  swings:         true,
  bos:            true,
  orderBlocks:    true,
  fvg:            true,
  liquidity:      true,
  sr:             true,
  premiumDiscount:true,
  tradeSetup:     true,
};

const LAYER_CONFIG: { key: LayerKey; label: string; color: string }[] = [
  { key: 'swings',          label: 'Swings',           color: '#f59e0b' },
  { key: 'bos',             label: 'BOS / CHoCH',      color: '#22c55e' },
  { key: 'orderBlocks',     label: 'Order Blocks',     color: '#3b82f6' },
  { key: 'fvg',             label: 'FVG',              color: '#8b5cf6' },
  { key: 'liquidity',       label: 'Liquidity',        color: '#38bdf8' },
  { key: 'sr',              label: 'Support / Resist', color: '#22d3ee' },
  { key: 'premiumDiscount', label: 'Premium / Discount', color: '#ef4444' },
  { key: 'tradeSetup',      label: 'Trade Setup',      color: '#fbbf24' },
];

interface LayerPanelProps {
  layers: LayerState;
  onChange: (layers: LayerState) => void;
}

export function LayerPanel({ layers, onChange }: LayerPanelProps) {
  const toggle = (key: LayerKey) => {
    onChange({ ...layers, [key]: !layers[key] });
  };

  const allOn  = Object.values(layers).every(Boolean);
  const allOff = Object.values(layers).every(v => !v);

  const toggleAll = () => {
    const next = allOn ? false : true;
    const newState = {} as LayerState;
    LAYER_CONFIG.forEach(({ key }) => { newState[key] = next; });
    onChange(newState);
  };

  return (
    <div className="mt-3 rounded-lg border border-border bg-muted/30 p-3">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          <Layers className="w-3.5 h-3.5" />
          Layers
        </div>
        <button
          onClick={toggleAll}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {allOn ? 'Hide All' : allOff ? 'Show All' : 'Show All'}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2">
        {LAYER_CONFIG.map(({ key, label, color }) => (
          <div key={key} className="flex items-center gap-2">
            <Switch
              id={`layer-${key}`}
              checked={layers[key]}
              onCheckedChange={() => toggle(key)}
              className="scale-90"
            />
            <Label
              htmlFor={`layer-${key}`}
              className="flex items-center gap-1.5 text-xs cursor-pointer select-none"
            >
              <span
                className="inline-block w-2 h-2 rounded-full flex-shrink-0"
                style={{ backgroundColor: color }}
              />
              {label}
            </Label>
          </div>
        ))}
      </div>
    </div>
  );
}

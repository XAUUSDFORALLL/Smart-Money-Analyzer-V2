import { useState } from 'react';
import type { MultiTFSignal, OverlayData } from '@/lib/types';
import { CanvasOverlay } from './CanvasOverlay';
import { cn } from '@/lib/utils';

interface Props {
  result: MultiTFSignal;
}

type TFTab = 'H1' | 'M15' | 'M5' | 'M1';

const TABS: { key: TFTab; label: string; sublabel: string }[] = [
  { key: 'H1',  label: 'H1',  sublabel: 'Structure' },
  { key: 'M15', label: 'M15', sublabel: 'Setup' },
  { key: 'M5',  label: 'M5',  sublabel: 'Confirm' },
  { key: 'M1',  label: 'M1',  sublabel: 'Entry' },
];

export function MultiTFOverlay({ result }: Props) {
  const [activeTab, setActiveTab] = useState<TFTab>('H1');

  const tfMap: Record<TFTab, { imageDataUrl: string; overlayData: OverlayData; label: string }> = {
    H1:  { imageDataUrl: result.h1.imageDataUrl,  overlayData: result.h1.overlayData,  label: 'H1 — Structure' },
    M15: { imageDataUrl: result.m15.imageDataUrl, overlayData: result.m15.overlayData, label: 'M15 — Setup' },
    M5:  { imageDataUrl: result.m5.imageDataUrl,  overlayData: result.m5.overlayData,  label: 'M5 — Confirmation' },
    M1:  { imageDataUrl: result.m1.imageDataUrl,  overlayData: result.m1.overlayData,  label: 'M1 — Entry' },
  };

  const current = tfMap[activeTab];

  return (
    <div className="space-y-3">
      {/* Timeframe Tab Selector */}
      <div className="flex gap-1 rounded-lg border border-border bg-muted/30 p-1">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'flex-1 flex flex-col items-center py-1.5 rounded-md text-xs font-mono font-semibold transition-all duration-150',
              activeTab === tab.key
                ? 'bg-card border border-border text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span>{tab.label}</span>
            <span className="text-[9px] font-normal opacity-60">{tab.sublabel}</span>
          </button>
        ))}
      </div>

      {/* Overlay for the selected TF */}
      <CanvasOverlay
        key={activeTab}
        imageDataUrl={current.imageDataUrl}
        overlayData={current.overlayData}
        headerLabel={current.label}
      />
    </div>
  );
}

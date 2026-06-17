import { useState, useCallback } from 'react';
import { ChartUploader } from '@/components/upload/ChartUploader';
import { SignalCard } from '@/components/analysis/SignalCard';
import { ConfidenceBreakdownPanel } from '@/components/analysis/ConfidenceBreakdown';
import { TimeframeAnalysis } from '@/components/analysis/TimeframeAnalysis';
import { SwingCard } from '@/components/analysis/SwingCard';
import { CanvasOverlay } from '@/components/overlay/CanvasOverlay';
import { DebugPanel } from '@/components/overlay/DebugPanel';
import { SignalDecisionPanel } from '@/components/analysis/SignalDecisionPanel';
import { MultiTFUploader, type TFFiles } from '@/components/analysis/MultiTFUploader';
import { MultiTFResultPanel } from '@/components/analysis/MultiTFResultPanel';
import { MultiTFOverlay } from '@/components/overlay/MultiTFOverlay';
import { analyzeChart, analyzeMultiTimeframe } from '@/lib/analysisEngine';
import { useAnalyses } from '@/hooks/useAnalyses';
import type { TradeSignal, Timeframe, MultiTFSignal } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Toaster } from '@/components/ui/toaster';
import { ScanLine, Save, CheckCircle, ChevronDown, Check, Layers } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Progress } from '@/components/ui/progress';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

const PAIRS: Record<string, string[]> = {
  'Forex Majors': ['EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'USDCAD', 'NZDUSD'],
  'Forex Minors': ['EURGBP', 'EURJPY', 'GBPJPY', 'AUDJPY', 'EURCHF'],
  'Metals': ['XAUUSD', 'XAGUSD'],
  'Indices': ['US30', 'US500', 'NAS100', 'GER40', 'UK100'],
  'Crypto': ['BTCUSD', 'ETHUSD'],
};

const TIMEFRAMES: Timeframe[] = ['H4', 'H1', 'M15', 'M5', 'M1'];

const TF_LABELS: Record<Timeframe, string> = {
  H4: 'Macro Bias',
  H1: 'Structure',
  M15: 'Setup',
  M5: 'Confirmation',
  M1: 'Entry',
};

type AnalyzerMode = 'single' | 'multi';

const EMPTY_TF_FILES: TFFiles = { h1: null, m15: null, m5: null, m1: null };

export default function Analyzer() {
  const [mode, setMode] = useState<AnalyzerMode>('single');

  // ── Single-chart state ──
  const [file, setFile] = useState<File | null>(null);
  const [pair, setPair] = useState<string>('');
  const [timeframe, setTimeframe] = useState<Timeframe | ''>('');
  const [result, setResult] = useState<TradeSignal | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [pairOpen, setPairOpen] = useState(false);
  const [pairSearch, setPairSearch] = useState('');

  // ── Multi-TF state ──
  const [mtfPair, setMtfPair] = useState<string>('');
  const [mtfPairOpen, setMtfPairOpen] = useState(false);
  const [mtfPairSearch, setMtfPairSearch] = useState('');
  const [tfFiles, setTfFiles] = useState<TFFiles>(EMPTY_TF_FILES);
  const [mtfResult, setMtfResult] = useState<MultiTFSignal | null>(null);
  const [mtfAnalyzing, setMtfAnalyzing] = useState(false);
  const [mtfProgress, setMtfProgress] = useState(0);
  const [mtfError, setMtfError] = useState('');
  const [mtfStep, setMtfStep] = useState(0);

  const { addAnalysis } = useAnalyses();
  const { toast } = useToast();

  const canAnalyze = !!file && !!pair && !!timeframe && !analyzing;
  const allTFUploaded = tfFiles.h1 && tfFiles.m15 && tfFiles.m5 && tfFiles.m1;
  const canMtfAnalyze = !!allTFUploaded && !!mtfPair && !mtfAnalyzing;

  const handleFile = useCallback((f: File) => {
    setFile(f);
    setResult(null);
    setSaved(false);
    setError('');
  }, []);

  const handleClear = useCallback(() => {
    setFile(null);
    setResult(null);
    setSaved(false);
    setError('');
    setProgress(0);
  }, []);

  const handleAnalyze = async () => {
    if (!file || !pair || !timeframe) return;
    setAnalyzing(true);
    setResult(null);
    setSaved(false);
    setError('');
    setProgress(0);

    const interval = setInterval(() => {
      setProgress(p => Math.min(p + Math.random() * 18 + 5, 90));
    }, 150);

    try {
      const signal = await analyzeChart(file, pair, timeframe as Timeframe);
      clearInterval(interval);
      setProgress(100);
      await new Promise(r => setTimeout(r, 300));
      setResult(signal);
    } catch (err: unknown) {
      clearInterval(interval);
      setProgress(0);
      const msg = err instanceof Error ? err.message : 'UNKNOWN';
      if (msg === 'QUALITY_TOO_LOW' || msg === 'CANVAS_FAILED') {
        setError('Chart quality too low. Please upload a clearer screenshot.');
      } else {
        setError('Analysis failed. Please try again.');
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = () => {
    if (!result) return;
    addAnalysis(result);
    setSaved(true);
    toast({ title: 'Analysis saved', description: `${result.pair} ${result.timeframe} analysis saved to history.` });
  };

  const handleMtfAnalyze = async () => {
    if (!tfFiles.h1 || !tfFiles.m15 || !tfFiles.m5 || !tfFiles.m1 || !mtfPair) return;
    setMtfAnalyzing(true);
    setMtfResult(null);
    setMtfError('');
    setMtfProgress(0);
    setMtfStep(0);

    const steps = ['Analyzing H1 structure...', 'Analyzing M15 setup...', 'Analyzing M5 confirmation...', 'Analyzing M1 entry...'];
    let stepIdx = 0;
    const stepInterval = setInterval(() => {
      setMtfProgress(p => Math.min(p + 20, 88));
      if (stepIdx < 3) { stepIdx++; setMtfStep(stepIdx); }
    }, 600);

    try {
      const signal = await analyzeMultiTimeframe(
        { h1: tfFiles.h1, m15: tfFiles.m15, m5: tfFiles.m5, m1: tfFiles.m1 },
        mtfPair,
      );
      clearInterval(stepInterval);
      setMtfProgress(100);
      setMtfStep(4);
      await new Promise(r => setTimeout(r, 300));
      setMtfResult(signal);
    } catch (err: unknown) {
      clearInterval(stepInterval);
      setMtfProgress(0);
      const msg = err instanceof Error ? err.message : 'UNKNOWN';
      setMtfError(
        msg === 'QUALITY_TOO_LOW' || msg === 'CANVAS_FAILED'
          ? 'One or more screenshots have insufficient quality. Please upload clearer images.'
          : 'Multi-timeframe analysis failed. Please try again.',
      );
    } finally {
      setMtfAnalyzing(false);
    }
  };

  const filteredMtfPairGroups = Object.entries(PAIRS).reduce<Record<string, string[]>>(
    (acc, [group, pairs]) => {
      const filtered = pairs.filter(p => p.toLowerCase().includes(mtfPairSearch.toLowerCase()));
      if (filtered.length > 0) acc[group] = filtered;
      return acc;
    },
    {}
  );

  const filteredPairGroups = Object.entries(PAIRS).reduce<Record<string, string[]>>(
    (acc, [group, pairs]) => {
      const filtered = pairs.filter(p => p.toLowerCase().includes(pairSearch.toLowerCase()));
      if (filtered.length > 0) acc[group] = filtered;
      return acc;
    },
    {}
  );

  const MTF_STEP_LABELS = [
    'Loading screenshots...',
    'Analyzing H1 structure...',
    'Analyzing M15 setup...',
    'Analyzing M5 confirmation...',
    'Analyzing M1 entry...',
  ];

  return (
    <div className="p-3 sm:p-6 max-w-4xl mx-auto space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">Chart Analyzer</h1>
        <p className="text-sm text-muted-foreground mt-1">Upload a chart screenshot and get Smart Money Concept analysis</p>
      </div>

      {/* Mode Toggle */}
      <div className="flex gap-1 rounded-xl border border-border bg-muted/30 p-1 w-full max-w-xs">
        <button
          onClick={() => setMode('single')}
          className={cn(
            'flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-150',
            mode === 'single'
              ? 'bg-card border border-border text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <ScanLine className="w-3.5 h-3.5" />
          Single Chart
        </button>
        <button
          onClick={() => setMode('multi')}
          className={cn(
            'flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-150',
            mode === 'multi'
              ? 'bg-card border border-border text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Layers className="w-3.5 h-3.5" />
          Multi TF
        </button>
      </div>

      {/* ── MULTI TIMEFRAME MODE ────────────────────────────────────────── */}
      {mode === 'multi' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left: Upload + Pair + Analyze */}
            <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4">
              <MultiTFUploader files={tfFiles} onChange={setTfFiles} />

              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  Trading Pair
                </label>
                <Popover open={mtfPairOpen} onOpenChange={setMtfPairOpen}>
                  <PopoverTrigger asChild>
                    <button className={cn(
                      'w-full flex items-center justify-between px-3 py-2.5 rounded-md border text-sm font-mono transition-colors',
                      'bg-background border-input hover:border-primary/40 focus:outline-none',
                      !mtfPair && 'text-muted-foreground',
                    )}>
                      <span>{mtfPair || 'Select pair...'}</span>
                      <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start" sideOffset={4}>
                    <Command shouldFilter={false}>
                      <CommandInput
                        placeholder="Search pairs..."
                        value={mtfPairSearch}
                        onValueChange={setMtfPairSearch}
                        className="h-9"
                      />
                      <CommandList className="max-h-64 overflow-y-auto">
                        <CommandEmpty>No pairs found.</CommandEmpty>
                        {Object.entries(filteredMtfPairGroups).map(([group, pairs]) => (
                          <CommandGroup key={group} heading={group}>
                            {pairs.map(p => (
                              <CommandItem
                                key={p}
                                value={p}
                                onSelect={() => { setMtfPair(p); setMtfPairOpen(false); setMtfPairSearch(''); }}
                                className="font-mono text-sm cursor-pointer"
                              >
                                <Check className={cn('w-3.5 h-3.5 mr-2', mtfPair === p ? 'opacity-100 text-primary' : 'opacity-0')} />
                                {p}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        ))}
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>

              <button
                onClick={handleMtfAnalyze}
                disabled={!canMtfAnalyze}
                className={cn(
                  'w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all duration-200',
                  canMtfAnalyze
                    ? 'bg-primary text-primary-foreground hover:opacity-90 shadow-lg shadow-primary/20 cursor-pointer'
                    : 'bg-muted text-muted-foreground cursor-not-allowed opacity-50',
                )}
              >
                <ScanLine className="w-4 h-4" />
                {mtfAnalyzing ? 'Analyzing...' : 'Analyze All Timeframes'}
              </button>

              <AnimatePresence>
                {mtfAnalyzing && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{MTF_STEP_LABELS[mtfStep]}</span>
                      <span className="font-mono">{Math.round(mtfProgress)}%</span>
                    </div>
                    <Progress value={mtfProgress} className="h-1.5" />
                    <div className="flex justify-between">
                      {['H1', 'M15', 'M5', 'M1'].map((tf, i) => (
                        <span key={tf} className={cn(
                          'text-[10px] font-mono font-semibold',
                          mtfStep > i ? 'text-emerald-400' : mtfStep === i ? 'text-primary' : 'text-muted-foreground/40',
                        )}>{tf}</span>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {mtfError && (
                <div className="px-3 py-2 rounded-md bg-destructive/10 border border-destructive/30 text-sm text-destructive">
                  {mtfError}
                </div>
              )}
            </div>

            {/* Right: Analysis Flow */}
            <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                Multi-TF Analysis Flow
              </div>
              <div className="space-y-2">
                {[
                  { label: 'Upload H1 Screenshot', done: !!tfFiles.h1 },
                  { label: 'Upload M15 Screenshot', done: !!tfFiles.m15 },
                  { label: 'Upload M5 Screenshot', done: !!tfFiles.m5 },
                  { label: 'Upload M1 Screenshot', done: !!tfFiles.m1 },
                  { label: 'Select Trading Pair', done: !!mtfPair },
                  { label: 'Run Confluence Analysis', done: !!mtfResult },
                ].map((step, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className={cn(
                      'flex items-center justify-center w-6 h-6 rounded-full border text-xs font-mono font-bold flex-shrink-0',
                      step.done ? 'bg-primary border-primary text-primary-foreground' : 'border-border text-muted-foreground',
                    )}>
                      {step.done ? <CheckCircle className="w-3.5 h-3.5" /> : i + 1}
                    </div>
                    <span className={cn('text-sm', step.done ? 'text-foreground' : 'text-muted-foreground')}>{step.label}</span>
                  </div>
                ))}
              </div>
              {mtfPair && (
                <div className="mt-4 pt-4 border-t border-border">
                  <div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Selected</div>
                  <div className="font-mono text-sm text-foreground font-semibold">{mtfPair} — Multi TF</div>
                </div>
              )}
            </div>
          </div>

          {/* Multi-TF Results */}
          <AnimatePresence>
            {mtfResult && (
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 24 }}
                transition={{ type: 'spring', damping: 20, stiffness: 200 }}
                className="space-y-4"
              >
                <h2 className="text-base font-semibold text-foreground">Multi-Timeframe Analysis Results</h2>
                <MultiTFResultPanel result={mtfResult} />
                <MultiTFOverlay result={mtfResult} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ── SINGLE CHART MODE ───────────────────────────────────────────── */}
      {mode === 'single' && (
      <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4 sm:space-y-5">
          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              1. Chart Screenshot
            </label>
            <ChartUploader file={file} onFile={handleFile} onClear={handleClear} error={error} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              2. Trading Pair
            </label>
            <Popover open={pairOpen} onOpenChange={setPairOpen}>
              <PopoverTrigger asChild>
                <button
                  data-testid="pair-select"
                  className={cn(
                    'w-full flex items-center justify-between px-3 py-2.5 rounded-md border text-sm font-mono transition-colors',
                    'bg-background border-input hover:border-primary/40 focus:outline-none',
                    !pair && 'text-muted-foreground'
                  )}
                >
                  <span>{pair || 'Select pair...'}</span>
                  <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start" sideOffset={4}>
                <Command shouldFilter={false}>
                  <CommandInput
                    placeholder="Search pairs..."
                    value={pairSearch}
                    onValueChange={setPairSearch}
                    className="h-9"
                  />
                  <CommandList className="max-h-64 overflow-y-auto">
                    <CommandEmpty>No pairs found.</CommandEmpty>
                    {Object.entries(filteredPairGroups).map(([group, pairs]) => (
                      <CommandGroup key={group} heading={group}>
                        {pairs.map(p => (
                          <CommandItem
                            key={p}
                            value={p}
                            onSelect={() => {
                              setPair(p);
                              setPairOpen(false);
                              setPairSearch('');
                            }}
                            className="font-mono text-sm cursor-pointer"
                          >
                            <Check className={cn('w-3.5 h-3.5 mr-2', pair === p ? 'opacity-100 text-primary' : 'opacity-0')} />
                            {p}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    ))}
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              3. Timeframe
            </label>
            <div
              className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
              style={{ WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none' }}
              data-testid="timeframe-selector"
            >
              {TIMEFRAMES.map(tf => (
                <button
                  key={tf}
                  onClick={() => setTimeframe(tf)}
                  data-testid={`tf-${tf}`}
                  className={cn(
                    'flex flex-col items-center flex-shrink-0 py-2 px-3 rounded-lg border text-xs font-mono font-semibold transition-all duration-150 min-w-[52px]',
                    timeframe === tf
                      ? 'bg-primary/10 border-primary/40 text-primary'
                      : 'border-border text-muted-foreground hover:border-primary/30 hover:text-foreground hover:bg-muted/40'
                  )}
                >
                  <span>{tf}</span>
                  <span className="text-[9px] font-normal opacity-70 mt-0.5 text-center leading-tight">{TF_LABELS[tf]}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleAnalyze}
            disabled={!canAnalyze}
            data-testid="analyze-button"
            className={cn(
              'w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all duration-200',
              canAnalyze
                ? 'bg-primary text-primary-foreground hover:opacity-90 shadow-lg shadow-primary/20 cursor-pointer'
                : 'bg-muted text-muted-foreground cursor-not-allowed opacity-50'
            )}
          >
            <ScanLine className="w-4 h-4" />
            {analyzing ? 'Analyzing...' : 'Analyze Chart'}
          </button>

          <AnimatePresence>
            {analyzing && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Analyzing chart patterns...</span>
                    <span className="font-mono">{Math.round(progress)}%</span>
                  </div>
                  <Progress value={progress} className="h-1.5" />
                  <div className="text-xs text-muted-foreground/70 text-center font-mono">
                    {progress < 30 ? 'Reading image data...' : progress < 60 ? 'Detecting structures...' : progress < 85 ? 'Calculating confidence...' : 'Generating setup...'}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            <span>Analysis Flow</span>
          </div>
          <div className="space-y-2">
            {[
              { label: 'Upload Screenshot', done: !!file },
              { label: 'Select Pair', done: !!pair },
              { label: 'Select Timeframe', done: !!timeframe },
              { label: 'Analyze', done: !!result },
              { label: 'Generate Trading Setup', done: !!result },
            ].map((step, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className={cn(
                  'flex items-center justify-center w-6 h-6 rounded-full border text-xs font-mono font-bold flex-shrink-0',
                  step.done ? 'bg-primary border-primary text-primary-foreground' : 'border-border text-muted-foreground'
                )}>
                  {step.done ? <CheckCircle className="w-3.5 h-3.5" /> : i + 1}
                </div>
                <span className={cn('text-sm', step.done ? 'text-foreground' : 'text-muted-foreground')}>{step.label}</span>
              </div>
            ))}
          </div>
          {pair && (
            <div className="mt-4 pt-4 border-t border-border">
              <div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Selected</div>
              <div className="font-mono text-sm text-foreground font-semibold">{pair} {timeframe}</div>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: 'spring', damping: 20, stiffness: 200 }}
            className="space-y-4"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-base font-semibold text-foreground">Analysis Results</h2>
              <button
                onClick={handleSave}
                disabled={saved}
                data-testid="save-analysis-button"
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-150',
                  saved
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 cursor-default'
                    : 'bg-primary text-primary-foreground hover:opacity-90 cursor-pointer'
                )}
              >
                {saved ? <><CheckCircle className="w-4 h-4" /> Saved</> : <><Save className="w-4 h-4" /> Save Analysis</>}
              </button>
            </div>

            <SignalCard signal={result} />

            {result.overlayData && (
              <SignalDecisionPanel signal={result} />
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ConfidenceBreakdownPanel breakdown={result.confidence} />
              <SwingCard signal={result} />
            </div>
            <TimeframeAnalysis signal={result} />

            {result.imageDataUrl && (
              <CanvasOverlay signal={result} />
            )}

            {result.overlayData && (
              <DebugPanel od={result.overlayData} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
      </div>
      )}

      <Toaster />
    </div>
  );
}

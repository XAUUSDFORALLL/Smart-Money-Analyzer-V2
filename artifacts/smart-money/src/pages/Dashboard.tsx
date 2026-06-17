import { Link } from 'wouter';
import { useAnalyses } from '@/hooks/useAnalyses';
import { AnalysisCard } from '@/components/analysis/AnalysisCard';
import { TrendingUp, TrendingDown, Minus, BarChart2, ScanLine, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

export default function Dashboard() {
  const { analyses, deleteAnalysis } = useAnalyses();

  const total = analyses.length;
  const buys = analyses.filter(a => a.signal === 'BUY').length;
  const sells = analyses.filter(a => a.signal === 'SELL').length;
  const noTrades = analyses.filter(a => a.signal === 'NO TRADE').length;
  const avgConf = total > 0
    ? Math.round(analyses.reduce((sum, a) => sum + a.confidence.total, 0) / total)
    : 0;

  const recent = analyses.slice(0, 5);

  const stats = [
    { label: 'Total Analyses', value: total, icon: BarChart2, color: 'text-primary', bg: 'bg-primary/10' },
    { label: 'BUY Signals', value: buys, icon: TrendingUp, color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
    { label: 'SELL Signals', value: sells, icon: TrendingDown, color: 'text-red-400', bg: 'bg-red-400/10' },
    { label: 'No Trade', value: noTrades, icon: Minus, color: 'text-zinc-400', bg: 'bg-zinc-600/10' },
    { label: 'Avg Confidence', value: total > 0 ? `${avgConf}%` : '—', icon: AlertTriangle, color: 'text-amber-400', bg: 'bg-amber-400/10' },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-foreground tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">Your Smart Money analysis overview</p>
      </div>

      <motion.div
        className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4"
        initial="hidden"
        animate="visible"
        variants={{ visible: { transition: { staggerChildren: 0.07 } } }}
      >
        {stats.map((stat) => (
          <motion.div
            key={stat.label}
            variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }}
            className="rounded-xl border border-border bg-card p-4"
            data-testid={`stat-${stat.label.toLowerCase().replace(/\s+/g, '-')}`}
          >
            <div className={cn('flex items-center justify-center w-9 h-9 rounded-lg mb-3', stat.bg)}>
              <stat.icon className={cn('w-4 h-4', stat.color)} />
            </div>
            <div className={cn('text-2xl font-bold font-mono', stat.color)}>{stat.value}</div>
            <div className="text-xs text-muted-foreground mt-1">{stat.label}</div>
          </motion.div>
        ))}
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link href="/analyze">
          <div
            className="rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary/10 p-5 cursor-pointer transition-all duration-200 group"
            data-testid="quick-analyze-card"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/15 border border-primary/20">
                <ScanLine className="w-5 h-5 text-primary" />
              </div>
              <div>
                <div className="text-sm font-semibold text-foreground">New Analysis</div>
                <div className="text-xs text-muted-foreground">Upload & analyze a chart</div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Upload a TradingView, MT4 or MT5 chart screenshot and get a full SMC analysis with BOS, CHOCH, FVG, Order Block, and more.
            </p>
            <div className="mt-3 text-xs font-semibold text-primary group-hover:underline">Start Analyzing &rarr;</div>
          </div>
        </Link>
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-foreground">Recent Analyses</h2>
          {total > 5 && (
            <Link href="/history">
              <span className="text-xs text-primary hover:underline cursor-pointer">View all {total}</span>
            </Link>
          )}
        </div>

        {recent.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-12 text-center">
            <div className="flex items-center justify-center w-14 h-14 rounded-full bg-muted mx-auto mb-4">
              <BarChart2 className="w-6 h-6 text-muted-foreground" />
            </div>
            <h3 className="text-sm font-semibold text-foreground mb-1">No analyses yet</h3>
            <p className="text-xs text-muted-foreground mb-4">Upload a chart to get your first Smart Money analysis.</p>
            <Link href="/analyze">
              <button className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity" data-testid="empty-start-analyzing">
                <ScanLine className="w-4 h-4" />
                Start Analyzing
              </button>
            </Link>
          </div>
        ) : (
          <motion.div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
            initial="hidden"
            animate="visible"
            variants={{ visible: { transition: { staggerChildren: 0.06 } } }}
          >
            {recent.map(signal => (
              <motion.div
                key={signal.id}
                variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }}
              >
                <AnalysisCard
                  signal={signal}
                  onClick={() => window.location.href = `/analysis/${signal.id}`}
                  onDelete={e => { e.stopPropagation(); deleteAnalysis(signal.id); }}
                />
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  );
}

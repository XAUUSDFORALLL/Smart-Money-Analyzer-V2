import { useParams, useLocation } from 'wouter';
import { useAnalyses } from '@/hooks/useAnalyses';
import { SignalCard } from '@/components/analysis/SignalCard';
import { ConfidenceBreakdownPanel } from '@/components/analysis/ConfidenceBreakdown';
import { TimeframeAnalysis } from '@/components/analysis/TimeframeAnalysis';
import { SwingCard } from '@/components/analysis/SwingCard';
import { ArrowLeft, Trash2, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';
import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { motion } from 'framer-motion';

export default function AnalysisDetail() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { getAnalysis, deleteAnalysis } = useAnalyses();
  const [showDelete, setShowDelete] = useState(false);

  const signal = getAnalysis(id);

  if (!signal) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <button
          onClick={() => navigate('/history')}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to History
        </button>
        <div className="rounded-xl border border-border bg-card p-14 text-center">
          <div className="flex items-center justify-center w-14 h-14 rounded-full bg-muted mx-auto mb-4">
            <AlertTriangle className="w-6 h-6 text-muted-foreground" />
          </div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Analysis not found</h3>
          <p className="text-xs text-muted-foreground mb-4">This analysis may have been deleted.</p>
          <button
            onClick={() => navigate('/history')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90"
          >
            View History
          </button>
        </div>
      </div>
    );
  }

  const handleDelete = () => {
    deleteAnalysis(signal.id);
    navigate('/history');
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/history')}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          data-testid="back-to-history"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to History
        </button>
        <button
          onClick={() => setShowDelete(true)}
          data-testid="delete-analysis-button"
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-destructive border border-destructive/30 hover:bg-destructive/10 transition-all"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Delete
        </button>
      </div>

      <div>
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-bold text-foreground tracking-tight font-mono">{signal.pair}</h1>
          <span className="text-base text-muted-foreground">{signal.timeframe} Analysis</span>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Analyzed on {format(new Date(signal.analyzedAt), 'MMMM d, yyyy at HH:mm')}
        </p>
      </div>

      <motion.div
        className="space-y-4"
        initial="hidden"
        animate="visible"
        variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
      >
        <motion.div variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }}>
          <SignalCard signal={signal} />
        </motion.div>
        <motion.div
          className="grid grid-cols-1 lg:grid-cols-2 gap-4"
          variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }}
        >
          <ConfidenceBreakdownPanel breakdown={signal.confidence} />
          <SwingCard signal={signal} />
        </motion.div>
        <motion.div variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }}>
          <TimeframeAnalysis signal={signal} />
        </motion.div>

        {signal.imageDataUrl && (
          <motion.div
            className="rounded-xl border border-border bg-card p-4"
            variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }}
          >
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Chart</div>
            <img
              src={signal.imageDataUrl}
              alt="Analyzed chart"
              className="w-full max-h-80 object-contain rounded-lg bg-black/30"
              data-testid="detail-chart-img"
            />
          </motion.div>
        )}
      </motion.div>

      <AlertDialog open={showDelete} onOpenChange={setShowDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Analysis</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove the {signal.pair} {signal.timeframe} analysis. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              data-testid="confirm-delete-detail"
            >
              <Trash2 className="w-4 h-4 mr-1.5" />
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

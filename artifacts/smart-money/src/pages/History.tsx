import { useState, useMemo } from 'react';
import { useLocation } from 'wouter';
import { useAnalyses } from '@/hooks/useAnalyses';
import { AnalysisCard } from '@/components/analysis/AnalysisCard';
import { Search, Filter, ScanLine, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { motion } from 'framer-motion';
import { Link } from 'wouter';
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

export default function History() {
  const [, navigate] = useLocation();
  const { analyses, deleteAnalysis } = useAnalyses();
  const [search, setSearch] = useState('');
  const [pairFilter, setPairFilter] = useState('all');
  const [signalFilter, setSignalFilter] = useState('all');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const uniquePairs = useMemo(() => [...new Set(analyses.map(a => a.pair))].sort(), [analyses]);

  const filtered = useMemo(() => {
    return analyses.filter(a => {
      const matchSearch = search === '' || a.pair.toLowerCase().includes(search.toLowerCase());
      const matchPair = pairFilter === 'all' || a.pair === pairFilter;
      const matchSignal = signalFilter === 'all' || a.signal === signalFilter;
      return matchSearch && matchPair && matchSignal;
    });
  }, [analyses, search, pairFilter, signalFilter]);

  const confirmDelete = () => {
    if (deleteId) {
      deleteAnalysis(deleteId);
      setDeleteId(null);
    }
  };

  return (
    <div className="p-3 sm:p-6 max-w-7xl mx-auto space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground tracking-tight">Analysis History</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {analyses.length} total {analyses.length === 1 ? 'analysis' : 'analyses'} saved
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by pair..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
            data-testid="history-search"
          />
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <Select value={pairFilter} onValueChange={setPairFilter}>
            <SelectTrigger className="w-36 font-mono text-sm" data-testid="pair-filter">
              <Filter className="w-3.5 h-3.5 mr-1.5" />
              <SelectValue placeholder="All Pairs" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Pairs</SelectItem>
              {uniquePairs.map(p => <SelectItem key={p} value={p} className="font-mono">{p}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={signalFilter} onValueChange={setSignalFilter}>
            <SelectTrigger className="w-36 text-sm" data-testid="signal-filter">
              <SelectValue placeholder="All Signals" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Signals</SelectItem>
              <SelectItem value="BUY">BUY</SelectItem>
              <SelectItem value="SELL">SELL</SelectItem>
              <SelectItem value="NO TRADE">NO TRADE</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-14 text-center">
          {analyses.length === 0 ? (
            <>
              <div className="flex items-center justify-center w-14 h-14 rounded-full bg-muted mx-auto mb-4">
                <ScanLine className="w-6 h-6 text-muted-foreground" />
              </div>
              <h3 className="text-sm font-semibold text-foreground mb-1">No analyses yet</h3>
              <p className="text-xs text-muted-foreground mb-4">Start analyzing charts to build your history.</p>
              <Link href="/analyze">
                <button className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity" data-testid="history-empty-cta">
                  <ScanLine className="w-4 h-4" />
                  Start Analyzing
                </button>
              </Link>
            </>
          ) : (
            <>
              <div className="flex items-center justify-center w-14 h-14 rounded-full bg-muted mx-auto mb-4">
                <Search className="w-6 h-6 text-muted-foreground" />
              </div>
              <h3 className="text-sm font-semibold text-foreground mb-1">No results found</h3>
              <p className="text-xs text-muted-foreground">Try adjusting your search or filters.</p>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="text-xs text-muted-foreground">
            Showing {filtered.length} of {analyses.length} {analyses.length === 1 ? 'analysis' : 'analyses'}
          </div>
          <motion.div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
            initial="hidden"
            animate="visible"
            variants={{ visible: { transition: { staggerChildren: 0.05 } } }}
          >
            {filtered.map(signal => (
              <motion.div
                key={signal.id}
                variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }}
              >
                <AnalysisCard
                  signal={signal}
                  onClick={() => navigate(`/analysis/${signal.id}`)}
                  onDelete={e => { e.stopPropagation(); setDeleteId(signal.id); }}
                />
              </motion.div>
            ))}
          </motion.div>
        </>
      )}

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Analysis</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this analysis from your history. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              data-testid="confirm-delete-button"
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

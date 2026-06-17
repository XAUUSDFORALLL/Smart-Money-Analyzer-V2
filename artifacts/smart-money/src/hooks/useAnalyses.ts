import { useState, useCallback } from 'react';
import type { TradeSignal } from '@/lib/types';

const STORAGE_KEY = 'smc_analyses';

function loadFromStorage(): TradeSignal[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as TradeSignal[];
  } catch {
    return [];
  }
}

function saveToStorage(analyses: TradeSignal[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(analyses));
  } catch {
    // storage full or unavailable
  }
}

export function useAnalyses() {
  const [analyses, setAnalyses] = useState<TradeSignal[]>(() => loadFromStorage());

  const addAnalysis = useCallback((signal: TradeSignal) => {
    setAnalyses(prev => {
      const next = [signal, ...prev];
      saveToStorage(next);
      return next;
    });
  }, []);

  const deleteAnalysis = useCallback((id: string) => {
    setAnalyses(prev => {
      const next = prev.filter(a => a.id !== id);
      saveToStorage(next);
      return next;
    });
  }, []);

  const getAnalysis = useCallback((id: string): TradeSignal | undefined => {
    return loadFromStorage().find(a => a.id === id);
  }, []);

  return { analyses, addAnalysis, deleteAnalysis, getAnalysis };
}

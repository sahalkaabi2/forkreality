// FORKREALITY — Custom React hooks

'use client';

import { useState, useEffect, useCallback } from 'react';
import { Fork, TreeNode, TreeAnalysis } from '@/types';

// ─── Fetch fork state ───────────────────────────────────────

export function useFork(id: string | null) {
  const [fork, setFork] = useState<Fork | null>(null);
  const [loading, setLoading] = useState(false);

  const fetch_ = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const res = await fetch(`/api/field/${id}`);
    if (res.ok) setFork(await res.json());
    setLoading(false);
  }, [id]);

  useEffect(() => { fetch_(); }, [fetch_]);

  return { fork, loading, refetch: fetch_ };
}

// ─── SSE stream subscription ────────────────────────────────

export function useForkStream(forkId: string | null) {
  const [status, setStatus] = useState<'generating' | 'analyzing' | 'complete' | 'error'>('generating');
  const [tree, setTree] = useState<TreeNode | null>(null);
  const [analysis, setAnalysis] = useState<TreeAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!forkId) return;

    const es = new EventSource(`/api/field/${forkId}/stream`);

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'keepalive') return;

        if (data.type === 'tree_complete' && data.tree) {
          setTree(data.tree);
          setStatus('analyzing');
        }

        if (data.type === 'analysis_complete') {
          setStatus('complete');
          if (data.analysis) setAnalysis(data.analysis);
          es.close();
        }

        if (data.type === 'error') {
          setStatus('error');
          setError(data.error || 'Unknown error');
          es.close();
        }
      } catch { /* ignore parse errors */ }
    };

    return () => { es.close(); };
  }, [forkId]);

  return { status, tree, analysis, error };
}

// ─── Probability color ──────────────────────────────────────

export function getProbabilityColor(p: number): string {
  if (p >= 0.6) return '#4ade80';
  if (p >= 0.35) return '#fbbf24';
  if (p >= 0.15) return '#fb923c';
  return '#f87171';
}

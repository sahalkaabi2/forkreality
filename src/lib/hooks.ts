// FORKREALITY — Custom React hooks

'use client';

import { useState, useEffect, useCallback } from 'react';
import { Fork, TreeNode, TreeAnalysis, ForkStatus } from '@/types';
import { applyExpansion } from './tree';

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

// ─── SSE stream + incremental tree building ─────────────────

export function useForkStream(forkId: string | null) {
  const [status, setStatus] = useState<ForkStatus>('generating');
  const [tree, setTree] = useState<TreeNode | null>(null);
  const [analysis, setAnalysis] = useState<TreeAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandingNodes, setExpandingNodes] = useState<Set<string>>(new Set());
  const [researchSummary, setResearchSummary] = useState<string | null>(null);

  useEffect(() => {
    if (!forkId) return;

    const es = new EventSource(`/api/field/${forkId}/stream`);

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'keepalive') return;

        if (data.type === 'tree_snapshot' && data.tree) {
          setTree(data.tree);
        }

        if (data.type === 'node_expanded' && data.parent_id && data.children) {
          setTree(prev => prev ? applyExpansion(prev, data.parent_id, data.children) : prev);
        }

        if (data.type === 'status_changed' && data.status) {
          setStatus(data.status);
        }

        if (data.type === 'research_complete' && data.summary) {
          setResearchSummary(data.summary);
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

  // Expand a leaf node (post-completion)
  const expandNode = useCallback(async (nodeId: string) => {
    if (!forkId) return;
    setExpandingNodes(prev => new Set(prev).add(nodeId));

    try {
      const res = await fetch(`/api/field/${forkId}/expand`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ node_id: nodeId }),
      });
      const { children } = await res.json();
      if (children && children.length === 2) {
        setTree(prev => prev ? applyExpansion(prev, nodeId, children) : prev);
      }
    } catch (err) {
      console.error('Failed to expand node:', err);
    } finally {
      setExpandingNodes(prev => {
        const next = new Set(prev);
        next.delete(nodeId);
        return next;
      });
    }
  }, [forkId]);

  return { status, tree, analysis, error, expandNode, expandingNodes, researchSummary };
}

// ─── Probability color ──────────────────────────────────────

export function getProbabilityColor(p: number): string {
  if (p >= 0.6) return '#4ade80';
  if (p >= 0.35) return '#fbbf24';
  if (p >= 0.15) return '#fb923c';
  return '#f87171';
}

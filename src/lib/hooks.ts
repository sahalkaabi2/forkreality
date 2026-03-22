// FORKREALITY — Custom React hooks

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Simulation, TimelineStep, InitialAnalysis, Branch } from '@/types';

// ─── Fetch simulation state ─────────────────────────────────────

export function useSimulation(id: string | null) {
  const [simulation, setSimulation] = useState<Simulation | null>(null);
  const [loading, setLoading] = useState(false);

  const fetch_ = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const res = await fetch(`/api/simulation/${id}`);
    if (res.ok) setSimulation(await res.json());
    setLoading(false);
  }, [id]);

  useEffect(() => { fetch_(); }, [fetch_]);

  return { simulation, loading, refetch: fetch_ };
}

// ─── Fetch steps for a branch ───────────────────────────────────

export function useSteps(simulationId: string | null, branchId: string | null) {
  const [steps, setSteps] = useState<TimelineStep[]>([]);

  useEffect(() => {
    if (!simulationId || !branchId) return;
    fetch(`/api/simulation/${simulationId}/steps?branch_id=${branchId}`)
      .then(r => r.json())
      .then(setSteps);
  }, [simulationId, branchId]);

  return steps;
}

// ─── SSE stream subscription ────────────────────────────────────

export function useSimulationStream(simulationId: string | null) {
  const [events, setEvents] = useState<any[]>([]);
  const [liveSteps, setLiveSteps] = useState<Record<string, TimelineStep[]>>({});
  const [isComplete, setIsComplete] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(true);
  const [analysis, setAnalysis] = useState<InitialAnalysis | null>(null);
  const [discoveredBranches, setDiscoveredBranches] = useState<Branch[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [brief, setBrief] = useState<any>(null);

  useEffect(() => {
    if (!simulationId) return;

    const es = new EventSource(`/api/simulation/${simulationId}/stream`);

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'keepalive') return;

        setEvents(prev => [...prev, data]);

        if (data.type === 'init_complete') {
          setIsAnalyzing(false);
          if (data.analysis) setAnalysis(data.analysis);
        }

        if (data.type === 'step_complete' && data.step) {
          setLiveSteps(prev => {
            const branchSteps = prev[data.branch_id] || [];
            return {
              ...prev,
              [data.branch_id]: [...branchSteps, data.step],
            };
          });
        }

        if (data.type === 'fork_discovered' && data.branch) {
          setDiscoveredBranches(prev => [...prev, data.branch]);
        }

        if (data.type === 'simulation_complete') {
          setIsComplete(true);
          if (data.brief) setBrief(data.brief);
          es.close();
        }

        if (data.type === 'simulation_error') {
          setError(data.error || 'Unknown error');
          es.close();
        }
      } catch { /* ignore parse errors */ }
    };

    return () => { es.close(); };
  }, [simulationId]);

  return { events, liveSteps, isComplete, isAnalyzing, analysis, discoveredBranches, error, brief };
}

// ─── Branch colors ──────────────────────────────────────────────

const BRANCH_COLORS = [
  '#3b82f6', '#f59e0b', '#10b981', '#8b5cf6',
  '#ec4899', '#06b6d4', '#f97316',
];

export function getBranchColor(index: number): string {
  return BRANCH_COLORS[index % BRANCH_COLORS.length];
}

// ─── Emotional state to color ───────────────────────────────────

export function getEmotionColor(trajectory: string): string {
  switch (trajectory) {
    case 'improving': return '#10b981';
    case 'stable': return '#f59e0b';
    case 'deteriorating': return '#ef4444';
    default: return '#555555';
  }
}

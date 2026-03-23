// FORKREALITY — Fork Engine
// Generates a binary decision tree, then analyzes it for leverage points.

import { TreeNode, TreeAnalysis } from '@/types';
import { callLLM, parseLLMJson } from './ai';
import { buildTreePrompt, buildAnalysisPrompt } from '@/prompts';
import * as db from './db';

// ─── SSE event system ───────────────────────────────────────

type EventCallback = (event: any) => void;
const globalForEngine = globalThis as unknown as { __forkreality_listeners?: Map<string, EventCallback[]> };
if (!globalForEngine.__forkreality_listeners) {
  globalForEngine.__forkreality_listeners = new Map();
}
const listeners = globalForEngine.__forkreality_listeners;

export function subscribe(fieldId: string, callback: EventCallback): () => void {
  if (!listeners.has(fieldId)) listeners.set(fieldId, []);
  listeners.get(fieldId)!.push(callback);
  return () => {
    const cbs = listeners.get(fieldId);
    if (cbs) {
      const idx = cbs.indexOf(callback);
      if (idx >= 0) cbs.splice(idx, 1);
    }
  };
}

function emit(fieldId: string, event: any) {
  const cbs = listeners.get(fieldId) || [];
  for (const cb of cbs) cb(event);
}

// ─── Main fork runner ───────────────────────────────────────

export async function runFork(forkId: string): Promise<void> {
  const fork = db.getFork(forkId);
  if (!fork) throw new Error('Fork not found');

  const { decision, context, steps } = fork.input;

  try {
    // Step 1: Generate the tree
    db.updateForkStatus(forkId, 'generating');

    const treeRaw = await callLLM(
      buildTreePrompt(decision, context, steps),
      steps <= 3 ? 4096 : steps <= 4 ? 8192 : 16384
    );

    const tree = parseLLMJson<TreeNode>(treeRaw);

    // Ensure root probability is 1.0
    tree.probability = 1.0;

    db.setTree(forkId, tree);

    emit(forkId, {
      type: 'tree_complete',
      fork_id: forkId,
      tree,
    });

    // Step 2: Analyze for leverage points
    db.updateForkStatus(forkId, 'analyzing');

    const analysisRaw = await callLLM(
      buildAnalysisPrompt(decision, context, tree),
      4096
    );

    const analysis = parseLLMJson<TreeAnalysis>(analysisRaw);
    db.setAnalysis(forkId, analysis);

    db.updateForkStatus(forkId, 'complete');
    emit(forkId, {
      type: 'analysis_complete',
      fork_id: forkId,
      analysis,
    });

  } catch (err: any) {
    console.error('Fork failed:', err);
    db.updateForkStatus(forkId, 'error');
    emit(forkId, {
      type: 'error',
      fork_id: forkId,
      error: err.message,
    });
  }
}

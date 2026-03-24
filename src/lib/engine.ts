// FORKREALITY — Fork Engine
// Iterative: expands one level at a time. Each node expansion = one AI call.
// Enhanced mode: research phase + grounded expansion + verification pass.

import { TreeNode, TreeAnalysis, ResearchContext } from '@/types';
import { callLLM, parseLLMJson, supportsSearch } from './ai';
import { buildExpandPrompt, buildAnalysisPrompt, buildGroundedExpandPrompt, buildGroundedAnalysisPrompt } from '@/prompts';
import { findNode, getLeafNodes, getPathToNode, extractLabel } from './tree';
import { runResearchPhase, selectRelevantResearch } from './research';
import { runVerificationPass, applyVerificationAdjustments } from './verify';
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

// ─── Find sibling of a node (the other child of the same parent) ──

function findSibling(tree: TreeNode, nodeId: string): TreeNode | null {
  for (const child of tree.children) {
    if (child.id === nodeId) {
      // This tree node is the parent — find the other child
      return tree.children.find(c => c.id !== nodeId) || null;
    }
    const found = findSibling(child, nodeId);
    if (found) return found;
  }
  return null;
}

// ─── Expand a single node via AI ────────────────────────────

async function expandNodeViaAI(
  decision: string,
  context: string,
  tree: TreeNode,
  nodeId: string,
  research?: ResearchContext | null
): Promise<TreeNode[]> {
  const node = findNode(tree, nodeId);
  if (!node) throw new Error(`Node ${nodeId} not found`);

  const path = getPathToNode(tree, nodeId);

  let prompt: string;
  if (research) {
    // Grounded expansion: inject relevant research + sibling context
    const researchSnippet = selectRelevantResearch(research, path);
    const sibling = findSibling(tree, nodeId);
    const siblingSummary = sibling
      ? `"${sibling.label}" (${Math.round(sibling.probability * 100)}%) — ${sibling.description}`
      : null;
    prompt = buildGroundedExpandPrompt(decision, context, node, path, researchSnippet, siblingSummary);
  } else {
    prompt = buildExpandPrompt(decision, context, node, path);
  }

  const raw = await callLLM(prompt, 1024);
  const result = parseLLMJson<{ children: TreeNode[] }>(raw);

  if (!result.children || result.children.length !== 2) {
    throw new Error('AI did not return exactly 2 children');
  }

  // Override IDs to be deterministic and unique
  result.children[0].id = `${nodeId}-0`;
  result.children[1].id = `${nodeId}-1`;

  // Ensure children have empty children arrays
  result.children[0].children = [];
  result.children[1].children = [];

  // Mark as grounded if research was used
  if (research) {
    result.children[0].metadata = { grounded: true };
    result.children[1].metadata = { grounded: true };
  }

  return result.children;
}

// ─── Apply expansion to tree (mutates in place for engine) ──

function mutateExpansion(tree: TreeNode, parentId: string, children: TreeNode[]): void {
  const node = findNode(tree, parentId);
  if (node) {
    node.children = children;
  }
}

// ─── Main fork runner (iterative, level by level) ───────────

export async function runFork(forkId: string): Promise<void> {
  const fork = db.getFork(forkId);
  if (!fork) throw new Error('Fork not found');

  const { decision, context, steps, enhanced } = fork.input;

  try {
    // ── Phase 0: Research (enhanced mode only) ──────────────
    let research: ResearchContext | null = null;

    if (enhanced) {
      db.updateForkStatus(forkId, 'researching');
      emit(forkId, { type: 'status_changed', status: 'researching' });

      research = await runResearchPhase(
        forkId, decision, context,
        (event) => emit(forkId, event)
      );

      if (research) {
        db.setResearch(forkId, research);
      }
    }

    // ── Phase 1: Tree expansion ─────────────────────────────
    db.updateForkStatus(forkId, 'generating');
    emit(forkId, { type: 'status_changed', status: 'generating' });

    // Create root node from the decision
    const tree: TreeNode = {
      id: 'root',
      label: extractLabel(decision),
      description: decision,
      probability: 1.0,
      children: [],
    };
    db.setTree(forkId, tree);

    emit(forkId, { type: 'tree_snapshot', tree: { ...tree } });

    // Expand level by level
    for (let step = 0; step < steps; step++) {
      const leaves = getLeafNodes(tree);

      // Expand all leaves in parallel
      const expansions = await Promise.all(
        leaves.map(async (leaf) => {
          try {
            const children = await expandNodeViaAI(decision, context, tree, leaf.id, research);
            return { parentId: leaf.id, children, error: null };
          } catch (err: any) {
            console.error(`Failed to expand node ${leaf.id}:`, err.message);
            return { parentId: leaf.id, children: [] as TreeNode[], error: err.message };
          }
        })
      );

      // Apply each expansion and emit events
      for (const { parentId, children, error } of expansions) {
        if (children.length === 2) {
          mutateExpansion(tree, parentId, children);

          emit(forkId, {
            type: 'node_expanded',
            parent_id: parentId,
            children,
          });
        }
      }

      // Save tree after each level
      db.setTree(forkId, tree);
    }

    // ── Phase 2: Verification (enhanced mode only) ──────────
    if (research) {
      db.updateForkStatus(forkId, 'verifying');
      emit(forkId, { type: 'status_changed', status: 'verifying' });

      const verification = await runVerificationPass(
        tree, research,
        (event) => emit(forkId, event)
      );

      if (verification && verification.adjustments.length > 0) {
        applyVerificationAdjustments(tree, verification);
        db.setTree(forkId, tree);
        // Re-emit tree snapshot so clients see updated probabilities
        emit(forkId, { type: 'tree_snapshot', tree: { ...tree } });
      }
    }

    // ── Phase 3: Leverage analysis ──────────────────────────
    db.updateForkStatus(forkId, 'analyzing');
    emit(forkId, { type: 'status_changed', status: 'analyzing' });

    const analysisPrompt = research
      ? buildGroundedAnalysisPrompt(decision, context, tree, research)
      : buildAnalysisPrompt(decision, context, tree);

    const analysisRaw = await callLLM(analysisPrompt, 4096);
    const analysis = parseLLMJson<TreeAnalysis>(analysisRaw);
    db.setAnalysis(forkId, analysis);

    db.updateForkStatus(forkId, 'complete');
    emit(forkId, { type: 'analysis_complete', analysis });

  } catch (err: any) {
    console.error('Fork failed:', err);
    db.updateForkStatus(forkId, 'error');
    emit(forkId, { type: 'error', error: err.message });
  }
}

// ─── Expand a single leaf (post-completion) ─────────────────

export async function expandLeaf(forkId: string, nodeId: string): Promise<TreeNode[]> {
  const fork = db.getFork(forkId);
  if (!fork || !fork.tree) throw new Error('Fork or tree not found');

  const { decision, context } = fork.input;
  const tree = fork.tree;
  const research = fork.research || null;

  const children = await expandNodeViaAI(decision, context, tree, nodeId, research);

  // Apply and save
  mutateExpansion(tree, nodeId, children);
  db.setTree(forkId, tree);

  // Emit event for any connected clients
  emit(forkId, { type: 'node_expanded', parent_id: nodeId, children });

  return children;
}

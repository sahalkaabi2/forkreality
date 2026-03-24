// FORKREALITY — Verification Pass
// Post-tree fact-checking using LLM-native web search.

import { TreeNode, ResearchContext, VerificationResult } from '@/types';
import { callLLMWithSearch, parseLLMJson } from './ai';
import { buildVerificationPrompt } from '@/prompts';
import { findNode } from './tree';

// ─── Run the verification pass ──────────────────────────────

export async function runVerificationPass(
  tree: TreeNode,
  research: ResearchContext,
  emit: (event: any) => void
): Promise<VerificationResult | null> {
  try {
    emit({ type: 'verification_started' });

    const raw = await callLLMWithSearch(
      buildVerificationPrompt(tree, research),
      4096
    );

    const result = parseLLMJson<VerificationResult>(raw);
    result.adjustments = result.adjustments || [];
    result.flags = result.flags || [];

    emit({
      type: 'verification_complete',
      adjustments_count: result.adjustments.length,
    });

    return result;
  } catch (err: any) {
    console.error('Verification pass failed:', err.message);
    emit({ type: 'verification_complete', adjustments_count: 0 });
    return null;
  }
}

// ─── Apply verification adjustments to the tree ─────────────

export function applyVerificationAdjustments(
  tree: TreeNode,
  verification: VerificationResult
): void {
  for (const adj of verification.adjustments) {
    const node = findNode(tree, adj.node_id);
    if (!node) continue;

    const oldProb = node.probability;
    const newProb = Math.max(0.01, Math.min(0.99, adj.adjusted_probability));

    // Only adjust if the change is meaningful
    if (Math.abs(oldProb - newProb) < 0.005) continue;

    node.probability = newProb;

    // Renormalize: if this node has a sibling, adjust sibling to maintain parent sum
    const parent = findParentOf(tree, adj.node_id);
    if (parent && parent.children.length === 2) {
      const sibling = parent.children.find(c => c.id !== adj.node_id);
      if (sibling) {
        sibling.probability = Math.max(0.01, parent.probability - newProb);
      }
    }

    // Add metadata noting the adjustment
    node.metadata = {
      ...node.metadata,
      grounded: true,
      base_rate_anchor: adj.reason,
      sources: [...(node.metadata?.sources || []), adj.source_url].filter(Boolean),
    };
  }
}

// ─── Find parent of a node in the tree ──────────────────────

function findParentOf(tree: TreeNode, targetId: string): TreeNode | null {
  if (tree.children.some(c => c.id === targetId)) return tree;
  for (const child of tree.children) {
    const found = findParentOf(child, targetId);
    if (found) return found;
  }
  return null;
}

// FORKREALITY — Tree utility functions
// Shared between engine (server) and hooks (client).

import { TreeNode } from '@/types';

// ─── Find a node by ID ─────────────────────────────────────

export function findNode(node: TreeNode, id: string): TreeNode | null {
  if (node.id === id) return node;
  for (const child of node.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

// ─── Get all leaf nodes ─────────────────────────────────────

export function getLeafNodes(node: TreeNode): TreeNode[] {
  if (node.children.length === 0) return [node];
  return node.children.flatMap(c => getLeafNodes(c));
}

// ─── Get path from root to a target node ────────────────────

export function getPathToNode(root: TreeNode, targetId: string): TreeNode[] {
  if (root.id === targetId) return [root];
  for (const child of root.children) {
    const path = getPathToNode(child, targetId);
    if (path.length > 0) return [root, ...path];
  }
  return [];
}

// ─── Apply expansion (immutable — returns new tree) ─────────

export function applyExpansion(tree: TreeNode, parentId: string, children: TreeNode[]): TreeNode {
  if (tree.id === parentId) {
    return { ...tree, children };
  }
  return {
    ...tree,
    children: tree.children.map(c => applyExpansion(c, parentId, children)),
  };
}

// ─── Get tree depth ─────────────────────────────────────────

export function getTreeDepth(node: TreeNode): number {
  if (node.children.length === 0) return 0;
  return 1 + Math.max(...node.children.map(getTreeDepth));
}

// ─── Most probable path (follow highest-probability child at each fork) ──

export function getMostProbablePath(node: TreeNode): TreeNode[] {
  if (node.children.length === 0) return [node];
  const best = node.children[0].probability >= node.children[1].probability
    ? node.children[0]
    : node.children[1];
  return [node, ...getMostProbablePath(best)];
}

// ─── Get set of node IDs on the most probable path ──────────

export function getMostProbablePathIds(root: TreeNode): Set<string> {
  const path = getMostProbablePath(root);
  return new Set(path.map(n => n.id));
}

// ─── Extract a short label from decision text ───────────────

export function extractLabel(text: string): string {
  const firstSentence = text.match(/^[^.!?\n]+[.!?]?/);
  if (firstSentence && firstSentence[0].length <= 60) return firstSentence[0].trim();
  return text.slice(0, 50).trim() + (text.length > 50 ? '...' : '');
}

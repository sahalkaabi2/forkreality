'use client';

import { useMemo, useRef, useCallback } from 'react';
import { TreeNode } from '@/types';
import { getProbabilityColor } from '@/lib/hooks';
import { getTreeDepth, getMostProbablePathIds } from '@/lib/tree';
import { motion } from 'framer-motion';

interface Props {
  tree: TreeNode;
  selectedId: string | null;
  onSelectNode: (id: string | null) => void;
  onExpand?: (nodeId: string) => void;
  expandingNodes?: Set<string>;
  canExpand?: boolean;
}

// ─── Layout computation ─────────────────────────────────────

interface LayoutNode {
  node: TreeNode;
  x: number;
  y: number;
  depth: number;
  parentProbability: number; // parent's absolute probability (for computing conditional %)
}

interface LayoutLine {
  key: string;
  x1: number; y1: number;
  x2: number; y2: number;
  probability: number;       // absolute probability of child
  conditionalProb: number;   // child probability relative to parent (0-1)
  childId: string;
}

const NODE_W = 180;
const NODE_H = 80;
const LEVEL_H = 130;
const LEAF_GAP = 16;

function countLeaves(node: TreeNode): number {
  if (node.children.length === 0) return 1;
  return node.children.reduce((sum, c) => sum + countLeaves(c), 0);
}

function computeLayout(tree: TreeNode): { nodes: LayoutNode[]; lines: LayoutLine[]; width: number; height: number } {
  const depth = getTreeDepth(tree);
  const leafCount = Math.max(countLeaves(tree), 1);
  const totalWidth = Math.max(leafCount * (NODE_W + LEAF_GAP), NODE_W + 100);
  const totalHeight = (depth + 1) * LEVEL_H + NODE_H + 60;

  const nodes: LayoutNode[] = [];
  const lines: LayoutLine[] = [];

  function layout(node: TreeNode, d: number, leftBound: number, rightBound: number, parentProb: number) {
    const x = (leftBound + rightBound) / 2;
    const y = d * LEVEL_H + 40;

    nodes.push({ node, x, y, depth: d, parentProbability: parentProb });

    if (node.children.length === 2) {
      const mid = (leftBound + rightBound) / 2;

      node.children.forEach((child, i) => {
        const cLeft = i === 0 ? leftBound : mid;
        const cRight = i === 0 ? mid : rightBound;
        const cx = (cLeft + cRight) / 2;
        const cy = (d + 1) * LEVEL_H + 40;

        lines.push({
          key: `${node.id}-${child.id}`,
          x1: x, y1: y + NODE_H,
          x2: cx, y2: cy,
          probability: child.probability,
          conditionalProb: node.probability > 0 ? child.probability / node.probability : 0,
          childId: child.id,
        });

        layout(child, d + 1, cLeft, cRight, node.probability);
      });
    }
  }

  layout(tree, 0, 0, totalWidth, 1.0);
  return { nodes, lines, width: totalWidth, height: totalHeight };
}

// ─── Node card ──────────────────────────────────────────────

function NodeCard({
  layoutNode,
  isSelected,
  isOnPath,
  isMostProbableLeaf,
  onClick,
  onExpand,
  isExpanding,
  canExpand,
}: {
  layoutNode: LayoutNode;
  isSelected: boolean;
  isOnPath: boolean;
  isMostProbableLeaf: boolean;
  onClick: () => void;
  onExpand?: () => void;
  isExpanding?: boolean;
  canExpand?: boolean;
}) {
  const { node, x, y, depth, parentProbability } = layoutNode;
  const isRoot = depth === 0;
  // Show conditional probability (relative to parent) for non-root nodes
  // This makes sibling pairs always sum to 100%, which is intuitive
  const conditionalProb = isRoot ? 1.0 : (parentProbability > 0 ? node.probability / parentProbability : 0);
  const pColor = getProbabilityColor(conditionalProb);
  const pct = Math.round(conditionalProb * 100);
  const isLeaf = node.children.length === 0;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: depth * 0.08, duration: 0.3 }}
      className={`absolute ${isSelected ? 'z-20' : 'z-10'}`}
      style={{ left: x - NODE_W / 2, top: y, width: NODE_W }}
    >
      <div
        onClick={onClick}
        className={`rounded-xl p-3 border cursor-pointer transition-all duration-200 ${
          isSelected
            ? 'bg-[--color-surface-elevated] border-[--color-accent]/50 shadow-[0_0_20px_rgba(212,168,67,0.15)]'
            : isOnPath
              ? 'bg-[--color-surface-elevated] border-[--color-accent]/30 shadow-[0_0_12px_rgba(212,168,67,0.08)]'
              : 'bg-[--color-surface] border-[--color-border] hover:border-[--color-border-hover] hover:bg-[--color-surface-hover]'
        } ${isRoot ? 'border-[--color-accent]/30' : ''}`}
      >
        <div className="flex items-center justify-between mb-1.5">
          <span className="font-mono text-[11px] font-medium" style={{ color: pColor }}>{pct}%</span>
          <div className="flex items-center gap-1">
            {isMostProbableLeaf && (
              <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[--color-accent]/15 text-[--color-accent] font-medium">
                most likely
              </span>
            )}
            {isLeaf && !isRoot && !isMostProbableLeaf && (
              <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[--color-surface-elevated] text-[--color-text-tertiary]">
                endpoint
              </span>
            )}
            {isRoot && (
              <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[--color-accent]/10 text-[--color-accent]">
                fork point
              </span>
            )}
          </div>
        </div>

        <h3 className={`font-serif leading-tight text-[--color-text-primary] ${
          isRoot ? 'text-sm font-semibold' : 'text-[13px] font-medium'
        }`}>
          {node.label}
        </h3>

        <div className="mt-2 w-full h-1 bg-[--color-border-subtle] rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${pct}%`, backgroundColor: pColor }}
          />
        </div>
        {!isRoot && (
          <p className="mt-1 font-mono text-[9px] text-[--color-text-muted]">
            {Math.round(node.probability * 100)}% of all futures
          </p>
        )}
      </div>

      {isLeaf && canExpand && onExpand && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onExpand(); }}
          disabled={isExpanding}
          className="mt-2 w-full py-1.5 rounded-lg border border-dashed border-[--color-border] hover:border-[--color-accent]/40 text-[--color-text-tertiary] hover:text-[--color-accent] font-mono text-[10px] transition-all duration-200 disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1.5"
        >
          {isExpanding ? (
            <>
              <span className="w-3 h-3 border border-[--color-accent]/40 border-t-[--color-accent] rounded-full animate-spin" />
              expanding...
            </>
          ) : (
            <>+ expand</>
          )}
        </button>
      )}
    </motion.div>
  );
}

// ─── Main tree canvas (just the tree, no panels) ────────────

export default function ForkTreeView({ tree, selectedId, onSelectNode, onExpand, expandingNodes, canExpand }: Props) {
  const layout = useMemo(() => computeLayout(tree), [tree]);
  const mostProbableIds = useMemo(() => getMostProbablePathIds(tree), [tree]);
  const hasEnoughDepth = getTreeDepth(tree) >= 2;

  // Find most probable leaf
  const mostProbableLeafId = useMemo(() => {
    if (!hasEnoughDepth) return null;
    let node = tree;
    while (node.children.length === 2) {
      node = node.children[0].probability >= node.children[1].probability
        ? node.children[0] : node.children[1];
    }
    return node.id;
  }, [tree, hasEnoughDepth]);

  // Drag-to-scroll state
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    const el = containerRef.current;
    if (!el) return;
    isDragging.current = true;
    dragStart.current = {
      x: e.clientX,
      y: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
    };
    el.style.cursor = 'grabbing';
    el.style.userSelect = 'none';
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging.current) return;
    const el = containerRef.current;
    if (!el) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    el.scrollLeft = dragStart.current.scrollLeft - dx;
    el.scrollTop = dragStart.current.scrollTop - dy;
  }, []);

  const handleMouseUp = useCallback(() => {
    isDragging.current = false;
    const el = containerRef.current;
    if (el) {
      el.style.cursor = 'grab';
      el.style.userSelect = '';
    }
  }, []);

  return (
    <div
      ref={containerRef}
      className="overflow-auto h-full"
      style={{ cursor: 'grab' }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <div
        className="relative"
        style={{
          width: layout.width,
          height: layout.height,
          minWidth: '100%',
        }}
      >
        {/* SVG connector lines */}
        <svg
          className="absolute inset-0 pointer-events-none"
          width={layout.width}
          height={layout.height}
        >
          {layout.lines.map((line, i) => {
            const isOnPath = hasEnoughDepth && mostProbableIds.has(line.childId);
            const pColor = isOnPath ? '#d4a843' : getProbabilityColor(line.conditionalProb);
            const midY = (line.y1 + line.y2) / 2;
            return (
              <motion.path
                key={line.key}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ delay: 0.1 + i * 0.03, duration: 0.3 }}
                d={`M ${line.x1} ${line.y1} C ${line.x1} ${midY}, ${line.x2} ${midY}, ${line.x2} ${line.y2}`}
                fill="none"
                stroke={pColor}
                strokeWidth={isOnPath ? 2.5 : 1.5}
                strokeOpacity={isOnPath ? 0.7 : 0.3}
              />
            );
          })}
        </svg>

        {/* Node cards */}
        {layout.nodes.map((ln) => (
          <NodeCard
            key={ln.node.id}
            layoutNode={ln}
            isSelected={selectedId === ln.node.id}
            isOnPath={hasEnoughDepth && mostProbableIds.has(ln.node.id)}
            isMostProbableLeaf={ln.node.id === mostProbableLeafId && ln.node.children.length === 0}
            onClick={() => onSelectNode(selectedId === ln.node.id ? null : ln.node.id)}
            onExpand={onExpand ? () => onExpand(ln.node.id) : undefined}
            isExpanding={expandingNodes?.has(ln.node.id)}
            canExpand={canExpand}
          />
        ))}
      </div>
    </div>
  );
}

'use client';

import { useState, useMemo } from 'react';
import { TreeNode } from '@/types';
import { getProbabilityColor } from '@/lib/hooks';
import { getTreeDepth, getMostProbablePath, getMostProbablePathIds } from '@/lib/tree';
import { motion, AnimatePresence } from 'framer-motion';

interface Props {
  tree: TreeNode;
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
}

interface LayoutLine {
  key: string;
  x1: number; y1: number;
  x2: number; y2: number;
  probability: number;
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
  const totalHeight = (depth + 1) * LEVEL_H + NODE_H;

  const nodes: LayoutNode[] = [];
  const lines: LayoutLine[] = [];

  function layout(node: TreeNode, d: number, leftBound: number, rightBound: number) {
    const x = (leftBound + rightBound) / 2;
    const y = d * LEVEL_H + 40;

    nodes.push({ node, x, y, depth: d });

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
          childId: child.id,
        });

        layout(child, d + 1, cLeft, cRight);
      });
    }
  }

  layout(tree, 0, 0, totalWidth);

  return { nodes, lines, width: totalWidth, height: totalHeight };
}

// ─── Node card ──────────────────────────────────────────────

function NodeCard({
  layoutNode,
  isSelected,
  isOnMostProbablePath,
  isMostProbableLeaf,
  onClick,
  onExpand,
  isExpanding,
  canExpand,
}: {
  layoutNode: LayoutNode;
  isSelected: boolean;
  isOnMostProbablePath: boolean;
  isMostProbableLeaf: boolean;
  onClick: () => void;
  onExpand?: () => void;
  isExpanding?: boolean;
  canExpand?: boolean;
}) {
  const { node, x, y, depth } = layoutNode;
  const pColor = getProbabilityColor(node.probability);
  const pct = Math.round(node.probability * 100);
  const isRoot = depth === 0;
  const isLeaf = node.children.length === 0;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: depth * 0.08, duration: 0.3 }}
      className={`absolute ${isSelected ? 'z-20' : 'z-10'}`}
      style={{
        left: x - NODE_W / 2,
        top: y,
        width: NODE_W,
      }}
    >
      <div
        onClick={onClick}
        className={`rounded-xl p-3 border cursor-pointer transition-all duration-200 ${
          isSelected
            ? 'bg-[--color-surface-elevated] border-[--color-accent]/50 shadow-[0_0_20px_rgba(212,168,67,0.15)]'
            : isOnMostProbablePath
              ? 'bg-[--color-surface-elevated] border-[--color-accent]/30 shadow-[0_0_12px_rgba(212,168,67,0.08)]'
              : 'bg-[--color-surface] border-[--color-border] hover:border-[--color-border-hover] hover:bg-[--color-surface-hover]'
        } ${isRoot ? 'border-[--color-accent]/30' : ''}`}
      >
        {/* Probability badge + tags */}
        <div className="flex items-center justify-between mb-1.5">
          <span className="font-mono text-[11px] font-medium" style={{ color: pColor }}>
            {pct}%
          </span>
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

        {/* Label */}
        <h3 className={`font-serif leading-tight ${
          isOnMostProbablePath ? 'text-[--color-text-primary]' : 'text-[--color-text-primary]'
        } ${isRoot ? 'text-sm font-semibold' : 'text-[13px] font-medium'}`}>
          {node.label}
        </h3>

        {/* Probability bar */}
        <div className="mt-2 w-full h-1 bg-[--color-border-subtle] rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${pct}%`, backgroundColor: pColor }}
          />
        </div>
      </div>

      {/* Expand button for leaf nodes */}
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

// ─── Most probable path summary ─────────────────────────────

function MostProbablePathSummary({ path }: { path: TreeNode[] }) {
  if (path.length < 3) return null; // need at least root + choice + outcome

  const leaf = path[path.length - 1];
  const pct = Math.round(leaf.probability * 100);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[--color-surface] border border-[--color-accent]/20 rounded-xl p-5 shadow-[0_0_20px_rgba(212,168,67,0.06)]"
    >
      <div className="flex items-center gap-2 mb-3">
        <div className="w-2 h-2 rounded-full bg-[--color-accent]" />
        <span className="font-mono text-[11px] text-[--color-accent] tracking-widest uppercase font-medium">
          Most Probable Reality
        </span>
        <div className="flex-1" />
        <span className="font-mono text-sm text-[--color-accent] font-medium">{pct}%</span>
      </div>
      <div className="flex items-center gap-0 flex-wrap">
        {path.slice(1).map((node, i) => (
          <div key={node.id} className="flex items-center">
            {i > 0 && (
              <span className="font-mono text-[--color-accent]/40 mx-2 text-xs shrink-0">&rarr;</span>
            )}
            <span className="font-serif text-sm text-[--color-text-primary]">
              {node.label}
            </span>
          </div>
        ))}
      </div>
      <p className="font-serif text-xs text-[--color-text-tertiary] mt-3 leading-relaxed">
        This is the path reality is most likely to take based on current probabilities.
        The leverage points below show where you can shift it.
      </p>
    </motion.div>
  );
}

// ─── Main tree view ─────────────────────────────────────────

export default function ForkTreeView({ tree, onExpand, expandingNodes, canExpand }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const layout = useMemo(() => computeLayout(tree), [tree]);

  // Compute most probable path
  const mostProbablePath = useMemo(() => getMostProbablePath(tree), [tree]);
  const mostProbableIds = useMemo(() => getMostProbablePathIds(tree), [tree]);
  const mostProbableLeafId = mostProbablePath.length > 0
    ? mostProbablePath[mostProbablePath.length - 1].id
    : null;

  // Only show path highlight when tree has at least 2 levels
  const hasEnoughDepth = getTreeDepth(tree) >= 2;

  const selectedNode = layout.nodes.find(n => n.node.id === selectedId);

  return (
    <div className="space-y-6">
      {/* Most probable path summary */}
      {hasEnoughDepth && <MostProbablePathSummary path={mostProbablePath} />}

      {/* Tree container - scrollable */}
      <div className="overflow-x-auto overflow-y-visible pb-4">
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
              const pColor = isOnPath ? '#d4a843' : getProbabilityColor(line.probability);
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
              isOnMostProbablePath={hasEnoughDepth && mostProbableIds.has(ln.node.id)}
              isMostProbableLeaf={ln.node.id === mostProbableLeafId && ln.node.children.length === 0}
              onClick={() => setSelectedId(selectedId === ln.node.id ? null : ln.node.id)}
              onExpand={onExpand ? () => onExpand(ln.node.id) : undefined}
              isExpanding={expandingNodes?.has(ln.node.id)}
              canExpand={canExpand}
            />
          ))}
        </div>
      </div>

      {/* Detail panel for selected node */}
      <AnimatePresence>
        {selectedNode && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="bg-[--color-surface] border border-[--color-border] rounded-xl p-6 accent-bar-left pl-8"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-lg text-[--color-text-primary] font-medium">
                  {selectedNode.node.label}
                </h3>
                {hasEnoughDepth && mostProbableIds.has(selectedNode.node.id) && (
                  <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[--color-accent]/10 text-[--color-accent]">
                    on most likely path
                  </span>
                )}
              </div>
              <span
                className="font-mono text-sm font-medium"
                style={{ color: getProbabilityColor(selectedNode.node.probability) }}
              >
                {Math.round(selectedNode.node.probability * 100)}% probability
              </span>
            </div>
            <p className="font-serif text-sm text-[--color-text-secondary] leading-relaxed">
              {selectedNode.node.description}
            </p>
            {selectedNode.node.children.length === 2 && (
              <div className="mt-4 pt-4 border-t border-[--color-border-subtle]">
                <span className="font-mono text-[10px] text-[--color-text-tertiary] tracking-widest uppercase">
                  Forks into
                </span>
                <div className="flex gap-3 mt-2">
                  {selectedNode.node.children.map(child => {
                    const isChildOnPath = hasEnoughDepth && mostProbableIds.has(child.id);
                    return (
                      <button
                        type="button"
                        key={child.id}
                        onClick={() => setSelectedId(child.id)}
                        className={`flex-1 text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                          isChildOnPath
                            ? 'bg-[--color-accent]/5 border-[--color-accent]/20 hover:border-[--color-accent]/40'
                            : 'bg-[--color-surface-elevated] border-[--color-border] hover:border-[--color-border-hover]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="font-mono text-[11px] font-medium"
                            style={{ color: getProbabilityColor(child.probability) }}
                          >
                            {Math.round(child.probability * 100)}%
                          </span>
                          {isChildOnPath && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[--color-accent]" />
                          )}
                        </div>
                        <span className="font-serif text-sm text-[--color-text-primary] block mt-0.5">
                          {child.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

'use client';

import { useState, useMemo } from 'react';
import { TreeNode } from '@/types';
import { getProbabilityColor } from '@/lib/hooks';
import { motion, AnimatePresence } from 'framer-motion';

interface Props {
  tree: TreeNode;
}

// ─── Layout computation ─────────────────────────────────────

interface LayoutNode {
  node: TreeNode;
  x: number;
  y: number;
  depth: number;
  index: number;
}

interface LayoutLine {
  x1: number; y1: number;
  x2: number; y2: number;
  probability: number;
}

const NODE_W = 180;
const NODE_H = 80;
const LEVEL_H = 130;
const LEAF_GAP = 16;

function getTreeDepth(node: TreeNode): number {
  if (node.children.length === 0) return 0;
  return 1 + Math.max(...node.children.map(getTreeDepth));
}

function computeLayout(tree: TreeNode): { nodes: LayoutNode[]; lines: LayoutLine[]; width: number; height: number } {
  const depth = getTreeDepth(tree);
  const leafCount = Math.pow(2, depth);
  const totalWidth = leafCount * (NODE_W + LEAF_GAP);
  const totalHeight = (depth + 1) * LEVEL_H + NODE_H;

  const nodes: LayoutNode[] = [];
  const lines: LayoutLine[] = [];

  function layout(node: TreeNode, d: number, leftBound: number, rightBound: number, idx: number) {
    const x = (leftBound + rightBound) / 2;
    const y = d * LEVEL_H + 40;

    nodes.push({ node, x, y, depth: d, index: idx });

    if (node.children.length === 2) {
      const mid = (leftBound + rightBound) / 2;

      node.children.forEach((child, i) => {
        const cLeft = i === 0 ? leftBound : mid;
        const cRight = i === 0 ? mid : rightBound;
        const cx = (cLeft + cRight) / 2;
        const cy = (d + 1) * LEVEL_H + 40;

        lines.push({
          x1: x, y1: y + NODE_H,
          x2: cx, y2: cy,
          probability: child.probability,
        });

        layout(child, d + 1, cLeft, cRight, idx * 2 + i + 1);
      });
    }
  }

  layout(tree, 0, 0, totalWidth, 0);

  return { nodes, lines, width: totalWidth, height: totalHeight };
}

// ─── Node card component ────────────────────────────────────

function NodeCard({
  layoutNode,
  isSelected,
  onClick,
}: {
  layoutNode: LayoutNode;
  isSelected: boolean;
  onClick: () => void;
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
      transition={{ delay: depth * 0.1, duration: 0.3 }}
      className={`absolute cursor-pointer transition-all duration-200 ${
        isSelected ? 'z-20' : 'z-10'
      }`}
      style={{
        left: x - NODE_W / 2,
        top: y,
        width: NODE_W,
      }}
      onClick={onClick}
    >
      <div
        className={`rounded-xl p-3 border transition-all duration-200 ${
          isSelected
            ? 'bg-[--color-surface-elevated] border-[--color-accent]/50 shadow-[0_0_20px_rgba(212,168,67,0.15)]'
            : 'bg-[--color-surface] border-[--color-border] hover:border-[--color-border-hover] hover:bg-[--color-surface-hover]'
        } ${isRoot ? 'border-[--color-accent]/30' : ''}`}
      >
        {/* Probability badge */}
        <div className="flex items-center justify-between mb-1.5">
          <span
            className="font-mono text-[11px] font-medium"
            style={{ color: pColor }}
          >
            {pct}%
          </span>
          {isLeaf && (
            <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[--color-accent]/10 text-[--color-accent]">
              endpoint
            </span>
          )}
          {isRoot && (
            <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[--color-accent]/10 text-[--color-accent]">
              fork point
            </span>
          )}
        </div>

        {/* Label */}
        <h3 className={`font-serif leading-tight text-[--color-text-primary] ${
          isRoot ? 'text-sm font-semibold' : 'text-[13px] font-medium'
        }`}>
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
    </motion.div>
  );
}

// ─── Main tree view ─────────────────────────────────────────

export default function ForkTreeView({ tree }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const layout = useMemo(() => computeLayout(tree), [tree]);

  const selectedNode = layout.nodes.find(n => n.node.id === selectedId);

  return (
    <div className="space-y-6">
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
              const pColor = getProbabilityColor(line.probability);
              const midY = (line.y1 + line.y2) / 2;
              return (
                <motion.path
                  key={i}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ delay: 0.2 + i * 0.05, duration: 0.4 }}
                  d={`M ${line.x1} ${line.y1} C ${line.x1} ${midY}, ${line.x2} ${midY}, ${line.x2} ${line.y2}`}
                  fill="none"
                  stroke={pColor}
                  strokeWidth={1.5}
                  strokeOpacity={0.4}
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
              onClick={() => setSelectedId(
                selectedId === ln.node.id ? null : ln.node.id
              )}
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
              <h3 className="font-serif text-lg text-[--color-text-primary] font-medium">
                {selectedNode.node.label}
              </h3>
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
                  {selectedNode.node.children.map(child => (
                    <button
                      key={child.id}
                      onClick={() => setSelectedId(child.id)}
                      className="flex-1 text-left p-3 rounded-lg bg-[--color-surface-elevated] border border-[--color-border] hover:border-[--color-border-hover] transition-colors"
                    >
                      <span
                        className="font-mono text-[11px] font-medium"
                        style={{ color: getProbabilityColor(child.probability) }}
                      >
                        {Math.round(child.probability * 100)}%
                      </span>
                      <span className="font-serif text-sm text-[--color-text-primary] block mt-0.5">
                        {child.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

'use client';

import { useMemo, useState, useRef, useCallback, forwardRef, useImperativeHandle } from 'react';
import { TreeNode } from '@/types';
import { getMostProbablePathIds, getTreeDepth } from '@/lib/tree';
import { motion } from 'framer-motion';

export interface TimelineFlowHandle {
  exportPNG: () => void;
}

interface Props {
  tree: TreeNode;
  selectedId: string | null;
  onSelectNode: (id: string | null) => void;
}

// ─── Constants ──────────────────────────────────────────────

const COL_W = 260;           // horizontal distance between columns
const PADDING_X = 80;
const PADDING_Y = 40;
const NODE_H_MIN = 28;       // minimum node height
const NODE_W = 8;            // node bar width
const NODE_GAP = 36;         // vertical gap between sibling nodes in same column
const LINK_OPACITY = 0.55;
const LINK_HOVER_OPACITY = 0.85;

const SPINE_COLOR = '#d4a843';
const DEFAULT_COLOR = '#64748b'; // uniform color for all non-spine nodes

// ─── Layout Types ───────────────────────────────────────────

interface SankeyNode {
  id: string;
  node: TreeNode;
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
  color: string;
  isOnSpine: boolean;
}

interface SankeyLink {
  key: string;
  sourceId: string;
  targetId: string;
  sourceX: number;  // right edge of source
  sourceY0: number; // top of source band
  sourceY1: number; // bottom of source band
  targetX: number;  // left edge of target
  targetY0: number; // top of target
  targetY1: number; // bottom of target
  color: string;
  isOnSpine: boolean;
}

interface SankeyLayout {
  nodes: SankeyNode[];
  links: SankeyLink[];
  width: number;
  height: number;
}

// ─── Layout Algorithm ───────────────────────────────────────

function computeSankeyLayout(root: TreeNode): SankeyLayout {
  const depth = getTreeDepth(root);
  const spineIds = getMostProbablePathIds(root);

  // Step 1: Collect nodes by depth
  const columns: TreeNode[][] = [];
  function collectByDepth(node: TreeNode, d: number) {
    if (!columns[d]) columns[d] = [];
    columns[d].push(node);
    for (const child of node.children) {
      collectByDepth(child, d + 1);
    }
  }
  collectByDepth(root, 0);

  // Step 2: Assign colors — spine gets gold, everything else uniform
  const nodeColorMap = new Map<string, string>();

  function assignColors(node: TreeNode) {
    nodeColorMap.set(node.id, spineIds.has(node.id) ? SPINE_COLOR : DEFAULT_COLOR);
    for (const child of node.children) {
      assignColors(child);
    }
  }
  assignColors(root);

  // Step 3: Compute node heights proportional to probability
  const rootProb = root.probability;

  // Count leaves to determine available height
  function countLeaves(node: TreeNode): number {
    if (node.children.length === 0) return 1;
    return node.children.reduce((sum, c) => sum + countLeaves(c), 0);
  }
  const leafCount = countLeaves(root);
  const totalH = Math.max(leafCount * (NODE_H_MIN + NODE_GAP) + PADDING_Y * 2, 500);
  const availableH = totalH - PADDING_Y * 2;

  function nodeHeight(node: TreeNode): number {
    const fraction = node.probability / rootProb;
    return Math.max(NODE_H_MIN, fraction * availableH * 0.8);
  }

  // Step 4: Bottom-up layout — position leaves first, then parents from children
  const nodeMap = new Map<string, SankeyNode>();

  // Pass 1: Compute heights and x for every node
  const heightMap = new Map<string, number>();
  const depthMap = new Map<string, number>();
  function computeHeightsAndDepths(node: TreeNode, d: number) {
    heightMap.set(node.id, nodeHeight(node));
    depthMap.set(node.id, d);
    for (const child of node.children) {
      computeHeightsAndDepths(child, d + 1);
    }
  }
  computeHeightsAndDepths(root, 0);

  // Pass 2: Bottom-up positioning — leaves get stacked with LEAF_GAP,
  // parents center between their children
  const LEAF_GAP = NODE_GAP;
  let leafY = 0; // running y cursor for leaves (left to right in tree order)

  function positionBottomUp(node: TreeNode): { top: number; bottom: number } {
    const h = heightMap.get(node.id)!;
    const d = depthMap.get(node.id)!;
    const x = PADDING_X + d * COL_W;

    if (node.children.length === 0) {
      // Leaf: place at next available y
      const y = leafY;
      leafY += h + LEAF_GAP;

      const sn: SankeyNode = {
        id: node.id, node, x, y, w: NODE_W, h, depth: d,
        color: nodeColorMap.get(node.id) || '#888',
        isOnSpine: spineIds.has(node.id),
      };
      nodeMap.set(node.id, sn);
      return { top: y, bottom: y + h };
    }

    // Position children first (recursive)
    const childBounds = node.children.map(c => positionBottomUp(c));

    // Parent centers vertically between its children's span
    const childTop = Math.min(...childBounds.map(b => b.top));
    const childBottom = Math.max(...childBounds.map(b => b.bottom));
    const centerY = (childTop + childBottom) / 2;
    const y = centerY - h / 2;

    const sn: SankeyNode = {
      id: node.id, node, x, y, w: NODE_W, h, depth: d,
      color: nodeColorMap.get(node.id) || '#888',
      isOnSpine: spineIds.has(node.id),
    };
    nodeMap.set(node.id, sn);
    return { top: Math.min(y, childTop), bottom: Math.max(y + h, childBottom) };
  }

  positionBottomUp(root);

  // Step 5: Build links
  const links: SankeyLink[] = [];

  function buildLinks(node: TreeNode) {
    if (node.children.length !== 2) return;

    const parentSankey = nodeMap.get(node.id)!;
    const children = node.children;
    const totalChildProb = children[0].probability + children[1].probability;

    // Split parent's right edge band between children proportionally
    let sourceOffset = 0;
    for (const child of children) {
      const childSankey = nodeMap.get(child.id)!;
      const frac = child.probability / totalChildProb;
      const bandH = frac * parentSankey.h;

      links.push({
        key: `${node.id}-${child.id}`,
        sourceId: node.id,
        targetId: child.id,
        sourceX: parentSankey.x + parentSankey.w,
        sourceY0: parentSankey.y + sourceOffset,
        sourceY1: parentSankey.y + sourceOffset + bandH,
        targetX: childSankey.x,
        targetY0: childSankey.y,
        targetY1: childSankey.y + childSankey.h,
        color: childSankey.color,
        isOnSpine: spineIds.has(child.id),
      });

      sourceOffset += bandH;

      buildLinks(child);
    }
  }

  buildLinks(root);

  // Compute total dimensions and center vertically
  const allNodes = Array.from(nodeMap.values());
  const maxX = Math.max(...allNodes.map(n => n.x + n.w));
  const minY = Math.min(...allNodes.map(n => n.y));
  const maxY = Math.max(...allNodes.map(n => n.y + n.h));
  const contentH = maxY - minY;
  const width = maxX + PADDING_X + 200; // extra space for labels
  const height = Math.max(contentH + PADDING_Y * 2, 500);

  // Shift everything so content is vertically centered
  const yOffset = (height - contentH) / 2 - minY;
  for (const n of allNodes) n.y += yOffset;
  for (const l of links) {
    l.sourceY0 += yOffset;
    l.sourceY1 += yOffset;
    l.targetY0 += yOffset;
    l.targetY1 += yOffset;
  }

  return { nodes: allNodes, links, width, height };
}

// ─── SVG link path (smooth bezier band) ─────────────────────

function linkPath(link: SankeyLink): string {
  const sx = link.sourceX;
  const tx = link.targetX;
  const mx = (sx + tx) / 2;

  return [
    `M ${sx},${link.sourceY0}`,
    `C ${mx},${link.sourceY0} ${mx},${link.targetY0} ${tx},${link.targetY0}`,
    `L ${tx},${link.targetY1}`,
    `C ${mx},${link.targetY1} ${mx},${link.sourceY1} ${sx},${link.sourceY1}`,
    'Z',
  ].join(' ');
}

// ─── Truncate label ─────────────────────────────────────────

const MAX_LABEL_LEN = 28;
function truncLabel(label: string): string {
  if (label.length <= MAX_LABEL_LEN) return label;
  return label.slice(0, MAX_LABEL_LEN - 1).trim() + '…';
}

// ─── Glow Filters ───────────────────────────────────────────

function GlowFilters() {
  return (
    <defs>
      <filter id="sankey-glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}

// ─── Main Component ─────────────────────────────────────────

const TimelineFlowView = forwardRef<TimelineFlowHandle, Props>(function TimelineFlowView({ tree, selectedId, onSelectNode }, ref) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const layout = useMemo(() => computeSankeyLayout(tree), [tree]);

  // Drag-to-scroll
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
    el.scrollLeft = dragStart.current.scrollLeft - (e.clientX - dragStart.current.x);
    el.scrollTop = dragStart.current.scrollTop - (e.clientY - dragStart.current.y);
  }, []);

  const handleMouseUp = useCallback(() => {
    isDragging.current = false;
    const el = containerRef.current;
    if (el) {
      el.style.cursor = 'grab';
      el.style.userSelect = '';
    }
  }, []);

  // Export as PNG
  const svgRef = useRef<SVGSVGElement>(null);
  const handleExport = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const clone = svg.cloneNode(true) as SVGSVGElement;
    // Add background
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('width', '100%');
    bg.setAttribute('height', '100%');
    bg.setAttribute('fill', '#0b0b14');
    clone.insertBefore(bg, clone.firstChild);

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(clone);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const img = new Image();
    img.onload = () => {
      const scale = 2; // 2x for retina
      const canvas = document.createElement('canvas');
      canvas.width = layout.width * scale;
      canvas.height = layout.height * scale;
      const ctx = canvas.getContext('2d')!;
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);

      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(pngBlob);
        a.download = 'forkreality-sankey.png';
        a.click();
        URL.revokeObjectURL(a.href);
      }, 'image/png');
    };
    img.src = url;
  }, [layout.width, layout.height]);

  useImperativeHandle(ref, () => ({ exportPNG: handleExport }), [handleExport]);

  // Determine which nodes are connected to hovered node
  const hoveredLinks = useMemo(() => {
    if (!hoveredId) return new Set<string>();
    const ids = new Set<string>();
    ids.add(hoveredId);
    for (const link of layout.links) {
      if (link.sourceId === hoveredId || link.targetId === hoveredId) {
        ids.add(link.sourceId);
        ids.add(link.targetId);
      }
    }
    return ids;
  }, [hoveredId, layout.links]);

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
      <svg
        ref={svgRef}
        width={layout.width}
        height={layout.height}
        className="block"
        style={{ minWidth: '100%' }}
      >
        <GlowFilters />

        {/* Layer 1: Links */}
        <g>
          {layout.links.map(link => {
            const isHighlighted = hoveredId ? hoveredLinks.has(link.targetId) : false;
            const isDimmed = hoveredId !== null && !isHighlighted;

            return (
              <motion.path
                key={link.key}
                d={linkPath(link)}
                fill={link.color}
                fillOpacity={isDimmed ? 0.08 : isHighlighted ? LINK_HOVER_OPACITY : LINK_OPACITY}
                stroke="none"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredId(link.targetId)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onSelectNode(selectedId === link.targetId ? null : link.targetId)}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 + (nodeDepth(link.targetId, layout.nodes)) * 0.12, duration: 0.4 }}
              />
            );
          })}
        </g>

        {/* Layer 2: Node bars */}
        <g>
          {layout.nodes.map(n => {
            const isHovered = hoveredId === n.id;
            const isSelected = selectedId === n.id;
            const isDimmed = hoveredId !== null && !hoveredLinks.has(n.id);

            return (
              <motion.rect
                key={`bar-${n.id}`}
                x={n.x}
                y={n.y}
                width={n.w}
                height={n.h}
                rx={3}
                fill={n.color}
                fillOpacity={isDimmed ? 0.2 : isHovered || isSelected ? 1 : 0.85}
                filter={n.isOnSpine ? 'url(#sankey-glow)' : undefined}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredId(n.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onSelectNode(selectedId === n.id ? null : n.id)}
                initial={{ scaleY: 0, opacity: 0 }}
                animate={{ scaleY: 1, opacity: 1 }}
                transition={{ delay: n.depth * 0.1, duration: 0.3 }}
                style={{ transformOrigin: `${n.x + n.w / 2}px ${n.y + n.h / 2}px` }}
              />
            );
          })}
        </g>

        {/* Layer 3: Percentage labels on links */}
        <g>
          {layout.links.map(link => {
            const isDimmed = hoveredId !== null && !hoveredLinks.has(link.targetId);
            const targetNode = layout.nodes.find(n => n.id === link.targetId);
            const sourceNode = layout.nodes.find(n => n.id === link.sourceId);
            if (!targetNode || !sourceNode) return null;

            // Conditional probability (relative to parent)
            const condPct = sourceNode.node.probability > 0
              ? Math.round((targetNode.node.probability / sourceNode.node.probability) * 100)
              : 0;

            // Position at the middle of the link
            const midX = (link.sourceX + link.targetX) / 2;
            const midY = (link.sourceY0 + link.sourceY1 + link.targetY0 + link.targetY1) / 4;

            return (
              <g key={`link-pct-${link.key}`} opacity={isDimmed ? 0.1 : 0.9}>
                <rect
                  x={midX - 16}
                  y={midY - 8}
                  width={32}
                  height={16}
                  rx={4}
                  fill="#0b0b14"
                  fillOpacity={0.85}
                />
                <text
                  x={midX}
                  y={midY + 4}
                  textAnchor="middle"
                  fill={link.isOnSpine ? SPINE_COLOR : '#94a3b8'}
                  fontSize={9}
                  fontFamily="'IBM Plex Mono', monospace"
                  fontWeight={500}
                >
                  {condPct}%
                </text>
              </g>
            );
          })}
        </g>

        {/* Layer 4: Node labels with background */}
        <g>
          {layout.nodes.map(n => {
            const isHovered = hoveredId === n.id;
            const isSelected = selectedId === n.id;
            const isDimmed = hoveredId !== null && !hoveredLinks.has(n.id);
            const label = truncLabel(n.node.label);
            const pct = Math.round(n.node.probability * 100);

            // Label to the right of the bar
            const labelX = n.x + n.w + 10;
            const labelY = n.y + n.h / 2;
            const fontSize = isHovered || isSelected ? 12 : 10;

            // Approximate background width based on label length
            const bgW = label.length * 6.5 + 36;
            const bgH = 38;

            return (
              <motion.g
                key={`label-${n.id}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: isDimmed ? 0.15 : isHovered || isSelected ? 1 : 0.85 }}
                transition={{ duration: 0.2 }}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredId(n.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onSelectNode(selectedId === n.id ? null : n.id)}
              >
                {/* Dark background pill behind text */}
                <rect
                  x={labelX - 4}
                  y={labelY - bgH / 2 - 2}
                  width={bgW}
                  height={bgH}
                  rx={5}
                  fill="#0b0b14"
                  fillOpacity={0.8}
                />
                <text
                  x={labelX}
                  y={labelY - 2}
                  dominantBaseline="auto"
                  fill={n.isOnSpine ? '#eeedf5' : '#cbd5e1'}
                  fontSize={fontSize}
                  fontFamily="'IBM Plex Mono', monospace"
                  fontWeight={n.isOnSpine ? 600 : 400}
                >
                  {label}
                </text>
                <text
                  x={labelX}
                  y={labelY + 12}
                  dominantBaseline="auto"
                  fill={n.isOnSpine ? SPINE_COLOR : '#94a3b8'}
                  fontSize={9}
                  fontFamily="'IBM Plex Mono', monospace"
                  fontWeight={500}
                >
                  {pct}% of all futures
                </text>
              </motion.g>
            );
          })}
        </g>
      </svg>
    </div>
  );
});

export default TimelineFlowView;

// Helper to get node depth from the nodes array
function nodeDepth(id: string, nodes: SankeyNode[]): number {
  return nodes.find(n => n.id === id)?.depth ?? 0;
}

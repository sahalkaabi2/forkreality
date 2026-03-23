'use client';

import { useState, useMemo } from 'react';
import SetupScreen from '@/components/setup/SetupScreen';
import DemoContextScreen from '@/components/demo/DemoContextScreen';
import ForkTreeView from '@/components/tree/ForkTreeView';
import TreeAnalysis from '@/components/tree/TreeAnalysis';
import { useForkStream, getProbabilityColor } from '@/lib/hooks';
import { findNode, getMostProbablePath, getTreeDepth } from '@/lib/tree';
import { DecisionInput, TreeNode } from '@/types';
import { motion, AnimatePresence } from 'framer-motion';

type Screen = 'setup' | 'demo-context' | 'forking';

export default function Home() {
  const [screen, setScreen] = useState<Screen>('setup');
  const [forkId, setForkId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { status, tree, analysis, error, expandNode, expandingNodes } = useForkStream(
    screen === 'forking' ? forkId : null
  );

  const handleForkCreated = (id: string) => {
    setForkId(id);
    setSelectedId(null);
    setScreen('forking');
  };

  const handleDemoBegin = async (scenario: DecisionInput) => {
    const res = await fetch('/api/fields', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenario }),
    });
    const { id } = await res.json();
    setForkId(id);
    setSelectedId(null);
    setScreen('forking');
  };

  const handleReset = () => {
    setForkId(null);
    setSelectedId(null);
    setScreen('setup');
  };

  const isGenerating = status === 'generating';
  const isAnalyzing = status === 'analyzing';
  const isComplete = status === 'complete';
  const isError = status === 'error';

  // Derived data for sidebar
  const selectedNode = useMemo(() => {
    if (!tree || !selectedId) return null;
    return findNode(tree, selectedId);
  }, [tree, selectedId]);

  const mostProbablePath = useMemo(() => {
    if (!tree || getTreeDepth(tree) < 2) return null;
    return getMostProbablePath(tree);
  }, [tree]);

  return (
    <main className="h-screen flex flex-col overflow-hidden">
      {screen === 'setup' && (
        <div className="flex-1 overflow-y-auto">
          <SetupScreen
            onForkCreated={handleForkCreated}
            onDemoSelected={() => setScreen('demo-context')}
          />
        </div>
      )}
      {screen === 'demo-context' && (
        <div className="flex-1 overflow-y-auto">
          <DemoContextScreen onBegin={handleDemoBegin} onBack={() => setScreen('setup')} />
        </div>
      )}
      {screen === 'forking' && (
        <>
          {/* Top bar */}
          <div className="shrink-0 border-b border-[--color-border] px-6 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-6 h-px bg-[--color-accent]" />
              <span className="font-mono text-xs text-[--color-accent] tracking-[0.3em] uppercase">
                FORKREALITY
              </span>
            </div>
            <div className="flex items-center gap-4">
              {isGenerating && (
                <span className="font-mono text-[11px] text-[--color-accent] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[--color-accent] animate-pulse" />
                  building tree...
                </span>
              )}
              {isAnalyzing && (
                <span className="font-mono text-[11px] text-[--color-accent] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[--color-accent] animate-pulse" />
                  analyzing...
                </span>
              )}
              {isComplete && (
                <span className="font-mono text-[11px] text-[--color-positive] flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[--color-positive]" />
                  complete
                </span>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="font-mono text-[11px] text-[--color-text-tertiary] hover:text-[--color-accent] transition-colors cursor-pointer"
              >
                new fork
              </button>
            </div>
          </div>

          {/* Split pane */}
          <div className="flex-1 flex overflow-hidden">
            {/* LEFT — Tree canvas */}
            <div className="flex-1 overflow-hidden flex flex-col">
              {/* Initial loading state */}
              {!tree && isGenerating && (
                <div className="flex-1 flex items-center justify-center">
                  <div className="text-center space-y-4">
                    <div className="w-10 h-10 border-2 border-[--color-accent]/30 border-t-[--color-accent] rounded-full animate-spin mx-auto" />
                    <p className="font-display text-2xl font-light text-[--color-text-primary]">Forking reality...</p>
                    <p className="font-serif text-sm text-[--color-text-tertiary]">Mapping the first branches</p>
                  </div>
                </div>
              )}

              {/* Error state */}
              {isError && (
                <div className="flex-1 flex items-center justify-center">
                  <div className="text-center space-y-3">
                    <p className="font-display text-2xl font-light text-[--color-danger]">Fork Failed</p>
                    <p className="font-serif text-sm text-[--color-text-secondary]">{error}</p>
                  </div>
                </div>
              )}

              {/* Tree */}
              {tree && (
                <ForkTreeView
                  tree={tree}
                  selectedId={selectedId}
                  onSelectNode={setSelectedId}
                  onExpand={expandNode}
                  expandingNodes={expandingNodes}
                  canExpand={isComplete}
                />
              )}
            </div>

            {/* RIGHT — Sidebar */}
            <div className="w-[380px] shrink-0 border-l border-[--color-border] overflow-y-auto bg-[--color-bg]">
              <div className="p-5 space-y-5">
                {/* Most Probable Path */}
                {mostProbablePath && mostProbablePath.length >= 3 && (
                  <SidebarMostProbable path={mostProbablePath} onSelectNode={setSelectedId} />
                )}

                {/* Selected node details */}
                <AnimatePresence mode="wait">
                  {selectedNode ? (
                    <SidebarNodeDetail
                      key={selectedId}
                      node={selectedNode}
                      mostProbablePath={mostProbablePath}
                      onSelectNode={setSelectedId}
                    />
                  ) : tree ? (
                    <motion.div
                      key="hint"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="text-center py-8"
                    >
                      <p className="font-serif text-sm text-[--color-text-muted]">
                        Click a node in the tree to see its details
                      </p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>

                {/* Analyzing spinner */}
                {isAnalyzing && (
                  <div className="flex items-center gap-3 py-4">
                    <div className="w-4 h-4 border-2 border-[--color-accent]/30 border-t-[--color-accent] rounded-full animate-spin shrink-0" />
                    <span className="font-mono text-xs text-[--color-text-secondary]">
                      Finding leverage points...
                    </span>
                  </div>
                )}

                {/* Analysis */}
                {analysis && <TreeAnalysis analysis={analysis} />}
              </div>
            </div>
          </div>
        </>
      )}
    </main>
  );
}

// ─── Sidebar: Most Probable Path ────────────────────────────

function SidebarMostProbable({
  path,
  onSelectNode,
}: {
  path: TreeNode[];
  onSelectNode: (id: string) => void;
}) {
  const leaf = path[path.length - 1];
  const pct = Math.round(leaf.probability * 100);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[--color-surface] border border-[--color-accent]/20 rounded-xl p-4"
    >
      <div className="flex items-center gap-2 mb-3">
        <div className="w-2 h-2 rounded-full bg-[--color-accent]" />
        <span className="font-mono text-[10px] text-[--color-accent] tracking-widest uppercase font-medium">
          Most Probable Reality
        </span>
        <div className="flex-1" />
        <span className="font-mono text-xs text-[--color-accent] font-medium">{pct}%</span>
      </div>
      <div className="space-y-1">
        {path.slice(1).map((node, i) => (
          <button
            type="button"
            key={node.id}
            onClick={() => onSelectNode(node.id)}
            className="w-full text-left flex items-start gap-2 group cursor-pointer"
          >
            <span className="font-mono text-[10px] text-[--color-accent]/40 mt-0.5 shrink-0">
              {i === path.length - 2 ? '└' : '├'}
            </span>
            <span className="font-serif text-[13px] text-[--color-text-secondary] group-hover:text-[--color-text-primary] transition-colors leading-tight">
              {node.label}
              <span className="font-mono text-[10px] text-[--color-text-muted] ml-1.5">
                {Math.round(node.probability * 100)}%
              </span>
            </span>
          </button>
        ))}
      </div>
      <p className="font-serif text-[11px] text-[--color-text-muted] mt-3 leading-relaxed">
        Where reality is heading without intervention.
      </p>
    </motion.div>
  );
}

// ─── Sidebar: Selected Node Detail ──────────────────────────

function SidebarNodeDetail({
  node,
  mostProbablePath,
  onSelectNode,
}: {
  node: TreeNode;
  mostProbablePath: TreeNode[] | null;
  onSelectNode: (id: string) => void;
}) {
  const isOnPath = mostProbablePath?.some(n => n.id === node.id) ?? false;
  const pColor = getProbabilityColor(node.probability);
  const pct = Math.round(node.probability * 100);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="bg-[--color-surface] border border-[--color-border] rounded-xl p-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {isOnPath && (
              <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[--color-accent]/10 text-[--color-accent] shrink-0">
                on likely path
              </span>
            )}
          </div>
          <h3 className="font-serif text-base text-[--color-text-primary] font-medium leading-tight">
            {node.label}
          </h3>
        </div>
        <span className="font-mono text-sm font-medium shrink-0 ml-3" style={{ color: pColor }}>
          {pct}%
        </span>
      </div>

      {/* Probability bar */}
      <div className="w-full h-1.5 bg-[--color-border-subtle] rounded-full overflow-hidden mb-3">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, backgroundColor: pColor }}
        />
      </div>

      {/* Description */}
      <p className="font-serif text-sm text-[--color-text-secondary] leading-relaxed">
        {node.description}
      </p>

      {/* Children */}
      {node.children.length === 2 && (
        <div className="mt-4 pt-3 border-t border-[--color-border-subtle]">
          <span className="font-mono text-[10px] text-[--color-text-tertiary] tracking-widest uppercase">
            Forks into
          </span>
          <div className="space-y-2 mt-2">
            {node.children.map(child => {
              const childOnPath = mostProbablePath?.some(n => n.id === child.id) ?? false;
              const childPct = Math.round(child.probability * 100);
              return (
                <button
                  type="button"
                  key={child.id}
                  onClick={() => onSelectNode(child.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-all cursor-pointer ${
                    childOnPath
                      ? 'bg-[--color-accent]/5 border-[--color-accent]/20 hover:border-[--color-accent]/40'
                      : 'bg-[--color-surface-elevated] border-[--color-border] hover:border-[--color-border-hover]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="font-serif text-sm text-[--color-text-primary] font-medium">
                      {child.label}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {childOnPath && <span className="w-1.5 h-1.5 rounded-full bg-[--color-accent]" />}
                      <span className="font-mono text-[11px] font-medium" style={{ color: getProbabilityColor(child.probability) }}>
                        {childPct}%
                      </span>
                    </div>
                  </div>
                  <p className="font-serif text-[12px] text-[--color-text-tertiary] leading-relaxed">
                    {child.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </motion.div>
  );
}

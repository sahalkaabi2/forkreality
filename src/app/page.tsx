'use client';

import { useState } from 'react';
import SetupScreen from '@/components/setup/SetupScreen';
import DemoContextScreen from '@/components/demo/DemoContextScreen';
import ForkTreeView from '@/components/tree/ForkTreeView';
import TreeAnalysis from '@/components/tree/TreeAnalysis';
import { useForkStream } from '@/lib/hooks';
import { DecisionInput } from '@/types';
import { motion } from 'framer-motion';

type Screen = 'setup' | 'demo-context' | 'forking';

export default function Home() {
  const [screen, setScreen] = useState<Screen>('setup');
  const [forkId, setForkId] = useState<string | null>(null);

  const { status, tree, analysis, error, expandNode, expandingNodes } = useForkStream(
    screen === 'forking' ? forkId : null
  );

  const handleForkCreated = (id: string) => {
    setForkId(id);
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
    setScreen('forking');
  };

  const handleReset = () => {
    setForkId(null);
    setScreen('setup');
  };

  const isGenerating = status === 'generating';
  const isAnalyzing = status === 'analyzing';
  const isComplete = status === 'complete';
  const isError = status === 'error';

  return (
    <main className="min-h-screen">
      {screen === 'setup' && (
        <SetupScreen
          onForkCreated={handleForkCreated}
          onDemoSelected={() => setScreen('demo-context')}
        />
      )}
      {screen === 'demo-context' && (
        <DemoContextScreen onBegin={handleDemoBegin} onBack={() => setScreen('setup')} />
      )}
      {screen === 'forking' && (
        <div className="min-h-screen px-6 py-16">
          <div className="max-w-7xl mx-auto space-y-10">
            {/* Header */}
            <div className="text-center space-y-4">
              <div className="flex items-center justify-center gap-3">
                <div className="w-8 h-px bg-[--color-accent]" />
                <span className="font-mono text-xs text-[--color-accent] tracking-[0.3em] uppercase">
                  FORKREALITY
                </span>
                <div className="w-8 h-px bg-[--color-accent]" />
              </div>

              {isGenerating && !tree && (
                <>
                  <h1 className="font-display text-4xl font-light tracking-tight text-[--color-text-primary]">
                    Forking reality...
                  </h1>
                  <div className="flex justify-center pt-6">
                    <div className="w-8 h-8 border-2 border-[--color-accent]/30 border-t-[--color-accent] rounded-full animate-spin" />
                  </div>
                </>
              )}

              {isGenerating && tree && (
                <>
                  <h1 className="font-display text-4xl font-light tracking-tight text-[--color-text-primary]">
                    Building the tree...
                  </h1>
                  <p className="font-serif text-base text-[--color-text-secondary]">
                    Each step expands the branches. Watch reality fork in real time.
                  </p>
                </>
              )}

              {isAnalyzing && (
                <h1 className="font-display text-4xl font-light tracking-tight text-[--color-text-primary]">
                  Finding leverage points...
                </h1>
              )}

              {isComplete && (
                <h1 className="font-display text-4xl font-light tracking-tight text-[--color-text-primary]">
                  The Forked Reality
                </h1>
              )}

              {isError && (
                <>
                  <h1 className="font-display text-4xl font-light tracking-tight text-[--color-danger]">
                    Fork Failed
                  </h1>
                  <p className="font-serif text-base text-[--color-text-secondary]">{error}</p>
                </>
              )}
            </div>

            {/* The Tree */}
            {tree && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.4 }}
              >
                <div className="flex items-center gap-3 mb-4">
                  <h2 className="font-display text-2xl text-[--color-text-primary] font-light">
                    Decision Tree
                  </h2>
                  <div className="flex-1 h-px bg-[--color-border-subtle]" />
                  {isGenerating && (
                    <span className="font-mono text-[11px] text-[--color-accent] flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[--color-accent] animate-pulse" />
                      expanding...
                    </span>
                  )}
                  {isComplete && (
                    <span className="font-mono text-[11px] text-[--color-text-tertiary]">
                      click any node to explore / expand endpoints
                    </span>
                  )}
                </div>
                <ForkTreeView
                  tree={tree}
                  onExpand={expandNode}
                  expandingNodes={expandingNodes}
                  canExpand={isComplete}
                />
              </motion.div>
            )}

            {/* Analyzing indicator */}
            {isAnalyzing && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center space-y-3 py-8"
              >
                <div className="w-6 h-6 border-2 border-[--color-accent]/30 border-t-[--color-accent] rounded-full animate-spin mx-auto" />
                <p className="font-mono text-sm text-[--color-text-secondary]">
                  Analyzing the tree for leverage points...
                </p>
              </motion.div>
            )}

            {/* Analysis */}
            {analysis && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="max-w-4xl mx-auto"
              >
                <TreeAnalysis analysis={analysis} />
              </motion.div>
            )}

            {/* Footer */}
            {(isComplete || isError) && (
              <div className="text-center pt-8 pb-16 space-y-6">
                <div className="w-24 h-px bg-gradient-to-r from-transparent via-[--color-border] to-transparent mx-auto" />
                <button
                  type="button"
                  onClick={handleReset}
                  className="font-mono text-xs text-[--color-text-secondary] hover:text-[--color-accent] transition-colors duration-200 cursor-pointer"
                >
                  Fork a new reality
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

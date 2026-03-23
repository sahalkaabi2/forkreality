'use client';

import { useState } from 'react';
import { DecisionInput } from '@/types';
import { DEMO_SCENARIO } from '@/lib/demo';

interface Props {
  onBegin: (scenario: DecisionInput) => void;
  onBack: () => void;
}

export default function DemoContextScreen({ onBegin, onBack }: Props) {
  const [starting, setStarting] = useState(false);

  const handleBegin = () => {
    setStarting(true);
    onBegin(DEMO_SCENARIO.scenario);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-3xl space-y-12 animate-fade-up">
        {/* Back + Title */}
        <div>
          <button
            onClick={onBack}
            className="font-mono text-xs text-[--color-text-secondary] hover:text-[--color-accent] mb-8 flex items-center gap-2 transition-colors duration-200"
          >
            <span>&larr;</span>
            <span>back</span>
          </button>
          <div className="text-center space-y-4">
            <div className="flex items-center justify-center gap-3">
              <div className="w-8 h-px bg-[--color-accent]" />
              <span className="font-mono text-xs text-[--color-accent] tracking-[0.3em] uppercase">
                Demo
              </span>
              <div className="w-8 h-px bg-[--color-accent]" />
            </div>
            <h1 className="font-display text-5xl font-light tracking-tight text-[--color-text-primary]">
              {DEMO_SCENARIO.title}
            </h1>
            <p className="font-serif text-base text-[--color-text-secondary] max-w-md mx-auto">
              {DEMO_SCENARIO.tagline}
            </p>
          </div>
        </div>

        {/* The Decision */}
        <div className="bg-[--color-surface] border border-[--color-border] rounded-xl p-6 accent-bar-left pl-8">
          <label className="font-mono text-[11px] text-[--color-accent] tracking-widest uppercase block mb-4">
            The Fork Point
          </label>
          <p className="font-serif text-base text-[--color-text-primary] leading-relaxed">
            {DEMO_SCENARIO.scenario.decision}
          </p>
        </div>

        {/* Context */}
        <div className="bg-[--color-surface] border border-[--color-border] rounded-xl p-6">
          <label className="font-mono text-[11px] text-[--color-text-secondary] tracking-widest uppercase block mb-4">
            Context
          </label>
          <p className="font-serif text-sm text-[--color-text-secondary] leading-relaxed">
            {DEMO_SCENARIO.scenario.context}
          </p>
        </div>

        {/* What the AI will do */}
        <div className="bg-[--color-surface-elevated] border border-[--color-border] rounded-xl p-6">
          <label className="font-mono text-[11px] text-[--color-text-secondary] tracking-widest uppercase block mb-4">
            How forking works
          </label>
          <div className="space-y-3 font-serif text-sm text-[--color-text-secondary]">
            <p className="text-[--color-text-primary]">The AI will map this decision into a binary tree:</p>
            <div className="space-y-2.5 mt-4">
              {[
                { n: '01', label: 'Map the fork', desc: 'split the decision into two paths' },
                { n: '02', label: 'Expand each branch', desc: 'what happens next? two outcomes at every node' },
                { n: '03', label: 'Assign probabilities', desc: 'weight each branch based on your context' },
                { n: '04', label: 'Find leverage points', desc: 'which nodes shift the most downstream probability' },
                { n: '05', label: 'Upstream actions', desc: 'what to do now to tilt the field before it collapses' },
              ].map(item => (
                <div key={item.n} className="flex items-start gap-3">
                  <span className="font-mono text-[10px] text-[--color-accent] mt-1 w-5 shrink-0">{item.n}</span>
                  <span>
                    <span className="text-[--color-text-primary]">{item.label}</span>
                    <span className="text-[--color-text-tertiary]"> — {item.desc}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Begin */}
        <div className="text-center space-y-6 pt-4">
          <div className="font-mono text-xs text-[--color-text-tertiary]">
            {DEMO_SCENARIO.scenario.steps} steps forward
          </div>

          <button
            onClick={handleBegin}
            disabled={starting}
            className="font-display text-xl tracking-tight px-14 py-4 rounded-lg bg-[--color-accent] text-[--color-bg] hover:brightness-110 disabled:opacity-30 transition-all duration-300 shadow-[0_0_30px_rgba(212,168,67,0.15)] hover:shadow-[0_0_40px_rgba(212,168,67,0.25)]"
          >
            {starting ? 'Forking...' : 'Fork This Reality'}
          </button>
        </div>
      </div>
    </div>
  );
}

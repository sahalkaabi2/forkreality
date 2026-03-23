'use client';

import { useState, useCallback } from 'react';
import { DecisionInput } from '@/types';

interface Props {
  onForkCreated: (id: string) => void;
  onDemoSelected: () => void;
}

export default function SetupScreen({ onForkCreated, onDemoSelected }: Props) {
  const [decision, setDecision] = useState('');
  const [context, setContext] = useState('');
  const [steps, setSteps] = useState(4);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = decision.length >= 80;
  const progress = Math.min(decision.length / 80, 1);

  const handleSubmit = useCallback(async () => {
    setSubmitting(true);
    const scenario: DecisionInput = {
      decision,
      context,
      steps,
    };
    const res = await fetch('/api/fields', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenario }),
    });
    const { id } = await res.json();
    onForkCreated(id);
  }, [decision, context, steps, onForkCreated]);

  const stepClass = (val: number) =>
    val === steps
      ? 'bg-[--color-accent]/10 text-[--color-accent] border-[--color-accent]/30'
      : 'text-[--color-text-secondary] hover:text-[--color-text-primary] border-[--color-border] hover:border-[--color-border-hover]';

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6">
      {/* Demo button */}
      <button
        type="button"
        onClick={onDemoSelected}
        className="fixed top-6 right-6 font-mono text-xs tracking-widest uppercase px-5 py-2.5 rounded border border-[--color-border] text-[--color-text-secondary] hover:text-[--color-accent] hover:border-[--color-accent-dim] transition-all duration-300"
      >
        Try Demo
      </button>

      <div className="w-full max-w-2xl space-y-10">
        {/* Title */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-px bg-[--color-accent]" />
            <span className="font-mono text-xs text-[--color-accent] tracking-[0.3em] uppercase">
              FORKREALITY
            </span>
          </div>
          <h1 className="font-display text-5xl font-light tracking-tight text-[--color-text-primary]">
            What decision are you facing?
          </h1>
          <p className="font-serif text-base text-[--color-text-secondary] leading-relaxed max-w-lg">
            Describe the fork point. The AI will map every branch — what happens
            if you go left, what happens if you go right — with probabilities
            and leverage points.
          </p>
        </div>

        {/* Decision */}
        <div>
          <textarea
            value={decision}
            onChange={e => setDecision(e.target.value)}
            placeholder="Describe the decision you need to make. What's the fork? What are the two paths? The more context you give, the more realistic the probability tree."
            className="w-full h-44 bg-[--color-surface] border border-[--color-border] rounded-lg px-5 py-4 font-serif text-[--color-text-primary] placeholder-[--color-text-muted] resize-none focus:outline-none focus:border-[--color-accent-dim] focus:ring-1 focus:ring-[--color-accent-glow] transition-all duration-300"
          />
          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-3">
              <div className="w-24 h-1 bg-[--color-border-subtle] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${progress * 100}%`,
                    backgroundColor: canSubmit ? 'var(--color-positive)' : 'var(--color-accent)',
                  }}
                />
              </div>
              <span className="font-mono text-xs text-[--color-text-tertiary]">
                {canSubmit ? 'Ready' : `${80 - decision.length} more characters`}
              </span>
            </div>
          </div>
        </div>

        {/* Context (optional) */}
        <div>
          <label className="font-mono text-xs text-[--color-text-secondary] block mb-2.5 tracking-wide">
            Additional context <span className="text-[--color-text-muted]">(optional)</span>
          </label>
          <textarea
            value={context}
            onChange={e => setContext(e.target.value)}
            placeholder="Financial situation, relationships, constraints, timeline pressures, how far ahead you're thinking..."
            className="w-full h-24 bg-[--color-surface] border border-[--color-border] rounded-lg px-5 py-4 font-serif text-sm text-[--color-text-primary] placeholder-[--color-text-muted] resize-none focus:outline-none focus:border-[--color-accent-dim] focus:ring-1 focus:ring-[--color-accent-glow] transition-all duration-300"
          />
        </div>

        {/* Steps forward — using native radio inputs styled as buttons */}
        <fieldset>
          <legend className="font-mono text-xs text-[--color-text-secondary] mb-3 tracking-wide">
            Steps forward
          </legend>
          <div className="flex flex-wrap gap-2">
            <label className={`px-4 py-2.5 rounded-lg font-mono text-sm cursor-pointer border transition-all duration-200 ${stepClass(3)}`}>
              <input
                type="radio"
                name="steps"
                value={3}
                checked={steps === 3}
                onChange={() => setSteps(3)}
                className="sr-only"
              />
              <span>3 steps</span>
              <span className="text-[10px] opacity-60 block mt-0.5">7 nodes, quick scan</span>
            </label>
            <label className={`px-4 py-2.5 rounded-lg font-mono text-sm cursor-pointer border transition-all duration-200 ${stepClass(4)}`}>
              <input
                type="radio"
                name="steps"
                value={4}
                checked={steps === 4}
                onChange={() => setSteps(4)}
                className="sr-only"
              />
              <span>4 steps</span>
              <span className="text-[10px] opacity-60 block mt-0.5">15 nodes, balanced</span>
            </label>
            <label className={`px-4 py-2.5 rounded-lg font-mono text-sm cursor-pointer border transition-all duration-200 ${stepClass(5)}`}>
              <input
                type="radio"
                name="steps"
                value={5}
                checked={steps === 5}
                onChange={() => setSteps(5)}
                className="sr-only"
              />
              <span>5 steps</span>
              <span className="text-[10px] opacity-60 block mt-0.5">31 nodes, deep dive</span>
            </label>
          </div>
        </fieldset>

        {/* Submit */}
        <div className="flex items-center gap-6 pt-2">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit || submitting}
            className="font-display text-xl tracking-tight px-10 py-4 rounded-lg bg-[--color-accent] text-[--color-bg] hover:brightness-110 disabled:opacity-20 disabled:cursor-not-allowed transition-all duration-300 shadow-[0_0_30px_rgba(212,168,67,0.15)] hover:shadow-[0_0_40px_rgba(212,168,67,0.25)]"
          >
            {submitting ? 'Forking...' : 'Fork Reality'}
          </button>
          <p className="font-serif text-sm text-[--color-text-tertiary] italic max-w-xs leading-relaxed">
            Each step forward is a moment where reality forks.
            More steps = more branches to explore.
          </p>
        </div>
      </div>
    </div>
  );
}

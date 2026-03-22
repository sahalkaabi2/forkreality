'use client';

import { useState } from 'react';
import { SimulationScenario, Granularity } from '@/types';

interface Props {
  onSimulationCreated: (id: string) => void;
  onDemoSelected: () => void;
}

const TIME_HORIZONS = ['3 months', '6 months', '1 year', '18 months', '2 years'];
const GRANULARITIES: { value: Granularity; label: string; description: string }[] = [
  { value: 'weekly', label: 'Weekly', description: 'Most detailed, more AI calls' },
  { value: 'biweekly', label: 'Biweekly', description: 'Good balance' },
  { value: 'monthly', label: 'Monthly', description: 'Broader strokes, faster' },
];

export default function SetupScreen({ onSimulationCreated, onDemoSelected }: Props) {
  const [decision, setDecision] = useState('');
  const [context, setContext] = useState('');
  const [timeHorizon, setTimeHorizon] = useState('6 months');
  const [granularity, setGranularity] = useState<Granularity>('biweekly');
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = decision.length >= 80;

  const handleSubmit = async () => {
    setSubmitting(true);
    const scenario: SimulationScenario = {
      decision_description: decision,
      context,
      time_horizon: timeHorizon,
      granularity,
    };
    const res = await fetch('/api/simulations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenario }),
    });
    const { id } = await res.json();
    onSimulationCreated(id);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6">
      {/* Demo button */}
      <button
        onClick={onDemoSelected}
        className="fixed top-6 right-6 font-mono text-xs tracking-widest uppercase px-5 py-2.5 border border-[#1e1e1e] text-[#555] hover:text-[#eee] hover:border-[#555] transition-colors"
      >
        Run Demo
      </button>

      <div className="w-full max-w-2xl space-y-12 animate-in fade-in duration-700">
        {/* Title */}
        <div>
          <span className="font-mono text-xs text-[#555] tracking-[0.3em] uppercase block mb-3">
            FORKREALITY
          </span>
          <h1 className="font-serif text-3xl font-light tracking-tight mb-2">
            What decision are you facing?
          </h1>
          <p className="font-serif text-sm text-[#555]">
            Describe your situation. The AI will identify the people involved,
            generate the possible realities, and find the fork points.
          </p>
        </div>

        {/* Decision */}
        <div>
          <textarea
            value={decision}
            onChange={e => setDecision(e.target.value)}
            placeholder="Describe the decision you need to make. What's the situation? Who's involved? What's at stake? The more context you give, the more real the simulation."
            className="w-full h-44 bg-[#101010] border border-[#1e1e1e] rounded px-4 py-3 font-serif text-[#eee] placeholder-[#333] resize-none focus:outline-none focus:border-[#333] transition-colors"
          />
          <div className="flex justify-between mt-1">
            <span className="font-mono text-xs text-[#333]">
              {decision.length < 80 ? `${80 - decision.length} more characters` : 'Good'}
            </span>
          </div>
        </div>

        {/* Context (optional) */}
        <div>
          <label className="font-mono text-xs text-[#555] block mb-2">
            Additional context <span className="text-[#333]">(optional)</span>
          </label>
          <textarea
            value={context}
            onChange={e => setContext(e.target.value)}
            placeholder="Industry, timing, constraints, relationships, anything that shapes the decision..."
            className="w-full h-24 bg-[#101010] border border-[#1e1e1e] rounded px-4 py-3 font-serif text-sm text-[#eee] placeholder-[#333] resize-none focus:outline-none focus:border-[#333] transition-colors"
          />
        </div>

        {/* Time horizon + Granularity */}
        <div className="grid grid-cols-2 gap-8">
          <div>
            <label className="font-mono text-xs text-[#555] block mb-3">
              How far forward?
            </label>
            <div className="space-y-2">
              {TIME_HORIZONS.map(th => (
                <button
                  key={th}
                  onClick={() => setTimeHorizon(th)}
                  className={`block w-full text-left px-3 py-2 rounded font-mono text-sm transition-colors ${
                    timeHorizon === th
                      ? 'bg-[#161616] text-[#eee] border border-[#333]'
                      : 'text-[#555] hover:text-[#888] border border-transparent'
                  }`}
                >
                  {th}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="font-mono text-xs text-[#555] block mb-3">
              Check-in frequency
            </label>
            <div className="space-y-2">
              {GRANULARITIES.map(g => (
                <button
                  key={g.value}
                  onClick={() => setGranularity(g.value)}
                  className={`block w-full text-left px-3 py-2 rounded transition-colors ${
                    granularity === g.value
                      ? 'bg-[#161616] border border-[#333]'
                      : 'border border-transparent hover:bg-[#0d0d0d]'
                  }`}
                >
                  <span className={`font-mono text-sm ${granularity === g.value ? 'text-[#eee]' : 'text-[#555]'}`}>
                    {g.label}
                  </span>
                  <span className="font-mono text-xs text-[#333] ml-2">
                    {g.description}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="flex items-center gap-6">
          <button
            onClick={handleSubmit}
            disabled={!canSubmit || submitting}
            className="font-serif text-lg tracking-tight px-10 py-4 bg-[#eee] text-[#080808] hover:bg-white disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? 'Analyzing...' : 'Fork Reality'}
          </button>
          <p className="font-serif text-xs text-[#333] italic max-w-xs">
            The AI will analyze your decision, identify the people involved,
            and generate the branching realities.
          </p>
        </div>
      </div>
    </div>
  );
}

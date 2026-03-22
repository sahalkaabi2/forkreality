'use client';

import { useState } from 'react';
import { SimulationScenario } from '@/types';
import { DemoScenario, DEMO_SCENARIOS } from '@/lib/demo';

interface Props {
  onBegin: (scenario: SimulationScenario) => void;
}

export default function DemoContextScreen({ onBegin }: Props) {
  const [selected, setSelected] = useState<DemoScenario | null>(null);
  const [starting, setStarting] = useState(false);

  const handleBegin = () => {
    if (!selected) return;
    setStarting(true);
    onBegin(selected.scenario);
  };

  // Demo picker
  if (!selected) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 py-16">
        <div className="w-full max-w-3xl space-y-12 animate-in fade-in duration-700">
          <div className="text-center space-y-3">
            <span className="font-mono text-xs text-[#555] tracking-[0.3em] uppercase">
              FORKREALITY
            </span>
            <h1 className="font-serif text-3xl font-light tracking-tight text-white">
              Choose a reality to fork
            </h1>
            <p className="font-serif text-sm text-[#555] max-w-md mx-auto">
              Each demo is a real decision with real stakes. The AI will analyze it,
              identify the people, and generate the branching futures.
            </p>
          </div>

          <div className="space-y-4">
            {DEMO_SCENARIOS.map((demo) => (
              <button
                key={demo.id}
                onClick={() => setSelected(demo)}
                className="w-full text-left bg-[#101010] border border-[#1e1e1e] rounded-lg p-6 hover:border-[#333] hover:bg-[#141414] transition-all group"
              >
                <div className="flex items-start gap-5">
                  <div className="w-10 h-10 rounded bg-[#1a1a1a] border border-[#1e1e1e] flex items-center justify-center font-mono text-lg text-[#555] group-hover:text-[#eee] group-hover:border-[#333] transition-colors shrink-0">
                    {demo.emoji}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="font-serif text-lg font-light text-[#eee] group-hover:text-white transition-colors">
                      {demo.title}
                    </h2>
                    <p className="font-serif text-sm text-[#555] mt-1 group-hover:text-[#777] transition-colors">
                      {demo.tagline}
                    </p>
                    <div className="font-mono text-xs text-[#333] mt-3 group-hover:text-[#555] transition-colors">
                      {demo.scenario.time_horizon} · {demo.scenario.granularity}
                    </div>
                  </div>
                  <span className="font-mono text-xs text-[#333] group-hover:text-[#555] mt-1 transition-colors">
                    →
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Selected demo detail
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-3xl space-y-14 animate-in fade-in duration-500">
        {/* Back + Title */}
        <div>
          <button
            onClick={() => setSelected(null)}
            className="font-mono text-xs text-[#555] hover:text-[#eee] mb-6 block transition-colors"
          >
            &larr; back to demos
          </button>
          <div className="text-center space-y-3">
            <span className="font-mono text-xs text-[#555] tracking-[0.3em] uppercase">
              Demo Scenario
            </span>
            <h1 className="font-serif text-4xl font-light tracking-tight text-white">
              {selected.title}
            </h1>
            <div className="w-16 h-px bg-[#1e1e1e] mx-auto mt-4" />
          </div>
        </div>

        {/* The Decision */}
        <div>
          <label className="font-mono text-xs text-[#555] tracking-widest uppercase block mb-4">
            The Reality
          </label>
          <p className="font-serif text-base text-[#bbb] leading-relaxed">
            {selected.scenario.decision_description}
          </p>
        </div>

        {/* Context */}
        {selected.scenario.context && (
          <div>
            <label className="font-mono text-xs text-[#555] tracking-widest uppercase block mb-4">
              Context
            </label>
            <p className="font-serif text-sm text-[#777] leading-relaxed">
              {selected.scenario.context}
            </p>
          </div>
        )}

        {/* What the AI will do */}
        <div className="bg-[#101010] border border-[#1e1e1e] rounded-lg p-6">
          <label className="font-mono text-xs text-[#555] tracking-widest uppercase block mb-4">
            What happens next
          </label>
          <div className="space-y-3 font-serif text-sm text-[#888]">
            <p>The AI will analyze this decision and autonomously determine:</p>
            <ul className="space-y-2 ml-4">
              <li className="flex items-start gap-2">
                <span className="text-[#555] mt-0.5">1.</span>
                <span>The people involved — their psychology, motivations, fears, and hidden agendas</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#555] mt-0.5">2.</span>
                <span>The possible realities — the primary paths this decision could fork into</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#555] mt-0.5">3.</span>
                <span>Sub-realities — moments where a path itself might split</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#555] mt-0.5">4.</span>
                <span>Surprise events — random disruptions to test which reality is robust</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Parameters + Begin */}
        <div className="text-center space-y-8 pt-2">
          <div className="font-mono text-xs text-[#555]">
            {selected.scenario.time_horizon} forward
            <span className="text-[#333] mx-2">/</span>
            {selected.scenario.granularity} check-ins
          </div>

          <button
            onClick={handleBegin}
            disabled={starting}
            className="font-serif text-lg tracking-tight px-12 py-4 bg-[#eee] text-[#080808] hover:bg-white disabled:opacity-30 transition-colors"
          >
            {starting ? 'Analyzing reality...' : 'Fork This Reality'}
          </button>

          <p className="font-serif text-xs text-[#333] italic max-w-md mx-auto">
            The AI will first analyze the scenario (~60 seconds), then simulate each
            branching reality forward. First results appear shortly after.
          </p>
        </div>
      </div>
    </div>
  );
}

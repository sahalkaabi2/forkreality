'use client';

import { useEffect, useState, useMemo } from 'react';
import { useSimulationStream, useSimulation, getBranchColor, getEmotionColor } from '@/lib/hooks';
import { Branch, TimelineStep, InitialAnalysis, SimEvent } from '@/types';
import ForkAnimation from './ForkAnimation';

interface Props {
  simulationId: string;
  onReady: () => void;
}

const COMM_STYLE_COLORS: Record<string, string> = {
  'direct': '#10b981',
  'indirect': '#f59e0b',
  'passive-aggressive': '#ef4444',
  'avoidant': '#555555',
};

const TRAIT_ABBR: [string, string][] = [
  ['OPN', 'openness'], ['CON', 'conscientiousness'], ['AGR', 'agreeableness'],
  ['NEU', 'neuroticism'], ['ASR', 'assertiveness'],
];

export default function SimulationRunning({ simulationId, onReady }: Props) {
  const { liveSteps, isComplete: streamComplete, analysis: streamAnalysis, discoveredBranches, error: streamError } = useSimulationStream(simulationId);
  const { simulation, refetch } = useSimulation(simulationId);
  const [hasMinSteps, setHasMinSteps] = useState(false);
  const [showFullCast, setShowFullCast] = useState(true);
  const [activeForkReveal, setActiveForkReveal] = useState<Branch | null>(null);
  const [primaryBranchIndex, setPrimaryBranchIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(refetch, 3000);
    return () => clearInterval(interval);
  }, [refetch]);

  const simStatus = simulation?.status;
  const branches = simulation?.branches || [];
  const hasLoaded = simulation !== null;
  const isComplete = streamComplete || simStatus === 'complete';
  const error = streamError || (simStatus === 'error' ? 'Simulation failed' : null);
  const analysis = streamAnalysis || simulation?.analysis || null;
  const showAnalyzing = (!hasLoaded || simStatus === 'pending' || simStatus === 'analyzing') && branches.length === 0;

  useEffect(() => {
    const sseSteps = Object.values(liveSteps).reduce((sum, steps) => sum + steps.length, 0);
    const polledSteps = branches.reduce((sum, b) => sum + b.current_step, 0);
    if (sseSteps >= 4 || polledSteps >= 4) setHasMinSteps(true);
  }, [liveSteps, branches]);

  useEffect(() => {
    if (branches.length > 0 && showFullCast) {
      const timer = setTimeout(() => setShowFullCast(false), 4000);
      return () => clearTimeout(timer);
    }
  }, [branches.length, showFullCast]);

  useEffect(() => {
    if (discoveredBranches.length > 0) {
      const latest = discoveredBranches[discoveredBranches.length - 1];
      setActiveForkReveal(latest);
      const timer = setTimeout(() => setActiveForkReveal(null), 5500);
      return () => clearTimeout(timer);
    }
  }, [discoveredBranches.length]);

  const primaryBranch = branches[primaryBranchIndex] || branches[0];
  const primarySteps = primaryBranch ? (liveSteps[primaryBranch.id] || []) : [];
  const primaryColor = primaryBranch ? getBranchColor(primaryBranchIndex) : '#3b82f6';

  return (
    <div className="min-h-screen flex flex-col">
      {/* Fork reveal overlay */}
      {activeForkReveal && (
        <ForkRevealOverlay fork={activeForkReveal} branches={branches} />
      )}

      {/* Header */}
      <div className="px-8 py-6 border-b border-[#1e1e1e]">
        <div className="flex items-start justify-between">
          <div>
            <span className="font-mono text-[10px] text-[#555] tracking-[0.3em] uppercase">
              {showAnalyzing ? 'Analyzing Reality' : 'Forking Reality'}
            </span>
            <div className="h-[1px] w-12 bg-[#222] mt-2 mb-3" />
            <h1 className="font-serif text-2xl font-light text-[#eee] max-w-2xl leading-relaxed">
              {simulation?.scenario?.decision_description?.slice(0, 120)}...
            </h1>
          </div>
          {(hasMinSteps || isComplete) && (
            <button
              onClick={onReady}
              className="font-mono text-xs tracking-widest uppercase px-5 py-2.5 border border-[#1e1e1e] text-[#eee] hover:bg-[#161616] transition-colors shrink-0 ml-8"
            >
              {isComplete ? 'View Timeline' : 'Explore So Far'}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="px-8 py-3 bg-[#1a0000] border-b border-[#ef4444]/20">
          <p className="font-mono text-xs text-[#ef4444]">Error: {error}</p>
        </div>
      )}

      {/* Fork animation canvas */}
      <div className="px-8 py-4 border-b border-[#1e1e1e]">
        <ForkAnimation
          branches={branches}
          totalSteps={branches[0]?.total_steps || 12}
          isInitializing={showAnalyzing}
        />
      </div>

      {/* Analyzing phase */}
      {showAnalyzing && (
        <div className="flex-1 flex items-center justify-center">
          <AnalyzingIndicator />
        </div>
      )}

      {/* Simulation running — Primary + Orbit */}
      {!showAnalyzing && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Analysis reveal */}
          {analysis && showFullCast && (
            <AnalysisReveal analysis={analysis} onCollapse={() => setShowFullCast(false)} />
          )}
          {analysis && !showFullCast && (
            <div className="px-8 py-2 border-b border-[#111] flex items-center gap-3">
              <button
                onClick={() => setShowFullCast(true)}
                className="font-mono text-[10px] text-[#333] hover:text-[#888] tracking-widest uppercase transition-colors"
              >
                cast
              </button>
              <div className="flex gap-3">
                {analysis.agents.map((a, i) => (
                  <span key={i} className="font-mono text-[10px] text-[#444]">{a.name}</span>
                ))}
              </div>
            </div>
          )}

          {/* Primary + Orbit layout */}
          {branches.length > 0 && (
            <div className="flex-1 flex overflow-hidden">
              {/* Primary branch — large narrative */}
              <div className="flex-[3] border-r border-[#1e1e1e] overflow-y-auto relative">
                {/* Progress line */}
                <div
                  className="absolute left-0 top-0 w-[2px]"
                  style={{
                    height: `${Math.min(100, (primaryBranch?.current_step || 0) / (primaryBranch?.total_steps || 1) * 100)}%`,
                    background: `linear-gradient(to bottom, transparent, ${primaryColor})`,
                  }}
                />

                {/* Primary header */}
                <div className="px-8 py-4 border-b border-[#111] sticky top-0 bg-[#080808] z-10">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: primaryColor }} />
                    <span className="font-serif text-base font-semibold" style={{ color: primaryColor }}>
                      {primaryBranch?.name}
                    </span>
                  </div>
                  <p className="font-serif text-xs text-[#444] italic mt-1 max-w-xl">
                    {primaryBranch?.triggering_action}
                  </p>
                </div>

                {/* Narrative steps */}
                <div className="px-8 py-6 space-y-0">
                  {primarySteps.map((step, idx) => {
                    const age = primarySteps.length - 1 - idx;
                    const opacity = age === 0 ? 1 : age === 1 ? 0.7 : age === 2 ? 0.5 : 0.35;
                    return (
                      <NarrativeStep
                        key={step.id}
                        step={step}
                        branchColor={primaryColor}
                        opacity={opacity}
                      />
                    );
                  })}
                  {primaryBranch?.status === 'running' && (
                    <div className="flex items-center gap-3 py-8">
                      <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: primaryColor }} />
                      <span className="font-mono text-xs text-[#333]">Computing next step...</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Orbit — compact branch previews */}
              <div className="flex-[2] overflow-y-auto bg-[#0a0a0a]">
                <div className="px-4 py-3 border-b border-[#111]">
                  <span className="font-mono text-[10px] text-[#333] tracking-[0.25em] uppercase">
                    All Realities ({branches.length})
                  </span>
                </div>
                <div className="p-4 space-y-3">
                  {branches.map((branch, i) => {
                    const steps = liveSteps[branch.id] || [];
                    const latestStep = steps[steps.length - 1];
                    const color = getBranchColor(i);
                    const isPrimary = i === primaryBranchIndex;
                    const computedSteps = branch.current_step - branch.fork_step;

                    return (
                      <button
                        key={branch.id}
                        onClick={() => setPrimaryBranchIndex(i)}
                        className={`w-full text-left px-4 py-3 border-l-2 rounded-r transition-all duration-300 ${
                          isPrimary
                            ? 'bg-[#111] border-opacity-100'
                            : 'bg-[#0c0c0c] hover:bg-[#0f0f0f] border-opacity-60'
                        }`}
                        style={{ borderColor: color }}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-serif text-sm font-semibold" style={{ color }}>
                            {branch.name}
                          </span>
                          {isPrimary && (
                            <span className="font-mono text-[9px] text-[#333] tracking-widest uppercase">viewing</span>
                          )}
                        </div>
                        {branch.fork_step > 0 && (
                          <div className="font-mono text-[10px] text-[#222] mb-1">
                            forks at step {branch.fork_step}
                          </div>
                        )}
                        {latestStep ? (
                          <p className="font-serif text-xs text-[#555] line-clamp-2 leading-relaxed">
                            {latestStep.step_summary}
                          </p>
                        ) : computedSteps > 0 ? (
                          <p className="font-mono text-[10px] text-[#333]">{computedSteps} steps computed</p>
                        ) : branch.status === 'waiting' ? (
                          <p className="font-mono text-[10px] text-[#222] italic">waiting for parent...</p>
                        ) : (
                          <p className="font-mono text-[10px] text-[#222]">starting...</p>
                        )}
                        {/* Agent dots */}
                        {latestStep && (
                          <div className="flex gap-1.5 mt-2">
                            {Object.entries(latestStep.agent_snapshots).map(([name, state]) => (
                              <div
                                key={name}
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: getEmotionColor(state.emotional_trajectory) }}
                                title={name}
                              />
                            ))}
                          </div>
                        )}
                        <div className="font-mono text-[10px] text-[#222] mt-2">
                          {Math.max(steps.length, computedSteps)} / {branch.total_steps - branch.fork_step}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Narrative Step (large, cinematic) ──────────────────────────

function NarrativeStep({ step, branchColor, opacity }: {
  step: TimelineStep;
  branchColor: string;
  opacity: number;
}) {
  const allEvents = useMemo(() => {
    return [
      ...step.structural_events,
      ...step.emergent_events,
      ...(step.noise_event ? [step.noise_event] : []),
    ].slice(0, 5);
  }, [step]);

  const dramaticQuote = useMemo(() => {
    const entries = Object.entries(step.agent_snapshots);
    const dramatic = entries.find(([, s]) => s.emotional_trajectory === 'deteriorating')
      || entries.find(([, s]) => s.trust_level <= 3);
    if (!dramatic) return null;
    const [name, state] = dramatic;
    if (!state.internal_reasoning || state.internal_reasoning.length < 10) return null;
    return {
      name,
      trust: state.trust_level,
      text: state.internal_reasoning.length > 180
        ? state.internal_reasoning.slice(0, 180) + '...'
        : state.internal_reasoning,
    };
  }, [step]);

  return (
    <div
      className="py-8 border-b border-[#0d0d0d] last:border-b-0 animate-in fade-in slide-in-from-bottom-4 duration-700"
      style={{ opacity }}
    >
      {/* Week label */}
      <div className="font-mono text-[10px] text-[#333] tracking-[0.25em] uppercase mb-4">
        {step.week_label}
      </div>

      {/* Step summary — THE HEADLINE */}
      <p className="font-serif text-xl font-light text-[#ddd] leading-[1.7]">
        {step.step_summary}
      </p>

      {/* Events — left-bordered blocks */}
      {allEvents.length > 0 && (
        <div className="mt-5 space-y-3">
          {allEvents.map(event => {
            const borderColor = event.type === 'noise' ? '#f59e0b' :
              event.type === 'emergent' ? '#3b82f6' : '#333';
            const isMajor = event.severity === 'major';
            return (
              <div
                key={event.id}
                className={`border-l-2 pl-4 py-1 ${isMajor ? 'bg-[#0f0000]/50 rounded-r' : ''}`}
                style={{ borderColor }}
              >
                {event.type === 'noise' && (
                  <span className="font-mono text-[9px] text-[#f59e0b] tracking-[0.3em] uppercase block mb-1">
                    Disruption
                  </span>
                )}
                <p className="font-serif text-sm text-[#888] leading-relaxed">
                  {event.description}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Dramatic quote */}
      {dramaticQuote && (
        <div className="mt-5 border-l-2 pl-4 py-2" style={{ borderColor: branchColor }}>
          <p className="font-serif text-base italic text-[#999] leading-relaxed">
            &ldquo;{dramaticQuote.text}&rdquo;
          </p>
          <div className="font-mono text-xs text-[#444] mt-2 text-right">
            — {dramaticQuote.name} (trust: {dramaticQuote.trust}/10)
          </div>
        </div>
      )}

      {/* Agent presence capsules */}
      <div className="flex flex-wrap gap-2 mt-5 pt-4 border-t border-[#0d0d0d]">
        {Object.entries(step.agent_snapshots).map(([name, state]) => {
          const isDeteriorating = state.emotional_trajectory === 'deteriorating';
          return (
            <div
              key={name}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0e0e0e] border ${
                isDeteriorating ? 'border-[#ef4444]/20' : 'border-[#1a1a1a]'
              }`}
              style={isDeteriorating ? { boxShadow: '0 0 8px -2px rgba(239,68,68,0.12)' } : {}}
            >
              <div
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: getEmotionColor(state.emotional_trajectory) }}
              />
              <span className="font-mono text-[10px] text-[#666]">{name}</span>
              <span className="font-mono text-[10px] text-[#333]">{state.trust_level}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Fork Reveal Overlay ────────────────────────────────────────

function ForkRevealOverlay({ fork, branches }: { fork: Branch; branches: Branch[] }) {
  const [phase, setPhase] = useState<'flash' | 'show' | 'fade'>('flash');
  const branchIndex = branches.findIndex(b => b.id === fork.id);
  const parentName = branches.find(b => b.id === fork.parent_branch_id)?.name || 'the trunk';
  const color = branchIndex >= 0 ? getBranchColor(branchIndex) : '#f59e0b';

  const r = parseInt(color.slice(1, 3), 16);
  const g = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('show'), 400);
    const t2 = setTimeout(() => setPhase('fade'), 5000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  return (
    <>
      {/* Flash */}
      {phase === 'flash' && (
        <div
          className="fixed inset-0 z-50 pointer-events-none"
          style={{
            backgroundColor: `rgba(${r}, ${g}, ${b}, 0.04)`,
            animation: 'fork-flash 0.4s ease-out forwards',
          }}
        />
      )}

      {/* Card */}
      {(phase === 'show' || phase === 'fade') && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center pointer-events-none transition-opacity duration-700 ${
            phase === 'fade' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div
            className="w-[480px] max-w-[90vw] bg-[#0a0a0a] border rounded-lg p-8 animate-in fade-in zoom-in-95 duration-500"
            style={{
              borderColor: `rgba(${r}, ${g}, ${b}, 0.25)`,
              boxShadow: `0 0 80px -15px rgba(${r}, ${g}, ${b}, 0.15)`,
            }}
          >
            <div
              className="font-mono text-[10px] tracking-[0.4em] uppercase"
              style={{ color }}
            >
              Reality Fork
            </div>
            <h2 className="font-serif text-3xl font-semibold text-[#eee] mt-3">
              {fork.name}
            </h2>
            <p className="font-serif text-base text-[#888] leading-relaxed mt-3">
              {fork.triggering_action}
            </p>
            <div
              className="h-[1px] mt-5 mb-3"
              style={{
                background: `linear-gradient(to right, rgba(${r},${g},${b},0.3), transparent)`,
              }}
            />
            <span className="font-mono text-xs text-[#333]">
              diverges from {parentName} at step {fork.fork_step}
            </span>
          </div>
        </div>
      )}
    </>
  );
}

// ─── Analysis Reveal ────────────────────────────────────────────

function AnalysisReveal({ analysis, onCollapse }: { analysis: InitialAnalysis; onCollapse: () => void }) {
  return (
    <div className="border-b border-[#1e1e1e] animate-in fade-in duration-700">
      <div className="px-8 py-5 border-b border-[#111]">
        <div className="flex items-center justify-between mb-3">
          <span className="font-mono text-[10px] text-[#555] tracking-[0.25em] uppercase">Initial Action</span>
          <button onClick={onCollapse} className="font-mono text-[10px] text-[#333] hover:text-[#888]">collapse</button>
        </div>
        <p className="font-serif text-lg text-[#ccc] leading-relaxed border-l-2 border-[#333] pl-4 italic max-w-3xl">
          {analysis.initial_action}
        </p>
      </div>

      <div className="px-8 py-5">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-[10px] text-[#555] tracking-[0.25em] uppercase">
            The People In This Reality
          </span>
          <span className="font-mono text-[10px] text-[#222]">
            {analysis.noise_pool.length} disruptions loaded
          </span>
        </div>

        <div className="flex gap-4 overflow-x-auto pb-3">
          {analysis.agents.map((agent, i) => (
            <div
              key={i}
              className="min-w-[240px] max-w-[280px] bg-[#0c0c0c] border border-[#151515] rounded-lg p-4 shrink-0 animate-in fade-in duration-500"
              style={{ animationDelay: `${i * 150}ms`, animationFillMode: 'backwards' }}
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="font-serif text-sm font-semibold text-[#eee]">{agent.name}</div>
                  <div className="font-mono text-[10px] text-[#555]">{agent.role}</div>
                </div>
                <span
                  className="font-mono text-[10px] px-1.5 py-0.5 border rounded"
                  style={{
                    color: COMM_STYLE_COLORS[agent.communication_style] || '#555',
                    borderColor: COMM_STYLE_COLORS[agent.communication_style] || '#1e1e1e',
                  }}
                >
                  {agent.communication_style}
                </span>
              </div>

              <div className="space-y-1 mb-3">
                {TRAIT_ABBR.map(([abbr, key]) => {
                  const value = (agent.personality as any)[key] as number;
                  return (
                    <div key={key} className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-[#333] w-7">{abbr}</span>
                      <div className="flex-1 h-[3px] bg-[#111] rounded">
                        <div
                          className="h-full rounded"
                          style={{
                            width: `${(value / 10) * 100}%`,
                            backgroundColor: value > 7 ? '#eee' : value > 4 ? '#555' : '#333',
                          }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-[#333] w-3 text-right">{value}</span>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1 mb-3 text-[10px]">
                <div>
                  <span className="font-mono text-[#444]">drives: </span>
                  <span className="font-serif text-[#777]">
                    {agent.core_motivation.length > 60 ? agent.core_motivation.slice(0, 60) + '...' : agent.core_motivation}
                  </span>
                </div>
                <div>
                  <span className="font-mono text-[#444]">fears: </span>
                  <span className="font-serif text-[#777]">
                    {agent.core_fear.length > 60 ? agent.core_fear.slice(0, 60) + '...' : agent.core_fear}
                  </span>
                </div>
              </div>

              <p className="font-serif text-[10px] text-[#444] italic leading-relaxed">
                {agent.history.length > 120 ? agent.history.slice(0, 120) + '...' : agent.history}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Analyzing Indicator ────────────────────────────────────────

function AnalyzingIndicator() {
  const [elapsed, setElapsed] = useState(0);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (elapsed > 5) setPhase(1);
    if (elapsed > 15) setPhase(2);
    if (elapsed > 30) setPhase(3);
    if (elapsed > 50) setPhase(4);
  }, [elapsed]);

  const phases = [
    'Reading the decision space...',
    'Identifying the people involved...',
    'Modeling psychological profiles...',
    'Generating initial conditions...',
    'Preparing the simulation...',
  ];

  return (
    <div className="text-center max-w-lg space-y-8 relative">
      {/* Subtle background glow */}
      <div className="absolute inset-0 -z-10 flex items-center justify-center">
        <div className="w-48 h-48 rounded-full bg-white/[0.015] blur-3xl animate-pulse" />
      </div>

      <div className="font-mono text-[10px] text-[#555] tracking-[0.3em] uppercase">
        Analyzing Reality
      </div>

      <div className="space-y-3">
        {phases.slice(0, phase + 1).map((text, i) => (
          <p
            key={i}
            className={`font-serif text-base leading-relaxed transition-colors duration-700 ${
              i === phase ? 'text-[#888]' : 'text-[#222]'
            }`}
          >
            {text}
          </p>
        ))}
      </div>

      <div className="font-mono text-xs text-[#222]">{elapsed}s</div>

      <div className="w-40 mx-auto">
        <div
          className="h-[2px] w-full rounded overflow-hidden"
          style={{
            background: 'linear-gradient(90deg, #111, #222, #111)',
            backgroundSize: '200% 100%',
            animation: 'shimmer 2s ease-in-out infinite',
          }}
        />
      </div>
    </div>
  );
}

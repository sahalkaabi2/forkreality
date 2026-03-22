'use client';

import { useMemo } from 'react';
import { Branch, TimelineStep, AgentDefinition, AgentState } from '@/types';
import { getBranchColor, getEmotionColor } from '@/lib/hooks';

interface Props {
  simulationId: string;
  agentName: string;
  branchId: string;
  currentStep: number;
  allSteps: Record<string, TimelineStep[]>;
  branches: Branch[];
  agents: AgentDefinition[];
  onClose: () => void;
}

const TRAIT_LABELS: [string, keyof AgentDefinition['personality']][] = [
  ['OPN', 'openness'],
  ['CON', 'conscientiousness'],
  ['AGR', 'agreeableness'],
  ['NEU', 'neuroticism'],
  ['ASR', 'assertiveness'],
];

const COMM_STYLE_COLORS: Record<string, string> = {
  'direct': '#10b981',
  'indirect': '#f59e0b',
  'passive-aggressive': '#ef4444',
  'avoidant': '#555555',
};

export default function AgentPanel({
  agentName,
  branchId,
  currentStep,
  allSteps,
  branches,
  agents,
  onClose,
}: Props) {
  const agent = agents.find(a => a.name === agentName);
  const currentBranch = branches.find(b => b.id === branchId);
  const currentBranchIndex = branches.findIndex(b => b.id === branchId);

  const currentState = useMemo(() => {
    const steps = allSteps[branchId] || [];
    const step = steps.find(s => s.step_number === currentStep);
    return step?.agent_snapshots[agentName] || agent?.initial_state || null;
  }, [allSteps, branchId, currentStep, agentName, agent]);

  const trajectoryHistory = useMemo(() => {
    const steps = allSteps[branchId] || [];
    const start = Math.max(0, currentStep - 6);
    return steps
      .filter(s => s.step_number > start && s.step_number <= currentStep)
      .map(s => ({ step: s.step_number, state: s.agent_snapshots[agentName] }))
      .filter(x => x.state);
  }, [allSteps, branchId, currentStep, agentName]);

  const recentActions = useMemo(() => {
    const steps = allSteps[branchId] || [];
    const actions: { step: number; description: string }[] = [];
    for (let i = steps.length - 1; i >= 0 && actions.length < 3; i--) {
      const s = steps[i];
      if (s.step_number > currentStep) continue;
      for (const e of s.emergent_events) {
        if (e.triggered_by === agentName && actions.length < 3) {
          actions.push({ step: s.step_number, description: e.description });
        }
      }
    }
    return actions.reverse();
  }, [allSteps, branchId, currentStep, agentName]);

  const relationships = useMemo(() => {
    const steps = allSteps[branchId] || [];
    const step = steps.find(s => s.step_number === currentStep);
    if (!step?.relationship_map?.[agentName]) return [];
    return Object.entries(step.relationship_map[agentName])
      .map(([name, trust]) => ({ name, trust: trust as number }))
      .sort((a, b) => b.trust - a.trust);
  }, [allSteps, branchId, currentStep, agentName]);

  const crossBranch = useMemo(() => {
    return branches.map((b, i) => {
      const steps = allSteps[b.id] || [];
      const step = steps.find(s => s.step_number === currentStep);
      return { branch: b, index: i, state: step?.agent_snapshots[agentName] };
    }).filter(x => x.state);
  }, [branches, allSteps, currentStep, agentName]);

  if (!currentState || !agent) return null;

  return (
    <div className="fixed right-0 top-0 bottom-0 w-[420px] bg-[#0d0d0d] border-l border-[#1e1e1e] overflow-y-auto z-50 animate-in slide-in-from-right duration-300">
      {/* Header */}
      <div className="px-6 py-4 border-b border-[#1e1e1e] flex items-start justify-between sticky top-0 bg-[#0d0d0d] z-10">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#111] border border-[#1e1e1e] flex items-center justify-center font-mono text-[10px] text-[#555] shrink-0">
              {agentName.slice(0, 2).toUpperCase()}
            </div>
            <h2 className="font-serif text-lg font-semibold">{agentName}</h2>
            <span
              className="font-mono text-xs px-1.5 py-0.5 border rounded"
              style={{
                color: COMM_STYLE_COLORS[agent.communication_style] || '#555',
                borderColor: COMM_STYLE_COLORS[agent.communication_style] || '#1e1e1e',
              }}
            >
              {agent.communication_style}
            </span>
          </div>
          <p className="font-mono text-xs text-[#555]">{agent.role}</p>
          <p className="font-mono text-xs mt-1" style={{ color: getBranchColor(currentBranchIndex) }}>
            {currentBranch?.name} — Step {currentStep}
          </p>
        </div>
        <button onClick={onClose} className="font-mono text-xs text-[#555] hover:text-[#eee] px-2 py-1">
          close
        </button>
      </div>

      <div className="px-6 py-5 space-y-6">

        {/* Identity: Motivation + Fear */}
        <div className="space-y-2">
          <div>
            <span className="font-mono text-xs text-[#555] tracking-widest uppercase">Drives</span>
            <p className="font-serif text-sm text-[#ccc] mt-1">{agent.core_motivation}</p>
          </div>
          <div>
            <span className="font-mono text-xs text-[#555] tracking-widest uppercase">Fears</span>
            <p className="font-serif text-sm text-[#ccc] mt-1">{agent.core_fear}</p>
          </div>
        </div>

        {/* Personality Profile */}
        <div>
          <label className="font-mono text-xs text-[#555] tracking-widest uppercase block mb-3">
            Personality
          </label>
          <div className="space-y-1.5">
            {TRAIT_LABELS.map(([abbr, key]) => {
              const value = agent.personality[key];
              return (
                <div key={key} className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#333] w-8">{abbr}</span>
                  <div className="flex-1 h-1 bg-[#1e1e1e] rounded">
                    <div
                      className="h-full rounded"
                      style={{
                        width: `${(value / 10) * 100}%`,
                        backgroundColor: value > 7 ? '#eee' : value > 4 ? '#555' : '#333',
                      }}
                    />
                  </div>
                  <span className="font-mono text-xs text-[#333] w-4 text-right">{value}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Power Dynamic */}
        <div>
          <label className="font-mono text-xs text-[#555] tracking-widest uppercase block mb-2">
            Power Dynamic
          </label>
          <p className="font-serif text-xs text-[#888]">{agent.power_dynamic}</p>
        </div>

        {/* Backstory */}
        <div>
          <label className="font-mono text-xs text-[#555] tracking-widest uppercase block mb-2">
            Backstory
          </label>
          <p className="font-serif text-xs text-[#888] italic leading-relaxed">{agent.history_summary}</p>
        </div>

        {/* Divider — dynamic state below */}
        <div className="border-t border-[#1e1e1e]" />

        {/* Emotional state */}
        <div>
          <label className="font-mono text-xs text-[#555] tracking-widest uppercase block mb-2">
            Emotional State
          </label>
          <p className="font-serif text-sm text-[#eee] leading-relaxed">
            {currentState.emotional_state}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <div
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: getEmotionColor(currentState.emotional_trajectory) }}
            />
            <span className="font-mono text-xs text-[#888]">
              {currentState.emotional_trajectory}
            </span>
          </div>
        </div>

        {/* Trust trajectory graph */}
        {trajectoryHistory.length > 1 && (
          <div>
            <label className="font-mono text-xs text-[#555] tracking-widest uppercase block mb-2">
              Trust Trajectory
            </label>
            <div className="flex items-end gap-1 h-12">
              {trajectoryHistory.map(({ step, state }) => (
                <div
                  key={step}
                  className="flex-1 rounded-sm transition-all"
                  style={{
                    height: `${(state.trust_level / 10) * 100}%`,
                    backgroundColor: getEmotionColor(state.emotional_trajectory),
                    opacity: step === currentStep ? 1 : 0.4,
                  }}
                  title={`Step ${step}: ${state.trust_level}/10`}
                />
              ))}
            </div>
            <div className="flex justify-between font-mono text-xs text-[#333] mt-1">
              <span>S{trajectoryHistory[0].step}</span>
              <span>S{trajectoryHistory[trajectoryHistory.length - 1].step}</span>
            </div>
          </div>
        )}

        {/* Trust level */}
        <div>
          <label className="font-mono text-xs text-[#555] tracking-widest uppercase block mb-2">
            Trust Level
          </label>
          <div className="flex items-center gap-3">
            <div className="flex-1 h-1.5 bg-[#1e1e1e] rounded">
              <div
                className="h-full rounded transition-all"
                style={{
                  width: `${currentState.trust_level * 10}%`,
                  backgroundColor: currentState.trust_level > 6 ? '#10b981' :
                    currentState.trust_level > 3 ? '#f59e0b' : '#ef4444',
                }}
              />
            </div>
            <span className="font-mono text-sm text-[#eee]">{currentState.trust_level}/10</span>
          </div>
        </div>

        {/* Internal reasoning */}
        <div className="bg-[#101010] border border-[#1e1e1e] rounded p-4">
          <label className="font-mono text-xs text-[#f59e0b] tracking-widest uppercase block mb-3">
            Internal Reasoning
          </label>
          <p className="font-serif text-sm text-[#eee] leading-relaxed italic">
            &ldquo;{currentState.internal_reasoning}&rdquo;
          </p>
        </div>

        {/* Beliefs */}
        <div>
          <label className="font-mono text-xs text-[#555] tracking-widest uppercase block mb-3">
            Beliefs
          </label>
          <div className="space-y-3">
            <div>
              <span className="font-mono text-xs text-[#333]">About the situation:</span>
              <p className="font-serif text-xs text-[#888] mt-0.5">{currentState.beliefs.about_situation}</p>
            </div>
            <div>
              <span className="font-mono text-xs text-[#333]">About you:</span>
              <p className="font-serif text-xs text-[#888] mt-0.5">{currentState.beliefs.about_user}</p>
            </div>
            <div>
              <span className="font-mono text-xs text-[#333]">Expects next:</span>
              <p className="font-serif text-xs text-[#888] mt-0.5">{currentState.beliefs.about_what_happens_next}</p>
            </div>
          </div>
        </div>

        {/* Recent actions */}
        {recentActions.length > 0 && (
          <div>
            <label className="font-mono text-xs text-[#555] tracking-widest uppercase block mb-3">
              Recent Actions
            </label>
            <div className="space-y-2">
              {recentActions.map((action, i) => (
                <div key={i} className="flex gap-2">
                  <span className="font-mono text-xs text-[#333] shrink-0">S{action.step}</span>
                  <span className="font-serif text-xs text-[#888]">{action.description}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Relationships */}
        {relationships.length > 0 && (
          <div>
            <label className="font-mono text-xs text-[#555] tracking-widest uppercase block mb-3">
              Relationships
            </label>
            <div className="space-y-1.5">
              {relationships.map(({ name, trust }) => (
                <div key={name} className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#888] w-20 truncate">{name}</span>
                  <div className="flex-1 h-1 bg-[#1e1e1e] rounded">
                    <div
                      className="h-full rounded"
                      style={{
                        width: `${(trust / 10) * 100}%`,
                        backgroundColor: trust > 6 ? '#10b981' : trust > 3 ? '#f59e0b' : '#ef4444',
                      }}
                    />
                  </div>
                  <span className="font-mono text-xs text-[#333] w-4 text-right">{trust}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Memory */}
        {currentState.memory && currentState.memory.length > 0 && (
          <div>
            <label className="font-mono text-xs text-[#555] tracking-widest uppercase block mb-3">
              Memory ({currentState.memory.length})
            </label>
            <div className="max-h-48 overflow-y-auto space-y-1.5">
              {[...currentState.memory].reverse().map((mem, i) => (
                <div key={i} className="flex gap-2">
                  <span className="font-mono text-xs text-[#333] shrink-0 w-4 text-right">
                    {currentState.memory.length - i}
                  </span>
                  <span className="font-serif text-xs text-[#555]">{mem}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Cross-branch comparison */}
        {crossBranch.length > 1 && (
          <div>
            <label className="font-mono text-xs text-[#555] tracking-widest uppercase block mb-3">
              Across Branches (Step {currentStep})
            </label>
            <div className="space-y-3">
              {crossBranch.map(({ branch, index, state }) => {
                if (!state) return null;
                const color = getBranchColor(index);
                const isCurrent = branch.id === branchId;
                return (
                  <div
                    key={branch.id}
                    className={`px-3 py-2 rounded ${isCurrent ? 'bg-[#161616] border border-[#1e1e1e]' : ''}`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
                      <span className="font-mono text-xs" style={{ color }}>{branch.name}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-xs">
                      <span className="text-[#333]">trust</span>
                      <span className="text-[#888]">{state.trust_level}/10</span>
                      <span className="text-[#333]">trajectory</span>
                      <span style={{ color: getEmotionColor(state.emotional_trajectory) }}>
                        {state.emotional_trajectory}
                      </span>
                    </div>
                    <p className="font-serif text-xs text-[#555] mt-1 italic">{state.emotional_state}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

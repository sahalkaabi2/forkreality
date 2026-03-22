'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSimulation, getBranchColor, getEmotionColor } from '@/lib/hooks';
import { TimelineStep, AgentState, AgentDefinition, SimEvent } from '@/types';
import AgentPanel from './AgentPanel';
import ForkingTimeline from './ForkingTimeline';

interface Props {
  simulationId: string;
  onViewBrief: () => void;
}

export default function TimelineNavigator({ simulationId, onViewBrief }: Props) {
  const { simulation, refetch } = useSimulation(simulationId);
  const [currentStep, setCurrentStep] = useState(1);
  const [allSteps, setAllSteps] = useState<Record<string, TimelineStep[]>>({});
  const [selectedAgent, setSelectedAgent] = useState<{
    agentName: string;
    branchId: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedEvents, setExpandedEvents] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!simulation) return;

    const fetchAllSteps = async () => {
      const stepsMap: Record<string, TimelineStep[]> = {};
      await Promise.all(
        simulation.branches.map(async (branch) => {
          const res = await fetch(`/api/simulation/${simulationId}/steps?branch_id=${branch.id}`);
          if (res.ok) stepsMap[branch.id] = await res.json();
        })
      );
      setAllSteps(stepsMap);
      setLoading(false);
    };

    fetchAllSteps();

    if (simulation.status === 'running') {
      const interval = setInterval(() => {
        refetch();
        fetchAllSteps();
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [simulation, simulationId, refetch]);

  const branches = simulation?.branches || [];
  const agents = simulation?.agents || [];
  // Use total_steps for the X scale so forks appear at correct positions
  // even before all steps are computed
  const maxStep = Math.max(
    1,
    ...branches.map(b => b.total_steps),
    ...branches.map(b => (allSteps[b.id] || []).length)
  );

  const getStepForBranch = useCallback(
    (branchId: string, step: number): TimelineStep | null => {
      const steps = allSteps[branchId] || [];
      return steps.find(s => s.step_number === step) || null;
    },
    [allSteps]
  );

  if (loading || !simulation) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <span className="font-mono text-xs text-[#555]">Loading timeline...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top bar: Forking timeline */}
      <div className="border-b border-[#1e1e1e] bg-[#0a0a0a]">
        <div className="flex items-center justify-between px-8 pt-4 pb-2">
          <div className="flex items-center gap-4">
            <span className="font-mono text-xs text-[#555] tracking-widest uppercase">
              FORKREALITY
            </span>
            {simulation.status === 'running' && (
              <span className="font-mono text-xs text-[#f59e0b]">simulating...</span>
            )}
          </div>
          <div className="flex items-center gap-4">
            <span className="font-mono text-sm text-[#eee]">Step {currentStep}</span>
            {simulation.decision_brief && (
              <button
                onClick={onViewBrief}
                className="font-mono text-xs tracking-widest uppercase px-4 py-2 border border-[#1e1e1e] text-[#eee] hover:bg-[#161616] transition-colors"
              >
                Decision Brief
              </button>
            )}
          </div>
        </div>

        <ForkingTimeline
          branches={branches}
          allSteps={allSteps}
          maxStep={maxStep}
          currentStep={currentStep}
          onStepChange={setCurrentStep}
          divergenceSteps={simulation.decision_brief?.divergence_moments?.map(d => d.step)}
        />
      </div>

      {/* Main area: Branch panels */}
      <div className="flex-1 flex overflow-hidden">
        <div className={`flex-1 flex ${selectedAgent ? 'mr-[420px]' : ''} transition-all`}>
          {branches.map((branch, bi) => {
            const step = getStepForBranch(branch.id, currentStep);
            const color = getBranchColor(bi);
            const isSubBranch = !!branch.parent_branch_id;
            const parentName = isSubBranch
              ? branches.find(b => b.id === branch.parent_branch_id)?.name
              : null;

            // Collect all events for this step
            const allEvents: SimEvent[] = step
              ? [...step.structural_events, ...step.emergent_events, ...(step.noise_event ? [step.noise_event] : [])]
              : [];
            const isExpanded = expandedEvents[`${branch.id}-${currentStep}`] || false;
            const visibleEvents = isExpanded ? allEvents : allEvents.slice(0, 3);
            const hasMore = allEvents.length > 3;

            return (
              <div
                key={branch.id}
                className="flex-1 border-r border-[#1e1e1e] last:border-r-0 flex flex-col overflow-y-auto"
              >
                {/* Branch header */}
                <div className="px-5 py-3 border-b border-[#1e1e1e] sticky top-0 bg-[#0a0a0a] z-10">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                    <span className="font-serif text-sm font-semibold truncate" style={{ color }}>
                      {branch.name}
                    </span>
                    <span className="font-mono text-xs text-[#333] ml-auto shrink-0">
                      Step {currentStep}
                    </span>
                  </div>
                  {/* Triggering action subtitle */}
                  <p className="font-serif text-xs text-[#555] italic mt-1 truncate" title={branch.triggering_action}>
                    {branch.triggering_action.length > 80
                      ? branch.triggering_action.slice(0, 80) + '...'
                      : branch.triggering_action}
                  </p>
                  {/* Fork origin */}
                  {isSubBranch && parentName && (
                    <div className="font-mono text-xs text-[#333] mt-1">
                      forked from {parentName} at step {branch.fork_step}
                    </div>
                  )}
                </div>

                {step ? (
                  <div className="px-5 py-4 space-y-4">
                    {/* Step summary */}
                    <p className="font-serif text-sm text-[#ccc] leading-relaxed">
                      {step.step_summary}
                    </p>

                    {/* Events — expandable */}
                    <div className="space-y-1.5">
                      {visibleEvents.map(event => (
                        <div key={event.id} className="flex items-start gap-1.5">
                          <span className={`font-mono text-xs mt-0.5 shrink-0 ${
                            event.type === 'structural' ? 'text-[#555]' :
                            event.type === 'noise' ? 'text-[#f59e0b]' :
                            'text-[#3b82f6]'
                          }`}>
                            {event.type === 'structural' ? 'SYS' :
                             event.type === 'noise' ? 'RNG' : 'ACT'}
                          </span>
                          {(event.severity === 'major' || event.severity === 'significant') && (
                            <div
                              className="w-1 h-1 rounded-full mt-1.5 shrink-0"
                              style={{ backgroundColor: event.severity === 'major' ? '#ef4444' : '#f59e0b' }}
                            />
                          )}
                          <span className="font-serif text-xs text-[#888] leading-relaxed">
                            {event.description}
                          </span>
                        </div>
                      ))}
                      {hasMore && (
                        <button
                          onClick={() => setExpandedEvents(prev => ({
                            ...prev,
                            [`${branch.id}-${currentStep}`]: !isExpanded,
                          }))}
                          className="font-mono text-xs text-[#333] hover:text-[#888] transition-colors"
                        >
                          {isExpanded ? 'show less' : `+${allEvents.length - 3} more`}
                        </button>
                      )}
                    </div>

                    {/* Agent strip with hover reasoning */}
                    <div className="space-y-1 pt-2 border-t border-[#1e1e1e]">
                      {Object.entries(step.agent_snapshots).map(([name, state]) => (
                        <div key={name} className="group relative">
                          <button
                            onClick={() => setSelectedAgent({ agentName: name, branchId: branch.id })}
                            className={`w-full flex items-center gap-3 px-3 py-2 rounded hover:bg-[#161616] transition-colors text-left ${
                              selectedAgent?.agentName === name && selectedAgent?.branchId === branch.id
                                ? 'bg-[#161616] border border-[#1e1e1e]'
                                : ''
                            }`}
                          >
                            <div
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: getEmotionColor(state.emotional_trajectory) }}
                            />
                            <span className="font-mono text-xs text-[#eee] truncate">{name}</span>
                          <span
                            className="font-mono text-[10px] shrink-0"
                            style={{ color: getEmotionColor(state.emotional_trajectory) }}
                          >
                            {state.emotional_trajectory === 'deteriorating' ? '↓' :
                             state.emotional_trajectory === 'improving' ? '↑' : '·'}
                          </span>
                            <div className="ml-auto flex items-center gap-2">
                              <div className="w-16 h-1 bg-[#1e1e1e] rounded overflow-hidden">
                                <div
                                  className="h-full rounded transition-all"
                                  style={{
                                    width: `${state.trust_level * 10}%`,
                                    backgroundColor: state.trust_level > 6 ? '#10b981' :
                                      state.trust_level > 3 ? '#f59e0b' : '#ef4444',
                                  }}
                                />
                              </div>
                              <span className="font-mono text-xs text-[#333]">{state.trust_level}</span>
                            </div>
                          </button>
                          {/* Hover tooltip: internal reasoning */}
                          {state.internal_reasoning && (
                            <div className="absolute left-0 right-0 top-full z-20 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
                              <div className="mx-3 mt-1 px-3 py-2 bg-[#161616] border border-[#1e1e1e] rounded shadow-lg">
                                <p className="font-serif text-xs text-[#888] italic leading-relaxed">
                                  &ldquo;{state.internal_reasoning.length > 100
                                    ? state.internal_reasoning.slice(0, 200) + '...'
                                    : state.internal_reasoning}&rdquo;
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="px-5 py-4 flex items-center justify-center flex-1">
                    <span className="font-mono text-xs text-[#333]">Not yet computed</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Agent inspection panel */}
        {selectedAgent && (
          <AgentPanel
            simulationId={simulationId}
            agentName={selectedAgent.agentName}
            branchId={selectedAgent.branchId}
            currentStep={currentStep}
            allSteps={allSteps}
            branches={branches}
            agents={agents}
            onClose={() => setSelectedAgent(null)}
          />
        )}
      </div>

      {/* Bottom bar: Enhanced comparison strip */}
      <div className="px-8 py-3 border-t border-[#1e1e1e] bg-[#0a0a0a]">
        <div className="flex gap-6">
          {branches.map((branch, bi) => {
            const step = getStepForBranch(branch.id, currentStep);
            const color = getBranchColor(bi);

            if (!step) return (
              <div key={branch.id} className="flex-1 opacity-30">
                <span className="font-mono text-xs" style={{ color }}>{branch.name}</span>
              </div>
            );

            const sortedAgents = Object.entries(step.agent_snapshots)
              .sort(([, a], [, b]) => b.relationship_weight - a.relationship_weight)
              .slice(0, 2);

            return (
              <div key={branch.id} className="flex-1 min-w-0">
                <span className="font-mono text-xs" style={{ color }}>{branch.name}</span>
                {/* Step summary excerpt */}
                <p className="font-serif text-xs text-[#333] mt-0.5 truncate">
                  {step.step_summary}
                </p>
                <div className="flex gap-4 mt-1">
                  {sortedAgents.map(([name, state]) => (
                    <div key={name} className="flex items-center gap-1.5">
                      <div
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: getEmotionColor(state.emotional_trajectory) }}
                      />
                      <span className="font-mono text-xs text-[#555]">
                        {name}: {state.trust_level}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

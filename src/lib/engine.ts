// FORKREALITY — Simulation Engine
// Organic branch growth: the tree grows as the simulation discovers fork points.

import { v4 as uuid } from 'uuid';
import {
  AgentDefinition, AgentState, Branch, SimEvent, TimelineStep,
  SimulationScenario, DecisionBrief, InitialAnalysis, ForkEvaluation,
  computeTotalSteps, stepToLabel
} from '@/types';
import { callLLM, parseLLMJson } from './ai';
import {
  buildInitialAnalysisPrompt,
  buildForkEvaluatorPrompt,
  buildStructuralEventPrompt,
  buildAgentReactionPrompt,
  buildStepSummaryPrompt,
  buildDecisionBriefPrompt,
  buildNoiseEventPrompt,
} from '@/prompts';
import * as db from './db';

// ─── SSE event system ───────────────────────────────────────────

type SimEventCallback = (event: any) => void;
// Use globalThis to survive Next.js hot reloads
const globalForEngine = globalThis as unknown as { __forkreality_listeners?: Map<string, SimEventCallback[]> };
if (!globalForEngine.__forkreality_listeners) {
  globalForEngine.__forkreality_listeners = new Map();
}
const listeners = globalForEngine.__forkreality_listeners;

export function subscribe(simulationId: string, callback: SimEventCallback): () => void {
  if (!listeners.has(simulationId)) listeners.set(simulationId, []);
  listeners.get(simulationId)!.push(callback);
  return () => {
    const cbs = listeners.get(simulationId);
    if (cbs) {
      const idx = cbs.indexOf(callback);
      if (idx >= 0) cbs.splice(idx, 1);
    }
  };
}

function emit(simulationId: string, event: any) {
  const cbs = listeners.get(simulationId) || [];
  for (const cb of cbs) cb(event);
}

// ─── Phase 1: Initial Analysis (agents + first action, no branches) ─

async function initializeSimulation(
  simulationId: string,
  scenario: SimulationScenario
): Promise<{ agents: AgentDefinition[]; trunkBranch: Branch; noisePool: string[] }> {
  const totalSteps = computeTotalSteps(scenario.time_horizon, scenario.granularity);

  const raw = await callLLM(buildInitialAnalysisPrompt(
    scenario.decision_description,
    scenario.context,
    scenario.time_horizon,
    scenario.granularity,
    totalSteps
  ), 8192);

  const analysis = parseLLMJson<InitialAnalysis>(raw);

  // Save analysis
  db.setAnalysis(simulationId, analysis);
  db.setNoisePool(simulationId, analysis.noise_pool);

  // Create agents
  const agents: AgentDefinition[] = analysis.agents.map(a => ({
    id: uuid(),
    simulation_id: simulationId,
    name: a.name,
    role: a.role,
    personality: a.personality,
    communication_style: a.communication_style,
    core_motivation: a.core_motivation,
    core_fear: a.core_fear,
    history_summary: a.history,
    power_dynamic: a.power_dynamic,
    triggered_events: a.triggered_events || [],
    initial_state: a.initial_state,
  }));

  for (const agent of agents) {
    db.createAgent(agent);
  }

  // Create the single trunk branch
  const trunkBranch: Branch = {
    id: uuid(),
    simulation_id: simulationId,
    name: 'The Decision',
    triggering_action: analysis.initial_action,
    parent_branch_id: null,
    fork_step: 0,
    current_step: 0,
    total_steps: totalSteps,
    status: 'running',
  };
  db.createBranch(trunkBranch);

  emit(simulationId, {
    type: 'init_complete',
    simulation_id: simulationId,
    analysis,
  });

  return { agents, trunkBranch, noisePool: analysis.noise_pool };
}

// ─── Dormancy check ─────────────────────────────────────────────

function isAgentDormant(
  agent: AgentDefinition,
  currentState: AgentState,
  events: SimEvent[],
  stepNumber: number
): boolean {
  if (stepNumber <= 3) return false;
  const mentioned = events.some(e =>
    e.affects.includes(agent.name) ||
    e.triggered_by === agent.name ||
    e.description.toLowerCase().includes(agent.name.toLowerCase())
  );
  if (mentioned) return false;
  if (currentState.emotional_trajectory === 'deteriorating') return false;
  if (Math.abs(currentState.trust_level - agent.initial_state.trust_level) > 2) return false;
  return true;
}

// ─── Run a single step for a branch ─────────────────────────────

async function runStep(
  simulationId: string,
  branch: Branch,
  agents: AgentDefinition[],
  stepNumber: number,
  noisePool: string[],
  previousStep: TimelineStep | null,
  scenario: SimulationScenario,
  usedNoiseIndices: Set<number>,
  inheritedContext: string | null
): Promise<TimelineStep> {
  const granularity = scenario.granularity;
  const weekLabel = stepToLabel(stepNumber, granularity);
  const totalSteps = computeTotalSteps(scenario.time_horizon, granularity);

  const prevAgentStates: Record<string, AgentState> = previousStep
    ? previousStep.agent_snapshots
    : Object.fromEntries(agents.map(a => [a.name, a.initial_state]));

  const previousEvents: SimEvent[] = previousStep
    ? [...previousStep.structural_events, ...previousStep.emergent_events, ...(previousStep.noise_event ? [previousStep.noise_event] : [])]
    : [];

  // Build rolling timeline — last 4 step summaries for narrative continuity
  const recentTimeline: string[] = [];
  const branchSteps = db.getTimelineSteps(branch.id);
  const recentSteps = branchSteps
    .filter(s => s.step_number < stepNumber)
    .sort((a, b) => a.step_number - b.step_number)
    .slice(-4);
  // If this branch inherited from a parent, include parent steps too
  if (recentSteps.length === 0 && branch.parent_branch_id) {
    const parentSteps = db.getTimelineSteps(branch.parent_branch_id)
      .filter(s => s.step_number <= branch.fork_step)
      .sort((a, b) => a.step_number - b.step_number)
      .slice(-4);
    for (const ps of parentSteps) recentTimeline.push(ps.step_summary);
  } else {
    for (const rs of recentSteps) recentTimeline.push(rs.step_summary);
  }

  // 1. Structural events
  const structuralRaw = await callLLM(buildStructuralEventPrompt(
    scenario.decision_description, scenario.context,
    branch.name, branch.triggering_action,
    stepNumber, totalSteps, granularity,
    previousEvents, previousStep?.step_summary || '',
    inheritedContext, recentTimeline
  ));
  const { events: structuralEvents } = parseLLMJson<{ events: SimEvent[] }>(structuralRaw);

  // 2. Noise every 3rd step
  let noiseEvent: SimEvent | null = null;
  if (stepNumber % 3 === 0 && noisePool.length > 0) {
    try {
      const available = noisePool.filter((_, i) => !usedNoiseIndices.has(i));
      if (available.length > 0) {
        const noiseRaw = await callLLM(buildNoiseEventPrompt(
          available, stepNumber, branch.name,
          [...structuralEvents, ...previousEvents].slice(0, 5),
          agents.map(a => a.name), granularity
        ));
        const result = parseLLMJson<{ event: SimEvent; pool_index: number }>(noiseRaw);
        noiseEvent = result.event;
        usedNoiseIndices.add(result.pool_index);
      }
    } catch { /* noise is optional */ }
  }

  const allEventsThisStep: SimEvent[] = [...structuralEvents, ...(noiseEvent ? [noiseEvent] : [])];

  // 3. Agent reactions (parallel)
  const allEmergentEvents: SimEvent[] = [];
  const newAgentStates: Record<string, AgentState> = {};
  const relationshipMap: Record<string, Record<string, number>> = {};
  const allAgentNames = agents.map(a => a.name);

  await Promise.all(agents.map(async (agent) => {
    const currentState = prevAgentStates[agent.name] || agent.initial_state;

    if (isAgentDormant(agent, currentState, allEventsThisStep, stepNumber)) {
      newAgentStates[agent.name] = currentState;
      return;
    }

    try {
      const reactionRaw = await callLLM(buildAgentReactionPrompt(
        agent, currentState, allEventsThisStep,
        branch.name, branch.triggering_action, stepNumber,
        scenario.decision_description, allAgentNames, granularity,
        recentTimeline
      ));
      const reaction = parseLLMJson<{
        updated_state: AgentState;
        emergent_events: SimEvent[];
        relationship_changes: Record<string, number>;
      }>(reactionRaw);

      newAgentStates[agent.name] = reaction.updated_state;
      allEmergentEvents.push(...reaction.emergent_events);
      relationshipMap[agent.name] = reaction.relationship_changes;
    } catch (err) {
      console.error(`Agent reaction failed for ${agent.name}:`, err);
      newAgentStates[agent.name] = currentState;
    }
  }));

  // 4. Summary
  const agentNames: Record<string, string> = {};
  agents.forEach(a => { agentNames[a.id] = a.name; agentNames[a.name] = a.name; });

  const summaryRaw = await callLLM(buildStepSummaryPrompt(
    branch.name, stepNumber, totalSteps, granularity,
    [...allEventsThisStep, ...allEmergentEvents],
    newAgentStates, agentNames
  ));
  const { summary } = parseLLMJson<{ summary: string }>(summaryRaw);

  const step: TimelineStep = {
    id: uuid(),
    branch_id: branch.id,
    step_number: stepNumber,
    week_label: weekLabel,
    structural_events: structuralEvents,
    emergent_events: allEmergentEvents,
    noise_event: noiseEvent,
    agent_snapshots: newAgentStates,
    step_summary: summary,
    relationship_map: relationshipMap,
  };

  db.createTimelineStep(step);
  db.updateBranchStep(branch.id, stepNumber);

  return step;
}

// ─── Fork evaluator ─────────────────────────────────────────────

async function evaluateForFork(
  simulationId: string,
  branch: Branch,
  stepResult: TimelineStep,
  stepNumber: number,
  totalSteps: number,
  scenario: SimulationScenario
): Promise<ForkEvaluation> {
  const allBranches = db.getBranches(simulationId);
  const existingBranches = allBranches.map(b => {
    const latestStep = db.getTimelineStep(b.id, b.current_step);
    return { name: b.name, summary: latestStep?.step_summary || b.triggering_action };
  });

  const allEvents = [
    ...stepResult.structural_events,
    ...stepResult.emergent_events,
    ...(stepResult.noise_event ? [stepResult.noise_event] : []),
  ];

  const raw = await callLLM(buildForkEvaluatorPrompt(
    scenario.decision_description,
    branch.name,
    branch.triggering_action,
    stepNumber,
    totalSteps,
    scenario.granularity,
    stepResult.step_summary,
    allEvents,
    stepResult.agent_snapshots,
    existingBranches,
    allBranches.length,
    10 // max branches
  ), 2048);

  return parseLLMJson<ForkEvaluation>(raw);
}

// ─── Should we evaluate this step for forks? ────────────────────

function shouldEvaluateFork(
  stepNumber: number,
  totalSteps: number,
  totalBranchCount: number,
  stepResult: TimelineStep
): boolean {
  // Don't fork on first step — not enough data
  if (stepNumber < 2) return false;
  // Don't fork in the last 25% — not enough time to play out
  if (stepNumber > totalSteps * 0.75) return false;
  // Don't fork if we're at the limit
  if (totalBranchCount >= 10) return false;
  // Only evaluate if something significant happened
  const allEvents = [
    ...stepResult.structural_events,
    ...stepResult.emergent_events,
    ...(stepResult.noise_event ? [stepResult.noise_event] : []),
  ];
  const hasMajor = allEvents.some(e => e.severity === 'major' || e.severity === 'significant');
  // Check for trust shifts
  const hasShift = Object.values(stepResult.agent_snapshots).some(s =>
    s.emotional_trajectory === 'deteriorating' || s.trust_level <= 3 || s.trust_level >= 8
  );
  return hasMajor || hasShift;
}

// ─── Main simulation runner (BFS organic growth) ────────────────

export async function runSimulation(simulationId: string): Promise<void> {
  const simulation = db.getSimulation(simulationId);
  if (!simulation) throw new Error('Simulation not found');

  const scenario = simulation.scenario;
  db.updateSimulationStatus(simulationId, 'analyzing');
  emit(simulationId, { type: 'simulation_started', simulation_id: simulationId });

  try {
    // Phase 1: Initial analysis — agents + first action
    const { agents, trunkBranch, noisePool } = await initializeSimulation(simulationId, scenario);

    db.updateSimulationStatus(simulationId, 'running');

    const totalSteps = computeTotalSteps(scenario.time_horizon, scenario.granularity);
    const usedNoiseIndices: Map<string, Set<number>> = new Map();
    usedNoiseIndices.set(trunkBranch.id, new Set());

    // Phase 2: Step-by-step BFS loop
    for (let step = 1; step <= totalSteps; step++) {
      // Get all active branches that need to run this step
      const allBranches = db.getBranches(simulationId);
      const activeBranches = allBranches.filter(b => {
        if (b.status === 'complete' || b.status === 'error') return false;
        // Branch starts at fork_step + 1 (or step 1 for trunk)
        const startStep = b.fork_step > 0 ? b.fork_step + 1 : 1;
        return step >= startStep && b.current_step < step;
      });

      if (activeBranches.length === 0) continue;

      // Simulate this step on ALL active branches in parallel
      const stepResults = await Promise.all(activeBranches.map(async (branch) => {
        // Determine previous step — from parent if this is the first step of a fork
        let previousStep: TimelineStep | null = null;
        let inheritedContext: string | null = null;
        const branchStartStep = branch.fork_step > 0 ? branch.fork_step + 1 : 1;

        if (step === branchStartStep && branch.parent_branch_id) {
          // First step of a fork — inherit from parent
          previousStep = db.getTimelineStep(branch.parent_branch_id, branch.fork_step);
          if (previousStep) {
            inheritedContext = `Previous reality at fork point (${previousStep.week_label}):\n` +
              `Summary: ${previousStep.step_summary}\n` +
              `Agent states: ${Object.entries(previousStep.agent_snapshots).map(([name, s]) =>
                `${name}: ${s.emotional_state} (trust: ${s.trust_level})`).join(', ')}`;
          }
        } else {
          previousStep = db.getTimelineStep(branch.id, step - 1);
          // If this branch doesn't have step-1 but has a parent, traverse up
          if (!previousStep && branch.parent_branch_id) {
            previousStep = db.getTimelineStep(branch.parent_branch_id, step - 1);
          }
        }

        if (!usedNoiseIndices.has(branch.id)) {
          usedNoiseIndices.set(branch.id, new Set());
        }

        const stepResult = await runStep(
          simulationId, branch, agents, step, noisePool,
          previousStep, scenario, usedNoiseIndices.get(branch.id)!,
          inheritedContext
        );

        emit(simulationId, {
          type: 'step_complete',
          simulation_id: simulationId,
          branch_id: branch.id,
          step_number: step,
          step: stepResult,
        });

        return { branch, stepResult };
      }));

      // Fork evaluation: check each branch's result for fork points
      const currentBranchCount = db.getBranches(simulationId).length;

      for (const { branch, stepResult } of stepResults) {
        if (!shouldEvaluateFork(step, totalSteps, currentBranchCount, stepResult)) continue;

        try {
          const evaluation = await evaluateForFork(
            simulationId, branch, stepResult, step, totalSteps, scenario
          );

          if (evaluation.should_fork && evaluation.forks.length > 0) {
            const currentCount = db.getBranches(simulationId).length;
            for (const fork of evaluation.forks) {
              if (currentCount + 1 > 10) break;

              const newBranch: Branch = {
                id: uuid(),
                simulation_id: simulationId,
                name: fork.name,
                triggering_action: fork.triggering_action,
                parent_branch_id: branch.id,
                fork_step: step,
                current_step: step, // inherits parent up to this step
                total_steps: totalSteps,
                status: 'running',
              };
              db.createBranch(newBranch);
              usedNoiseIndices.set(newBranch.id, new Set(usedNoiseIndices.get(branch.id) || []));

              console.log(`Fork discovered: "${fork.name}" from "${branch.name}" at step ${step}`);

              emit(simulationId, {
                type: 'fork_discovered',
                simulation_id: simulationId,
                branch: newBranch,
              });
            }
          }
        } catch (err) {
          console.error('Fork evaluation failed:', err);
        }
      }

      // Mark branches that reached the end
      for (const { branch } of stepResults) {
        if (step >= totalSteps) {
          db.updateBranchStatus(branch.id, 'complete');
          emit(simulationId, {
            type: 'branch_complete',
            simulation_id: simulationId,
            branch_id: branch.id,
          });
        }
      }
    }

    // Mark all remaining branches complete
    for (const b of db.getBranches(simulationId)) {
      if (b.status !== 'complete') {
        db.updateBranchStatus(b.id, 'complete');
      }
    }

    // Phase 3: Decision brief
    const finalBranches = db.getBranches(simulationId);
    const allSteps: Record<string, TimelineStep[]> = {};
    for (const branch of finalBranches) {
      // Reconstruct full timeline: parent steps + own steps
      const ownSteps = db.getTimelineSteps(branch.id);
      if (branch.parent_branch_id && branch.fork_step > 0) {
        const parentSteps = db.getTimelineSteps(branch.parent_branch_id)
          .filter(s => s.step_number <= branch.fork_step);
        allSteps[branch.id] = [...parentSteps, ...ownSteps];
      } else {
        allSteps[branch.id] = ownSteps;
      }
    }

    const briefRaw = await callLLM(buildDecisionBriefPrompt(
      scenario.decision_description,
      scenario.context,
      agents,
      finalBranches.map(b => ({
        id: b.id,
        name: b.name,
        triggeringAction: b.triggering_action,
        parentName: b.parent_branch_id
          ? finalBranches.find(fb => fb.id === b.parent_branch_id)?.name || null
          : null,
        forkStep: b.fork_step,
      })),
      allSteps
    ), 8192);

    const brief = parseLLMJson<DecisionBrief>(briefRaw);
    db.setDecisionBrief(simulationId, brief);

    db.updateSimulationStatus(simulationId, 'complete');
    emit(simulationId, {
      type: 'simulation_complete',
      simulation_id: simulationId,
      brief,
    });

  } catch (err: any) {
    console.error('Simulation failed:', err);
    db.updateSimulationStatus(simulationId, 'error');
    emit(simulationId, {
      type: 'simulation_error',
      simulation_id: simulationId,
      error: err.message,
    });
  }
}

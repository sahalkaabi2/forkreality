// FORKREALITY — Core Types
// Every type used across the system lives here.

// ─── Agent Personality ───────────────────────────────────────────
export interface AgentPersonality {
  openness: number;          // 0-10
  conscientiousness: number; // 0-10
  agreeableness: number;     // 0-10
  neuroticism: number;       // 0-10
  assertiveness: number;     // 0-10
}

export type CommunicationStyle = 'direct' | 'indirect' | 'passive-aggressive' | 'avoidant';
export type EmotionalTrajectory = 'improving' | 'stable' | 'deteriorating';
export type EventType = 'structural' | 'emergent' | 'noise';
export type EventSeverity = 'minor' | 'significant' | 'major';
export type SimulationStatus = 'pending' | 'analyzing' | 'running' | 'complete' | 'error';
export type BranchStatus = 'pending' | 'waiting' | 'running' | 'complete' | 'error';
export type Granularity = 'weekly' | 'biweekly' | 'monthly';

// ─── Agent State (changes per step per branch) ──────────────────
export interface AgentState {
  trust_level: number;                // 0-10
  emotional_state: string;            // specific, not generic
  emotional_trajectory: EmotionalTrajectory;
  beliefs: {
    about_situation: string;
    about_user: string;
    about_what_happens_next: string;
  };
  memory: string[];                   // ordered list of experienced events
  internal_reasoning: string;         // what they're thinking but not saying
  relationship_weight: number;        // 0-10, how much they matter to user now
}

// ─── Agent Definition (static per simulation, AI-generated) ─────
export interface AgentDefinition {
  id: string;
  simulation_id: string;
  name: string;
  role: string;
  personality: AgentPersonality;
  communication_style: CommunicationStyle;
  core_motivation: string;
  core_fear: string;
  history_summary: string;
  power_dynamic: string;
  triggered_events: string[];
  initial_state: AgentState;
}

// ─── Events ─────────────────────────────────────────────────────
export interface SimEvent {
  id: string;
  type: EventType;
  description: string;
  triggered_by: string;
  affects: string[];
  severity: EventSeverity;
}

// ─── Timeline Step ──────────────────────────────────────────────
export interface TimelineStep {
  id: string;
  branch_id: string;
  step_number: number;
  week_label: string;
  structural_events: SimEvent[];
  emergent_events: SimEvent[];
  noise_event: SimEvent | null;
  agent_snapshots: Record<string, AgentState>;
  step_summary: string;
  relationship_map: Record<string, Record<string, number>>;
}

// ─── Branch (tree-structured, grows organically) ────────────────
export interface Branch {
  id: string;
  simulation_id: string;
  name: string;
  triggering_action: string;
  parent_branch_id: string | null;
  fork_step: number;                  // 0 for trunk, >0 for organic forks
  current_step: number;
  total_steps: number;
  status: BranchStatus;
}

// ─── Decision Brief ─────────────────────────────────────────────
export interface DecisionBrief {
  divergence_moments: {
    step: number;
    branches: string[];
    description: string;
    why: string;
  }[];
  regret_map: Record<string, {
    likelihood: number;
    moment: string;
    feeling: string;
  }>;
  emotional_cost: Record<string, string>;
  robustness_ranking: string[];
  hidden_dynamics: string[];
  recommendation: {
    branch_name: string;
    reasoning: string;
  };
}

// ─── Simulation ─────────────────────────────────────────────────
export interface Simulation {
  id: string;
  created_at: string;
  status: SimulationStatus;
  scenario: SimulationScenario;
  analysis: InitialAnalysis | null;
  agents: AgentDefinition[];
  branches: Branch[];
  decision_brief: DecisionBrief | null;
}

// ─── Scenario (user provides only this) ─────────────────────────
export interface SimulationScenario {
  decision_description: string;
  context: string;
  time_horizon: string;
  granularity: Granularity;
}

// ─── AI-Generated Initial Analysis (no branches — just agents) ──
export interface InitialAnalysis {
  agents: {
    name: string;
    role: string;
    history: string;
    personality: AgentPersonality;
    communication_style: CommunicationStyle;
    core_motivation: string;
    core_fear: string;
    power_dynamic: string;
    triggered_events: string[];
    initial_state: AgentState;
  }[];
  initial_action: string;             // what the user actually does first
  noise_pool: string[];
}

// ─── Fork Evaluation (returned by fork evaluator after each step) ─
export interface ForkEvaluation {
  should_fork: boolean;
  reasoning: string;
  forks: {
    name: string;
    triggering_action: string;
    rationale: string;
  }[];
}

// ─── Noise Pool ─────────────────────────────────────────────────
export interface NoisePool {
  simulation_id: string;
  events: string[];
}

// ─── SSE Event types for real-time updates ──────────────────────
export type SSEEventType =
  | 'simulation_started'
  | 'init_complete'
  | 'step_complete'
  | 'branch_complete'
  | 'fork_discovered'
  | 'simulation_complete'
  | 'simulation_error';

export interface SSEEvent {
  type: SSEEventType;
  data: {
    simulation_id: string;
    branch_id?: string;
    branch?: Branch;
    step_number?: number;
    step?: TimelineStep;
    analysis?: InitialAnalysis;
    brief?: DecisionBrief;
    error?: string;
  };
}

// ─── Helpers ────────────────────────────────────────────────────

export function computeTotalSteps(timeHorizon: string, granularity: Granularity): number {
  const match = timeHorizon.match(/(\d+)\s*(month|year|week)/i);
  if (!match) return 26;
  const num = parseInt(match[1]);
  const unit = match[2].toLowerCase();
  let totalWeeks: number;
  if (unit.startsWith('year')) totalWeeks = num * 52;
  else if (unit.startsWith('month')) totalWeeks = Math.round(num * 4.33);
  else totalWeeks = num;

  switch (granularity) {
    case 'weekly': return totalWeeks;
    case 'biweekly': return Math.ceil(totalWeeks / 2);
    case 'monthly': return Math.ceil(totalWeeks / 4.33);
    default: return totalWeeks;
  }
}

export function stepToLabel(step: number, granularity: Granularity): string {
  switch (granularity) {
    case 'weekly': return `Week ${step}`;
    case 'biweekly': return `Week ${step * 2}`;
    case 'monthly': return `Month ${step}`;
    default: return `Step ${step}`;
  }
}

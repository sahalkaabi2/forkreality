// FORKREALITY — SQLite Database Layer
import Database from 'better-sqlite3';
import path from 'path';
import {
  Simulation, SimulationScenario, SimulationStatus, InitialAnalysis,
  AgentDefinition, Branch, BranchStatus, TimelineStep,
  DecisionBrief
} from '@/types';

const DB_PATH = path.join(process.cwd(), 'data', 'forkreality.db');

// Use globalThis to survive Next.js dev mode hot reloads — single DB connection
const globalForDb = globalThis as unknown as { __forkreality_db?: Database.Database };

function getDb(): Database.Database {
  if (!globalForDb.__forkreality_db) {
    globalForDb.__forkreality_db = new Database(DB_PATH);
    globalForDb.__forkreality_db.pragma('journal_mode = WAL');
    globalForDb.__forkreality_db.pragma('foreign_keys = ON');
    initSchema(globalForDb.__forkreality_db);
  }
  return globalForDb.__forkreality_db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS simulations (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      status TEXT NOT NULL DEFAULT 'pending',
      scenario TEXT NOT NULL,
      analysis TEXT,
      decision_brief TEXT,
      noise_pool TEXT
    );

    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      simulation_id TEXT NOT NULL REFERENCES simulations(id),
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      personality TEXT NOT NULL,
      communication_style TEXT NOT NULL,
      core_motivation TEXT NOT NULL,
      core_fear TEXT NOT NULL,
      history_summary TEXT NOT NULL,
      power_dynamic TEXT NOT NULL,
      triggered_events TEXT NOT NULL DEFAULT '[]',
      initial_state TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS branches (
      id TEXT PRIMARY KEY,
      simulation_id TEXT NOT NULL REFERENCES simulations(id),
      name TEXT NOT NULL,
      triggering_action TEXT NOT NULL,
      parent_branch_id TEXT,
      fork_step INTEGER NOT NULL DEFAULT 0,
      current_step INTEGER NOT NULL DEFAULT 0,
      total_steps INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
    );

    CREATE TABLE IF NOT EXISTS timeline_steps (
      id TEXT PRIMARY KEY,
      branch_id TEXT NOT NULL REFERENCES branches(id),
      step_number INTEGER NOT NULL,
      week_label TEXT NOT NULL,
      structural_events TEXT NOT NULL DEFAULT '[]',
      emergent_events TEXT NOT NULL DEFAULT '[]',
      noise_event TEXT,
      agent_snapshots TEXT NOT NULL DEFAULT '{}',
      step_summary TEXT NOT NULL DEFAULT '',
      relationship_map TEXT NOT NULL DEFAULT '{}',
      UNIQUE(branch_id, step_number)
    );

    CREATE INDEX IF NOT EXISTS idx_agents_sim ON agents(simulation_id);
    CREATE INDEX IF NOT EXISTS idx_branches_sim ON branches(simulation_id);
    CREATE INDEX IF NOT EXISTS idx_branches_parent ON branches(parent_branch_id);
    CREATE INDEX IF NOT EXISTS idx_steps_branch ON timeline_steps(branch_id, step_number);
  `);
}

// ─── Simulation CRUD ────────────────────────────────────────────

export function createSimulation(id: string, scenario: SimulationScenario): void {
  getDb().prepare(`INSERT INTO simulations (id, status, scenario) VALUES (?, 'pending', ?)`)
    .run(id, JSON.stringify(scenario));
}

export function getSimulation(id: string): Simulation | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM simulations WHERE id = ?').get(id) as any;
  if (!row) return null;

  const agents = getAgents(id);
  const branches = getBranches(id);

  return {
    id: row.id,
    created_at: row.created_at,
    status: row.status as SimulationStatus,
    scenario: JSON.parse(row.scenario),
    analysis: row.analysis ? JSON.parse(row.analysis) : null,
    agents,
    branches,
    decision_brief: row.decision_brief ? JSON.parse(row.decision_brief) : null,
  };
}

export function updateSimulationStatus(id: string, status: SimulationStatus): void {
  getDb().prepare('UPDATE simulations SET status = ? WHERE id = ?').run(status, id);
}

export function setAnalysis(id: string, analysis: InitialAnalysis): void {
  getDb().prepare('UPDATE simulations SET analysis = ? WHERE id = ?')
    .run(JSON.stringify(analysis), id);
}

export function setDecisionBrief(id: string, brief: DecisionBrief): void {
  getDb().prepare('UPDATE simulations SET decision_brief = ? WHERE id = ?')
    .run(JSON.stringify(brief), id);
}

export function setNoisePool(id: string, pool: string[]): void {
  getDb().prepare('UPDATE simulations SET noise_pool = ? WHERE id = ?')
    .run(JSON.stringify(pool), id);
}

export function getNoisePool(id: string): string[] {
  const row = getDb().prepare('SELECT noise_pool FROM simulations WHERE id = ?').get(id) as any;
  return row?.noise_pool ? JSON.parse(row.noise_pool) : [];
}

// ─── Agent CRUD ─────────────────────────────────────────────────

export function createAgent(agent: AgentDefinition): void {
  getDb().prepare(`
    INSERT INTO agents (id, simulation_id, name, role, personality, communication_style,
      core_motivation, core_fear, history_summary, power_dynamic, triggered_events, initial_state)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    agent.id, agent.simulation_id, agent.name, agent.role,
    JSON.stringify(agent.personality), agent.communication_style,
    agent.core_motivation, agent.core_fear, agent.history_summary,
    agent.power_dynamic, JSON.stringify(agent.triggered_events),
    JSON.stringify(agent.initial_state)
  );
}

export function getAgents(simulationId: string): AgentDefinition[] {
  const rows = getDb().prepare('SELECT * FROM agents WHERE simulation_id = ?').all(simulationId) as any[];
  return rows.map(row => ({
    id: row.id,
    simulation_id: row.simulation_id,
    name: row.name,
    role: row.role,
    personality: JSON.parse(row.personality),
    communication_style: row.communication_style,
    core_motivation: row.core_motivation,
    core_fear: row.core_fear,
    history_summary: row.history_summary,
    power_dynamic: row.power_dynamic,
    triggered_events: JSON.parse(row.triggered_events),
    initial_state: JSON.parse(row.initial_state),
  }));
}

// ─── Branch CRUD ────────────────────────────────────────────────

export function createBranch(branch: Branch): void {
  getDb().prepare(`
    INSERT INTO branches (id, simulation_id, name, triggering_action, parent_branch_id,
      fork_step, current_step, total_steps, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(branch.id, branch.simulation_id, branch.name, branch.triggering_action,
    branch.parent_branch_id, branch.fork_step, branch.current_step,
    branch.total_steps, branch.status);
}

export function getBranches(simulationId: string): Branch[] {
  const rows = getDb().prepare(
    'SELECT * FROM branches WHERE simulation_id = ? ORDER BY fork_step ASC, name ASC'
  ).all(simulationId) as any[];
  return rows.map(row => ({
    id: row.id,
    simulation_id: row.simulation_id,
    name: row.name,
    triggering_action: row.triggering_action,
    parent_branch_id: row.parent_branch_id || null,
    fork_step: row.fork_step,
    current_step: row.current_step,
    total_steps: row.total_steps,
    status: row.status as BranchStatus,
  }));
}

export function getChildBranches(parentBranchId: string): Branch[] {
  const rows = getDb().prepare(
    'SELECT * FROM branches WHERE parent_branch_id = ? ORDER BY fork_step ASC'
  ).all(parentBranchId) as any[];
  return rows.map(row => ({
    id: row.id,
    simulation_id: row.simulation_id,
    name: row.name,
    triggering_action: row.triggering_action,
    parent_branch_id: row.parent_branch_id || null,
    fork_step: row.fork_step,
    current_step: row.current_step,
    total_steps: row.total_steps,
    status: row.status as BranchStatus,
  }));
}

export function updateBranchStep(branchId: string, step: number): void {
  getDb().prepare('UPDATE branches SET current_step = ? WHERE id = ?').run(step, branchId);
}

export function updateBranchStatus(branchId: string, status: BranchStatus): void {
  getDb().prepare('UPDATE branches SET status = ? WHERE id = ?').run(status, branchId);
}

// ─── Timeline Step CRUD ─────────────────────────────────────────

export function createTimelineStep(step: TimelineStep): void {
  getDb().prepare(`
    INSERT INTO timeline_steps (id, branch_id, step_number, week_label,
      structural_events, emergent_events, noise_event, agent_snapshots,
      step_summary, relationship_map)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    step.id, step.branch_id, step.step_number, step.week_label,
    JSON.stringify(step.structural_events), JSON.stringify(step.emergent_events),
    step.noise_event ? JSON.stringify(step.noise_event) : null,
    JSON.stringify(step.agent_snapshots), step.step_summary,
    JSON.stringify(step.relationship_map)
  );
}

export function getTimelineSteps(branchId: string): TimelineStep[] {
  const rows = getDb().prepare(
    'SELECT * FROM timeline_steps WHERE branch_id = ? ORDER BY step_number'
  ).all(branchId) as any[];
  return rows.map(parseTimelineStepRow);
}

export function getTimelineStep(branchId: string, stepNumber: number): TimelineStep | null {
  const row = getDb().prepare(
    'SELECT * FROM timeline_steps WHERE branch_id = ? AND step_number = ?'
  ).get(branchId, stepNumber) as any;
  if (!row) return null;
  return parseTimelineStepRow(row);
}

function parseTimelineStepRow(row: any): TimelineStep {
  return {
    id: row.id,
    branch_id: row.branch_id,
    step_number: row.step_number,
    week_label: row.week_label,
    structural_events: JSON.parse(row.structural_events),
    emergent_events: JSON.parse(row.emergent_events),
    noise_event: row.noise_event ? JSON.parse(row.noise_event) : null,
    agent_snapshots: JSON.parse(row.agent_snapshots),
    step_summary: row.step_summary,
    relationship_map: JSON.parse(row.relationship_map),
  };
}

// ─── List all simulations ───────────────────────────────────────

export function listSimulations(): Pick<Simulation, 'id' | 'created_at' | 'status' | 'scenario'>[] {
  const rows = getDb().prepare(
    'SELECT id, created_at, status, scenario FROM simulations ORDER BY created_at DESC'
  ).all() as any[];
  return rows.map(row => ({
    id: row.id,
    created_at: row.created_at,
    status: row.status,
    scenario: JSON.parse(row.scenario),
  }));
}

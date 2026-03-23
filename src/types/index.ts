// FORKREALITY — Core Types
// Binary decision tree. Each node forks into two possible futures.

// ─── Input ──────────────────────────────────────────────────

export interface DecisionInput {
  decision: string;
  context: string;
  steps: number;             // steps forward to simulate (= tree depth)
}

// ─── Tree Node ──────────────────────────────────────────────

export interface TreeNode {
  id: string;
  label: string;             // short name, 2-5 words
  description: string;       // 1-2 sentences of what happens
  probability: number;       // 0.0-1.0, children always sum to parent
  children: TreeNode[];      // always 0 or 2 children
}

// ─── Leverage Analysis ──────────────────────────────────────

export interface LeveragePoint {
  node_path: string;         // e.g. "Leave → Get clients → Revenue grows"
  impact: string;            // how it shifts outcomes
  score: number;             // 1-10
  mechanism: string;         // the causal chain
}

export interface UpstreamAction {
  action: string;
  timing: string;
  why: string;
  priority: 'critical' | 'high' | 'medium';
}

export interface TreeAnalysis {
  leverage_points: LeveragePoint[];
  upstream_actions: UpstreamAction[];
  hidden_dynamics: string[];
  critical_unknowns: string[];
}

// ─── Fork (the central object) ──────────────────────────────

export type ForkStatus = 'generating' | 'analyzing' | 'complete' | 'error';

export interface Fork {
  id: string;
  created_at: string;
  status: ForkStatus;
  input: DecisionInput;
  tree: TreeNode | null;
  analysis: TreeAnalysis | null;
  error?: string;
}

// ─── SSE Events ─────────────────────────────────────────────

export type SSEEvent =
  | { type: 'tree_snapshot'; tree: TreeNode }
  | { type: 'node_expanded'; parent_id: string; children: TreeNode[] }
  | { type: 'status_changed'; status: ForkStatus }
  | { type: 'analysis_complete'; analysis: TreeAnalysis }
  | { type: 'error'; error: string }
  | { type: 'keepalive' };

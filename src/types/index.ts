// FORKREALITY — Core Types
// Binary decision tree. Each node forks into two possible futures.

// ─── Input ──────────────────────────────────────────────────

export interface DecisionInput {
  decision: string;
  context: string;
  steps: number;             // steps forward to simulate (= tree depth)
  enhanced?: boolean;        // enable grounded mode (LLM web search)
}

// ─── Tree Node ──────────────────────────────────────────────

export interface NodeMetadata {
  grounded: boolean;         // was research used for this node?
  sources?: string[];        // URLs supporting this branch
  base_rate_anchor?: string; // e.g. "anchored to 35% startup success rate"
}

export interface TreeNode {
  id: string;
  label: string;             // short name, 2-5 words
  description: string;       // 1-2 sentences of what happens
  probability: number;       // 0.0-1.0, children always sum to parent
  children: TreeNode[];      // always 0 or 2 children
  metadata?: NodeMetadata;   // present when enhanced mode used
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

// ─── Research (grounded mode) ────────────────────────────────

export interface ResearchContext {
  base_rates: { claim: string; value: string; source_url: string; relevance: string }[];
  domain_facts: { fact: string; source_url: string; relevance: string }[];
  precedents: { description: string; outcome: string; source_url: string }[];
  risk_factors: { factor: string; severity: 'high' | 'medium' | 'low'; source_url: string }[];
  current_events: { event: string; date: string; impact: string; source_url: string }[];
  sources: { url: string; title: string }[];
}

// ─── Verification ────────────────────────────────────────────

export interface VerificationResult {
  adjustments: {
    node_id: string;
    original_probability: number;
    adjusted_probability: number;
    reason: string;
    source_url: string;
  }[];
  flags: {
    node_id: string;
    issue: string;
    severity: 'warning' | 'critical';
  }[];
}

// ─── Fork (the central object) ──────────────────────────────

export type ForkStatus = 'researching' | 'generating' | 'verifying' | 'analyzing' | 'complete' | 'error';

export interface Fork {
  id: string;
  created_at: string;
  status: ForkStatus;
  input: DecisionInput;
  tree: TreeNode | null;
  analysis: TreeAnalysis | null;
  research: ResearchContext | null;
  error?: string;
}

// ─── SSE Events ─────────────────────────────────────────────

export type SSEEvent =
  | { type: 'tree_snapshot'; tree: TreeNode }
  | { type: 'node_expanded'; parent_id: string; children: TreeNode[] }
  | { type: 'status_changed'; status: ForkStatus }
  | { type: 'research_started' }
  | { type: 'research_complete'; summary: string }
  | { type: 'verification_started' }
  | { type: 'verification_complete'; adjustments_count: number }
  | { type: 'analysis_complete'; analysis: TreeAnalysis }
  | { type: 'error'; error: string }
  | { type: 'keepalive' };

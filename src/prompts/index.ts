// FORKREALITY — All LLM Prompts
// Node-by-node expansion + leverage analysis.

import { TreeNode } from '@/types';

// ─── System Prompt ──────────────────────────────────────────

export const SYSTEM_PROMPT = `You are a reality forking engine. You expand decision points into binary forks — exactly two possible futures at each step.

You think in probabilities and consequences. You assign realistic probabilities based on context.

CRITICAL RULES:
- Always generate EXACTLY 2 children. No more, no less.
- Children probabilities must sum to the parent's probability.
- Be specific, concrete, and grounded. Don't invent drama.
- Probabilities reflect real-world likelihood given the context.
- Labels: 2-5 words. Descriptions: 1-2 concrete sentences.

OUTPUT FORMAT: Always respond with valid JSON. No markdown, no code fences, no explanation outside the JSON.`;

// ─── Node Expansion (the core call — used every step) ───────

export function buildExpandPrompt(
  decision: string,
  context: string,
  node: TreeNode,
  pathFromRoot: TreeNode[]
): string {
  const isRoot = pathFromRoot.length <= 1;
  const pathStr = pathFromRoot
    .map((n, i) => `${'  '.repeat(i)}${i === 0 ? '' : '→ '}"${n.label}" (${Math.round(n.probability * 100)}%) — ${n.description}`)
    .join('\n');

  return `Expand this fork point into two possible futures.

THE DECISION: ${decision}
CONTEXT: ${context || 'None provided.'}

${pathFromRoot.length > 1 ? `PATH SO FAR:\n${pathStr}\n` : ''}CURRENT NODE TO EXPAND:
Label: "${node.label}"
Description: "${node.description}"
Probability: ${node.probability}

${isRoot
  ? 'This is the ROOT — the decision itself. Generate the two main CHOICES (e.g., "Stay" vs "Leave", "Accept" vs "Decline").'
  : 'Generate two possible OUTCOMES from this point. What are the two ways this could go?'}

Their probabilities must sum to ${node.probability}.

Respond with JSON:
{
  "children": [
    { "id": "a", "label": "<2-5 words>", "description": "<1-2 sentences>", "probability": <float> },
    { "id": "b", "label": "<2-5 words>", "description": "<1-2 sentences>", "probability": <float> }
  ]
}`;
}

// ─── Leverage Analysis (after tree is built) ────────────────

export function buildAnalysisPrompt(
  decision: string,
  context: string,
  tree: object
): string {
  return `Analyze this forked reality tree. Find the leverage points — the nodes where a small shift in probability creates the biggest downstream impact.

THE DECISION: ${decision}
CONTEXT: ${context || 'None provided.'}

THE TREE:
${JSON.stringify(tree, null, 2)}

Analyze:

1. LEVERAGE POINTS — Which fork points have the highest downstream impact? Where does a small action shift the biggest outcomes? Reference the specific path through the tree.

2. UPSTREAM ACTIONS — What should the user do RIGHT NOW, before the first fork collapses, to tilt probabilities in their favor? Be specific, actionable, timed.

3. HIDDEN DYNAMICS — What patterns does the tree reveal that the user probably hasn't considered?

4. CRITICAL UNKNOWNS — What information would most change the probability weights in this tree?

Respond with JSON:
{
  "leverage_points": [
    { "node_path": "<path through tree, e.g. 'Leave → Get clients → Revenue grows'>", "impact": "<how it shifts outcomes>", "score": <1-10>, "mechanism": "<the causal chain>" }
  ],
  "upstream_actions": [
    { "action": "<specific action>", "timing": "<when>", "why": "<expected effect on the tree>", "priority": "<critical|high|medium>" }
  ],
  "hidden_dynamics": ["<pattern 1>", "<pattern 2>"],
  "critical_unknowns": ["<unknown 1>", "<unknown 2>"]
}`;
}

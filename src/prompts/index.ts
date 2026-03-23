// FORKREALITY — All LLM Prompts
// Binary decision tree generation + leverage analysis.

// ─── System Prompt ──────────────────────────────────────────

export const SYSTEM_PROMPT = `You are a reality forking engine. You map decision points into binary trees of possible futures.

You think in probabilities and consequences. At every node, reality forks into exactly two paths. You assign realistic probabilities based on the context given.

CRITICAL RULES:
- Every non-leaf node has EXACTLY 2 children. No exceptions.
- Children probabilities must sum to 1.0 (within the parent's context).
- Be specific, concrete, and grounded. Don't invent drama.
- Probabilities should reflect real-world likelihood given the context.
- Labels are short: 2-5 words. Descriptions are 1-2 concrete sentences.
- The tree represents what COULD happen, not what SHOULD happen.

OUTPUT FORMAT: Always respond with valid JSON. No markdown, no code fences, no explanation outside the JSON.`;

// ─── Tree Generation ────────────────────────────────────────

export function buildTreePrompt(
  decision: string,
  context: string,
  steps: number
): string {
  const totalNodes = Math.pow(2, steps + 1) - 1;
  const leafNodes = Math.pow(2, steps);

  return `Generate a complete binary decision tree for this fork point.

THE DECISION: ${decision}
CONTEXT: ${context || 'None provided.'}
STEPS FORWARD: ${steps} (${totalNodes} total nodes, ${leafNodes} endpoints)

STRUCTURE:
- Step 0 (root): The decision point itself — where you stand right now
- Step 1: The two main choices (e.g., "Stay" vs "Leave")
- Step 2+: What happens next in each path — always a binary fork (succeed/fail, grow/stagnate, get clients/don't, etc.)
- Final step: The endpoint of each path — where each reality lands

Each step forward is one moment where reality forks. The further out, the more branches exist. Use the decision context to determine what timeframe each step represents.

PROBABILITY RULES:
- Root probability is 1.0
- At each fork, the two children's probabilities must sum to their parent's probability
- Be realistic. Don't default to 50/50 — use the context to weight the branches.

Generate the COMPLETE tree as nested JSON. Every non-leaf must have exactly 2 children. Leaves have an empty children array.

{
  "id": "root",
  "label": "<the decision in 2-5 words>",
  "description": "<1-2 sentences: the situation right now>",
  "probability": 1.0,
  "children": [
    {
      "id": "<unique-id>",
      "label": "<choice A in 2-5 words>",
      "description": "<what this choice means, 1-2 sentences>",
      "probability": <0.0-1.0>,
      "children": [
        {
          "id": "<unique-id>",
          "label": "<outcome in 2-5 words>",
          "description": "<what happens, 1-2 sentences>",
          "probability": <0.0-1.0>,
          "children": [...]
        },
        ...
      ]
    },
    {
      "id": "<unique-id>",
      "label": "<choice B in 2-5 words>",
      "description": "<what this choice means, 1-2 sentences>",
      "probability": <0.0-1.0>,
      "children": [...]
    }
  ]
}`;
}

// ─── Leverage Analysis ──────────────────────────────────────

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

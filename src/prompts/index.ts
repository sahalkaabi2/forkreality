// FORKREALITY — All LLM Prompts
// Node-by-node expansion + leverage analysis + research + verification.

import { TreeNode, ResearchContext } from '@/types';

// ─── System Prompts ─────────────────────────────────────────

export const SYSTEM_PROMPT = `You are a reality forking engine. You expand decision points into binary forks — exactly two possible futures at each step.

You think in probabilities and consequences. You assign realistic probabilities based on context.

CRITICAL RULES:
- Always generate EXACTLY 2 children. No more, no less.
- Children probabilities must sum to the parent's probability.
- Be specific, concrete, and grounded. Don't invent drama.
- Probabilities reflect real-world likelihood given the context.
- Labels: 2-5 words. Descriptions: 1-2 concrete sentences.

OUTPUT FORMAT: Always respond with valid JSON. No markdown, no code fences, no explanation outside the JSON.`;

export const SYSTEM_PROMPT_RESEARCH = `You are a research analyst preparing data for a decision analysis engine. Your job is to search the web and find real-world data relevant to a decision someone is facing.

Focus on:
- Quantitative data: statistics, base rates, percentages, market sizes, growth rates
- Historical precedents: similar decisions others have made and their documented outcomes
- Current conditions: recent news, market trends, regulatory changes
- Risk factors: common failure modes, documented risks, mitigation strategies

Be precise. Cite sources. Prefer recent data (last 2 years). When you find a statistic, note its source URL.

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

// ─── Research Prompt (grounded mode — Phase 0) ──────────────

export function buildResearchPrompt(
  decision: string,
  context: string
): string {
  return `Research this decision using web search. Find real-world data to calibrate predictions about possible outcomes.

THE DECISION: ${decision}
CONTEXT: ${context || 'None provided.'}

Search for and return:

1. BASE RATES — What percentage of people/companies in this situation succeed or fail? Find hard numbers with sources.

2. DOMAIN FACTS — Current market conditions, industry trends, relevant statistics that affect this decision.

3. PRECEDENTS — Similar decisions others have made and their documented outcomes. What happened?

4. RISK FACTORS — What commonly goes wrong? How severe is each risk? What mitigations exist?

5. CURRENT EVENTS — Recent news, policy changes, or market shifts that could affect this decision.

Respond with JSON:
{
  "base_rates": [
    { "claim": "<what the statistic measures>", "value": "<the number, e.g. 35%>", "source_url": "<URL>", "relevance": "<how this relates to the decision>" }
  ],
  "domain_facts": [
    { "fact": "<specific fact>", "source_url": "<URL>", "relevance": "<how it affects outcomes>" }
  ],
  "precedents": [
    { "description": "<what happened>", "outcome": "<the result>", "source_url": "<URL>" }
  ],
  "risk_factors": [
    { "factor": "<the risk>", "severity": "<high|medium|low>", "source_url": "<URL>" }
  ],
  "current_events": [
    { "event": "<what happened>", "date": "<when>", "impact": "<how it affects this decision>", "source_url": "<URL>" }
  ],
  "sources": [
    { "url": "<URL>", "title": "<page title>" }
  ]
}`;
}

// ─── Grounded Expansion Prompt (modified node expansion) ────

export function buildGroundedExpandPrompt(
  decision: string,
  context: string,
  node: TreeNode,
  pathFromRoot: TreeNode[],
  researchSnippet: string,
  siblingSummary: string | null
): string {
  const isRoot = pathFromRoot.length <= 1;
  const pathStr = pathFromRoot
    .map((n, i) => `${'  '.repeat(i)}${i === 0 ? '' : '→ '}"${n.label}" (${Math.round(n.probability * 100)}%) — ${n.description}`)
    .join('\n');

  return `Expand this fork point into two possible futures.

THE DECISION: ${decision}
CONTEXT: ${context || 'None provided.'}

REAL-WORLD DATA (calibrate your probabilities against these):
${researchSnippet}
${siblingSummary ? `\nSIBLING BRANCH: The alternative path is ${siblingSummary}\nYour outcomes should be logically consistent with this being the alternative timeline.\n` : ''}
CALIBRATION: Your probabilities MUST be consistent with the base rates above. If data says 35% succeed, don't assign 70% without a specific reason from the user's context.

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

// ─── Verification Prompt (grounded mode — Phase 2) ──────────

export function buildVerificationPrompt(
  tree: object,
  research: ResearchContext
): string {
  const researchSummary = [
    ...research.base_rates.map(b => `Base rate: ${b.claim} = ${b.value} (${b.source_url})`),
    ...research.domain_facts.map(d => `Fact: ${d.fact} (${d.source_url})`),
  ].join('\n');

  return `You are a fact-checker for a decision tree. Review the tree below and verify that probabilities are grounded in real-world data.

Search the web to fact-check the 3-5 most dubious claims or probability estimates in this tree.

THE TREE:
${JSON.stringify(tree, null, 2)}

RESEARCH USED DURING GENERATION:
${researchSummary}

For each dubious node:
1. Identify why the probability seems off (too high, too low, unsupported by data)
2. Search for evidence to verify or correct it
3. Suggest an adjusted probability with reasoning

Respond with JSON:
{
  "adjustments": [
    {
      "node_id": "<node id from tree>",
      "original_probability": <float>,
      "adjusted_probability": <float>,
      "reason": "<why the adjustment>",
      "source_url": "<URL supporting the adjustment>"
    }
  ],
  "flags": [
    {
      "node_id": "<node id>",
      "issue": "<description of concern>",
      "severity": "<warning|critical>"
    }
  ]
}`;
}

// ─── Grounded Analysis (modified analysis with research) ────

export function buildGroundedAnalysisPrompt(
  decision: string,
  context: string,
  tree: object,
  research: ResearchContext
): string {
  const researchSummary = [
    ...research.base_rates.map(b => `- Base rate: ${b.claim} = ${b.value}`),
    ...research.domain_facts.map(d => `- ${d.fact}`),
    ...research.current_events.map(e => `- ${e.event} (${e.date}): ${e.impact}`),
  ].slice(0, 10).join('\n');

  return `Analyze this forked reality tree. Find the leverage points — the nodes where a small shift in probability creates the biggest downstream impact.

THE DECISION: ${decision}
CONTEXT: ${context || 'None provided.'}

REAL-WORLD RESEARCH USED:
${researchSummary}
Sources: ${research.sources.map(s => s.url).join(', ')}

THE TREE:
${JSON.stringify(tree, null, 2)}

Analyze:

1. LEVERAGE POINTS — Which fork points have the highest downstream impact? Where does a small action shift the biggest outcomes? Reference the specific path through the tree. Ground your analysis in the research data above.

2. UPSTREAM ACTIONS — What should the user do RIGHT NOW, before the first fork collapses, to tilt probabilities in their favor? Be specific, actionable, timed. Cite relevant statistics where possible.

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

// FORKREALITY — All LLM Prompts
// No inline prompts anywhere. Every prompt lives here.

import { AgentDefinition, AgentState, SimEvent, TimelineStep, Granularity } from '@/types';

// ─── System Prompt (shared across all calls) ────────────────────

export const SYSTEM_PROMPT = `You are a human psychology simulation engine. You model how real people actually behave — not how they should behave. Real people are inconsistent, defensive, sometimes petty, often kind, frequently surprised by their own reactions. Your agents have genuine interiority. Their internal reasoning often differs from their external behavior. They hold contradictions. They change. They remember. Every state update must be caused by something that happened — never arbitrary. Specificity is everything. Vague psychological states are system failures.

CRITICAL RULES:
- Never use generic emotional states like "sad" or "happy." Always be specific: "disappointed and beginning to feel resentful" or "relieved but suspicious that relief won't last."
- Internal reasoning must reveal thoughts the person would never say aloud.
- Agent behavior must be causally linked to events. No unexplained shifts.
- People rarely change fast. Emotional trajectories shift over weeks, not days.
- People often say one thing and feel another. Model this gap explicitly.
- Agents remember. Past events color present reactions even when not mentioned.
- Power dynamics shape everything. Who has leverage affects every interaction.

OUTPUT FORMAT: Always respond with valid JSON. No markdown, no code fences, no explanation outside the JSON.`;

// ─── Initial Analysis (agents + initial action, NO branches) ────

export function buildInitialAnalysisPrompt(
  decision: string,
  context: string,
  timeHorizon: string,
  granularity: Granularity,
  totalSteps: number
): string {
  return `You are analyzing a life decision to prepare a timeline simulation.

THE DECISION:
${decision}

ADDITIONAL CONTEXT:
${context || 'None provided.'}

TIME HORIZON: ${timeHorizon} (${totalSteps} steps at ${granularity} intervals)

Your job:
1. Identify the people who matter in this situation (3-6 people)
2. Determine what the user ACTUALLY DOES as their first action
3. Generate plausible random disruptions

CRITICAL RULES:
- ONLY use people the user ACTUALLY MENTIONED or clearly implied. If the user said "my partner" or "my co-founder", use those. Give them realistic names.
- Do NOT create an agent for the user/protagonist. The user is the decision-maker — they don't need to be simulated. Only create agents for OTHER people who are affected by or involved in the decision.
- If the user gave very little context, use FEWER agents (3-4), not more. Do NOT invent elaborate workplace dramas, HR conflicts, or people that have no basis in what the user described.
- The initial_action must directly reflect the decision the user described — not an invented side plot.
- Stay grounded in what was actually said. If the user asks "should I quit my job to start a startup", the initial action is something like "You submit your resignation" or "You tell your manager you're leaving" — not an invented corporate conspiracy.
- Every agent must be someone the user would recognize from their own life based on what they described.

You are NOT generating branches or possible futures. The simulation will discover those organically. You are only setting the stage.

Respond with JSON:
{
  "agents": [
    {
      "name": "<realistic first name for this person>",
      "role": "<their role EXACTLY as the user described or clearly implied — e.g. 'partner', 'co-founder', 'manager'>",
      "history": "<2-3 sentences grounded in what the user told us, fill in plausible details but don't contradict the input>",
      "personality": {
        "openness": <0-10>,
        "conscientiousness": <0-10>,
        "agreeableness": <0-10>,
        "neuroticism": <0-10>,
        "assertiveness": <0-10>
      },
      "communication_style": "<direct|indirect|passive-aggressive|avoidant>",
      "core_motivation": "<what they most want — specific to this situation>",
      "core_fear": "<what they most want to avoid>",
      "power_dynamic": "<who holds leverage and why>",
      "triggered_events": ["<event types that disproportionately affect them>"],
      "initial_state": {
        "trust_level": <0-10>,
        "emotional_state": "<specific current emotion>",
        "emotional_trajectory": "<improving|stable|deteriorating>",
        "beliefs": {
          "about_situation": "<what they believe is true>",
          "about_user": "<what they believe the user is thinking>",
          "about_what_happens_next": "<what they expect>"
        },
        "memory": ["<key pre-decision events they remember>"],
        "internal_reasoning": "<private thoughts right now>",
        "relationship_weight": <0-10>
      }
    }
  ],
  "initial_action": "<What the user actually does first — directly tied to the decision they described. Be concrete and specific.>",
  "noise_pool": [
    "<10-12 plausible disruption events relevant to THIS specific situation>"
  ]
}`;
}

// ─── Fork Evaluator (THE MOST IMPORTANT PROMPT) ────────────────

export function buildForkEvaluatorPrompt(
  decision: string,
  branchName: string,
  triggeringAction: string,
  stepNumber: number,
  totalSteps: number,
  granularity: Granularity,
  stepSummary: string,
  stepEvents: SimEvent[],
  agentStates: Record<string, AgentState>,
  existingBranches: { name: string; summary: string }[],
  totalBranchCount: number,
  maxBranches: number
): string {
  const timeLabel = granularity === 'monthly' ? `Month ${stepNumber}` :
    granularity === 'biweekly' ? `Week ${stepNumber * 2}` : `Week ${stepNumber}`;

  const agentSummary = Object.entries(agentStates).map(([name, state]) => {
    return `  ${name}: ${state.emotional_state} | trust: ${state.trust_level}/10 | trajectory: ${state.emotional_trajectory} | thinking: "${state.internal_reasoning}"`;
  }).join('\n');

  const eventList = stepEvents.map(e =>
    `  [${e.severity}] ${e.description}`
  ).join('\n');

  return `You are a reality fork evaluator. You just witnessed ${timeLabel} unfold in the "${branchName}" timeline.

THE DECISION: ${decision}
BRANCH ACTION: ${triggeringAction}

WHAT JUST HAPPENED (${timeLabel}):
${stepSummary}

EVENTS:
${eventList}

AGENT STATES AFTER THIS STEP:
${agentSummary}

EXISTING BRANCHES IN THIS SIMULATION (${totalBranchCount}/${maxBranches}):
${existingBranches.map(b => `  - "${b.name}": ${b.summary}`).join('\n')}

REMAINING STEPS: ${totalSteps - stepNumber}

YOUR TASK: Decide if this moment contains a GENUINE FORK POINT — a place where reality could plausibly split into meaningfully different futures.

A fork point exists when:
- An agent is at a tipping point and could genuinely go two ways (e.g., trust just crossed a threshold — they could confront or withdraw)
- An event creates real uncertainty with 2-3 distinct outcomes
- A relationship dynamic could break in different directions
- A decision is forced and there are multiple realistic responses

A fork point does NOT exist when:
- Things are stable and progressing predictably
- The emotional shifts are gradual with no clear inflection
- A similar fork already exists in another branch
- There isn't enough remaining time for a fork to play out (need at least ${Math.max(3, Math.floor(totalSteps * 0.15))} steps)

MOST STEPS SHOULD NOT FORK. Only fork when something genuinely pivotal is happening.

${totalBranchCount >= maxBranches - 1 ? 'WARNING: We are near the branch limit. Only fork for truly critical moments.' : ''}

Respond with JSON:
{
  "should_fork": <true or false>,
  "reasoning": "<1-2 sentences explaining why or why not>",
  "forks": [
    {
      "name": "<evocative short name for the new reality, 2-4 words>",
      "triggering_action": "<what happens differently in this fork — specific>",
      "rationale": "<why this alternative is meaningfully different>"
    }
  ]
}

If should_fork is false, set forks to an empty array.
If should_fork is true, provide 2-3 fork alternatives. The CURRENT branch continues as-is — these forks are the ALTERNATIVE realities that split off from it.`;
}

// ─── Structural Event Generation ────────────────────────────────

export function buildStructuralEventPrompt(
  decision: string,
  context: string,
  branchName: string,
  triggeringAction: string,
  stepNumber: number,
  totalSteps: number,
  granularity: Granularity,
  previousEvents: SimEvent[],
  previousSummary: string,
  inheritedContext: string | null,
  recentTimeline: string[]
): string {
  const timeLabel = granularity === 'monthly' ? `Month ${stepNumber}` :
    granularity === 'biweekly' ? `Week ${stepNumber * 2}` : `Week ${stepNumber}`;
  const isFirstStep = stepNumber === 1 || !!inheritedContext;

  return `You are generating structural events for ${timeLabel} of a ${totalSteps}-step timeline simulation (${granularity} intervals).

THE DECISION: ${decision}
ADDITIONAL CONTEXT: ${context || 'None.'}

BRANCH: "${branchName}"
TRIGGERING ACTION: ${triggeringAction}
${inheritedContext ? `\nINHERITED FROM PARENT BRANCH:\n${inheritedContext}\nThis branch has just forked. The triggering action is happening NOW.\n` : ''}
${isFirstStep ? 'This is the FIRST STEP. Generate the immediate structural consequences.' : ''}

CURRENT STEP: ${stepNumber} of ${totalSteps}
${recentTimeline.length > 0 ? `STORY SO FAR (recent steps):\n${recentTimeline.map((s, i) => `  Step ${stepNumber - recentTimeline.length + i}: ${s}`).join('\n')}` : ''}
${previousEvents.length > 0 ? `LAST STEP'S EVENTS:\n${previousEvents.map(e => `- [${e.type}/${e.severity}] ${e.description}`).join('\n')}` : ''}

Generate 0-2 structural events. These are things that happen EXTERNALLY — deadlines, market changes, announcements, seasonal effects — regardless of agent choices.

CRITICAL: Do NOT repeat or rehash events from previous steps. Each step should introduce genuinely NEW developments. If a deadline was already set, don't set another one. If a restructuring was announced, don't announce another. The story must PROGRESS, not loop.

${isFirstStep ? 'For the first step, always generate at least 1 structural event.' : 'Many steps have NO structural events — the drama comes from agents, not from external forces. Return empty array if nothing genuinely new happens externally.'}

Respond with JSON:
{
  "events": [
    {
      "id": "<unique string>",
      "type": "structural",
      "description": "<specific, 1-2 sentences, genuinely new>",
      "triggered_by": "system",
      "affects": ["<agent names affected>"],
      "severity": "<minor|significant|major>"
    }
  ]
}`;
}

// ─── Agent Reaction (THE CORE CALL) ─────────────────────────────

export function buildAgentReactionPrompt(
  agent: AgentDefinition,
  currentState: AgentState,
  events: SimEvent[],
  branchName: string,
  triggeringAction: string,
  stepNumber: number,
  decision: string,
  allAgentNames: string[],
  granularity: Granularity,
  recentTimeline: string[]
): string {
  const timeLabel = granularity === 'monthly' ? `Month ${stepNumber}` :
    granularity === 'biweekly' ? `Week ${stepNumber * 2}` : `Week ${stepNumber}`;

  return `You are simulating ${agent.name}'s psychology for ${timeLabel} of the "${branchName}" timeline.

THE SCENARIO: ${decision}
THE ACTION IN THIS BRANCH: ${triggeringAction}
${recentTimeline.length > 0 ? `\nSTORY SO FAR:\n${recentTimeline.map((s, i) => `  Step ${stepNumber - recentTimeline.length + i}: ${s}`).join('\n')}` : ''}

WHO IS ${agent.name.toUpperCase()}:
- Role: ${agent.role}
- History: ${agent.history_summary}
- Personality: openness=${agent.personality.openness}, conscientiousness=${agent.personality.conscientiousness}, agreeableness=${agent.personality.agreeableness}, neuroticism=${agent.personality.neuroticism}, assertiveness=${agent.personality.assertiveness}
- Communication style: ${agent.communication_style}
- Core motivation: ${agent.core_motivation}
- Core fear: ${agent.core_fear}
- Power dynamic: ${agent.power_dynamic}

CURRENT STATE:
- Trust: ${currentState.trust_level}/10
- Emotional state: ${currentState.emotional_state}
- Trajectory: ${currentState.emotional_trajectory}
- Believes about situation: ${currentState.beliefs.about_situation}
- Believes about user: ${currentState.beliefs.about_user}
- Expects next: ${currentState.beliefs.about_what_happens_next}
- Private thoughts: ${currentState.internal_reasoning}

MEMORY:
${currentState.memory.map((m, i) => `${i + 1}. ${m}`).join('\n') || 'No events yet.'}

EVENTS TO REACT TO:
${events.map(e => `- [${e.type}/${e.severity}] ${e.description} (affects: ${e.affects.join(', ')})`).join('\n')}

ALL PEOPLE: ${allAgentNames.join(', ')}

Respond with JSON:
{
  "updated_state": {
    "trust_level": <0-10>,
    "emotional_state": "<specific, layered>",
    "emotional_trajectory": "<improving|stable|deteriorating>",
    "beliefs": {
      "about_situation": "<updated>",
      "about_user": "<updated>",
      "about_what_happens_next": "<what they now expect>"
    },
    "memory": [<full memory including new entries>],
    "internal_reasoning": "<private unvoiced thoughts. 2-4 sentences. Specific, surprising.>",
    "relationship_weight": <0-10>
  },
  "emergent_events": [
    {
      "id": "<unique>",
      "type": "emergent",
      "description": "<specific action, 1-2 sentences>",
      "triggered_by": "${agent.name}",
      "affects": ["<names affected>"],
      "severity": "<minor|significant|major>"
    }
  ],
  "relationship_changes": {
    "<other agent name>": <trust 0-10>
  }
}

0-2 emergent events. Only if this agent would realistically act.

CRITICAL: This agent's reaction must reflect PROGRESSION from their previous state. Do not repeat the same emotional beats or actions from earlier steps. If they confronted someone last step, they don't confront again — they deal with the aftermath. People evolve.`;
}

// ─── Step Summary ───────────────────────────────────────────────

export function buildStepSummaryPrompt(
  branchName: string,
  stepNumber: number,
  totalSteps: number,
  granularity: Granularity,
  allEvents: SimEvent[],
  agentStates: Record<string, AgentState>,
  agentNames: Record<string, string>
): string {
  const agentSummaries = Object.entries(agentStates).map(([id, state]) => {
    const name = agentNames[id] || id;
    return `- ${name}: ${state.emotional_state} (${state.emotional_trajectory})`;
  }).join('\n');

  const timeLabel = granularity === 'monthly' ? `Month ${stepNumber}` :
    granularity === 'biweekly' ? `Week ${stepNumber * 2}` : `Week ${stepNumber}`;

  return `Write a narrative summary for ${timeLabel} of the "${branchName}" timeline (${totalSteps} steps total).

EVENTS:
${allEvents.map(e => `- [${e.type}/${e.severity}] ${e.description}`).join('\n')}

AGENT STATES:
${agentSummaries}

Write exactly 2-3 sentences. Present tense. Specific. Emotionally textured.

Respond with JSON:
{
  "summary": "<2-3 sentences>"
}`;
}

// ─── Decision Brief ─────────────────────────────────────────────

export function buildDecisionBriefPrompt(
  decision: string,
  context: string,
  agents: AgentDefinition[],
  branches: { id: string; name: string; triggeringAction: string; parentName: string | null; forkStep: number }[],
  allSteps: Record<string, TimelineStep[]>
): string {
  const branchSummaries = branches.map(b => {
    const steps = allSteps[b.id] || [];
    const parentInfo = b.parentName ? ` (forks from "${b.parentName}" at step ${b.forkStep})` : ' (trunk)';
    return `
BRANCH "${b.name}"${parentInfo}:
Action: ${b.triggeringAction}
Timeline:
${steps.map(s => `  ${s.week_label}: ${s.step_summary}`).join('\n')}

Final agent states:
${steps.length > 0 ? Object.entries(steps[steps.length - 1].agent_snapshots).map(([name, state]) => {
  return `  ${name}: ${state.emotional_state} | Trust: ${state.trust_level}/10`;
}).join('\n') : 'No data.'}`;
  }).join('\n\n');

  return `You have run a complete timeline simulation where reality forked organically at decision points. Deliver the decision brief.

THE DECISION: ${decision}
CONTEXT: ${context || 'None.'}

AGENTS:
${agents.map(a => `- ${a.name} (${a.role}): motivation="${a.core_motivation}", fear="${a.core_fear}"`).join('\n')}

THE REALITY TREE:
${branchSummaries}

Respond with JSON:
{
  "divergence_moments": [
    {
      "step": <step number>,
      "branches": ["<branch names>"],
      "description": "<what happened>",
      "why": "<why this was a point of no return>"
    }
  ],
  "regret_map": {
    "<branch name>": {
      "likelihood": <0-10>,
      "moment": "<specific moment>",
      "feeling": "<specific feeling>"
    }
  },
  "emotional_cost": {
    "<branch name>": "<psychological toll>"
  },
  "robustness_ranking": ["<best>", "...", "<worst>"],
  "hidden_dynamics": ["<3-5 patterns the user didn't anticipate>"],
  "recommendation": {
    "branch_name": "<recommended branch>",
    "reasoning": "<3-5 sentences, no hedging>"
  }
}

No hedging. Deliver a verdict.`;
}

// ─── Noise Event ────────────────────────────────────────────────

export function buildNoiseEventPrompt(
  noisePool: string[],
  stepNumber: number,
  branchName: string,
  recentEvents: SimEvent[],
  agentNames: string[],
  granularity: Granularity
): string {
  const timeLabel = granularity === 'monthly' ? `Month ${stepNumber}` :
    granularity === 'biweekly' ? `Week ${stepNumber * 2}` : `Week ${stepNumber}`;

  return `Select and instantiate a noise event for ${timeLabel} of the "${branchName}" timeline.

NOISE POOL:
${noisePool.map((n, i) => `${i + 1}. ${n}`).join('\n')}

RECENT EVENTS:
${recentEvents.map(e => `- ${e.description}`).join('\n')}

AGENTS: ${agentNames.join(', ')}

Pick the most interesting and disruptive noise event for THIS moment. Make it specific.

Respond with JSON:
{
  "event": {
    "id": "<unique>",
    "type": "noise",
    "description": "<specific, 1-2 sentences>",
    "triggered_by": "system",
    "affects": ["<agent names>"],
    "severity": "<minor|significant|major>"
  },
  "pool_index": <index from pool>
}`;
}

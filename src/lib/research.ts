// FORKREALITY — Research Agent
// Gathers real-world data before tree expansion using LLM-native web search.

import { ResearchContext, TreeNode } from '@/types';
import { callLLMWithSearch, parseLLMJson } from './ai';
import { buildResearchPrompt } from '@/prompts';

// ─── Run the research phase ─────────────────────────────────

export async function runResearchPhase(
  forkId: string,
  decision: string,
  context: string,
  emit: (event: any) => void
): Promise<ResearchContext | null> {
  try {
    emit({ type: 'research_started' });

    const raw = await callLLMWithSearch(
      buildResearchPrompt(decision, context),
      4096
    );

    const research = parseLLMJson<ResearchContext>(raw);

    // Ensure all arrays exist (LLM might omit empty ones)
    research.base_rates = research.base_rates || [];
    research.domain_facts = research.domain_facts || [];
    research.precedents = research.precedents || [];
    research.risk_factors = research.risk_factors || [];
    research.current_events = research.current_events || [];
    research.sources = research.sources || [];

    emit({
      type: 'research_complete',
      summary: formatResearchSummary(research),
    });

    return research;
  } catch (err: any) {
    console.error('Research phase failed:', err.message);
    emit({
      type: 'research_complete',
      summary: 'Research unavailable — proceeding with AI predictions only.',
    });
    return null;
  }
}

// ─── Select relevant research for a specific node ───────────

export function selectRelevantResearch(
  research: ResearchContext,
  path: TreeNode[]
): string {
  // Build a keyword set from the node path
  const keywords = path
    .flatMap(n => [n.label, n.description])
    .join(' ')
    .toLowerCase()
    .split(/\s+/)
    .filter(w => w.length > 3);

  // Score each research item by keyword overlap with its relevance field
  type ScoredItem = { text: string; score: number };
  const scored: ScoredItem[] = [];

  for (const b of research.base_rates) {
    const score = scoreRelevance(keywords, `${b.claim} ${b.relevance}`);
    scored.push({ text: `Base rate: ${b.claim} = ${b.value} (${b.source_url})`, score });
  }
  for (const d of research.domain_facts) {
    const score = scoreRelevance(keywords, `${d.fact} ${d.relevance}`);
    scored.push({ text: `Fact: ${d.fact} (${d.source_url})`, score });
  }
  for (const p of research.precedents) {
    const score = scoreRelevance(keywords, `${p.description} ${p.outcome}`);
    scored.push({ text: `Precedent: ${p.description} → ${p.outcome}`, score });
  }
  for (const r of research.risk_factors) {
    const score = scoreRelevance(keywords, r.factor);
    scored.push({ text: `Risk (${r.severity}): ${r.factor}`, score });
  }
  for (const e of research.current_events) {
    const score = scoreRelevance(keywords, `${e.event} ${e.impact}`);
    scored.push({ text: `Current: ${e.event} — ${e.impact}`, score });
  }

  // Sort by relevance score, take top 5
  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 5);

  if (top.length === 0) return 'No specific research data available for this branch.';
  return top.map(item => `- ${item.text}`).join('\n');
}

// ─── Helpers ────────────────────────────────────────────────

function scoreRelevance(keywords: string[], text: string): number {
  const lower = text.toLowerCase();
  let score = 0;
  for (const kw of keywords) {
    if (lower.includes(kw)) score++;
  }
  return score;
}

function formatResearchSummary(research: ResearchContext): string {
  const parts: string[] = [];
  if (research.base_rates.length > 0) {
    parts.push(`${research.base_rates.length} base rate(s)`);
  }
  if (research.domain_facts.length > 0) {
    parts.push(`${research.domain_facts.length} domain fact(s)`);
  }
  if (research.precedents.length > 0) {
    parts.push(`${research.precedents.length} precedent(s)`);
  }
  if (research.risk_factors.length > 0) {
    parts.push(`${research.risk_factors.length} risk factor(s)`);
  }
  if (research.current_events.length > 0) {
    parts.push(`${research.current_events.length} current event(s)`);
  }
  if (parts.length === 0) return 'No research data found.';
  return `Found ${parts.join(', ')} from ${research.sources.length} source(s).`;
}

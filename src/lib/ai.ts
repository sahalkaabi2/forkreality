// FORKREALITY — AI Client
// Multi-provider LLM support. Provider controlled by env vars.

import { SYSTEM_PROMPT, SYSTEM_PROMPT_RESEARCH } from '@/prompts';

const AI_PROVIDER = (process.env.AI_PROVIDER || 'anthropic').toLowerCase();
const AI_MODEL = process.env.AI_MODEL || 'claude-sonnet-4-20250514';
const AI_API_KEY = process.env.AI_API_KEY || process.env.ANTHROPIC_API_KEY || '';
const AI_BASE_URL = process.env.AI_BASE_URL;

if (!AI_API_KEY) {
  console.warn('FORKREALITY: No AI_API_KEY (or ANTHROPIC_API_KEY) set in .env.local');
}

// ─── Providers that support native web search ───────────────

const SEARCH_PROVIDERS = new Set(['anthropic', 'openai', 'google', 'xai']);

export function supportsSearch(): boolean {
  return SEARCH_PROVIDERS.has(AI_PROVIDER);
}

// ─── Anthropic ──────────────────────────────────────────────

async function callAnthropic(prompt: string, maxTokens: number): Promise<string> {
  const Anthropic = (await import('@anthropic-ai/sdk')).default;
  const client = new Anthropic({ apiKey: AI_API_KEY });
  const response = await client.messages.create({
    model: AI_MODEL,
    max_tokens: maxTokens,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: prompt }],
  });
  const block = response.content[0];
  if (block.type !== 'text') throw new Error('Unexpected response type from LLM');
  return block.text;
}

async function callAnthropicWithSearch(prompt: string, maxTokens: number): Promise<string> {
  const Anthropic = (await import('@anthropic-ai/sdk')).default;
  const client = new Anthropic({ apiKey: AI_API_KEY });
  const response = await client.messages.create({
    model: AI_MODEL,
    max_tokens: maxTokens,
    system: SYSTEM_PROMPT_RESEARCH,
    messages: [{ role: 'user', content: prompt }],
    tools: [{
      type: 'web_search_20250305' as const,
      name: 'web_search',
      max_uses: 5,
    } as any],  // eslint-disable-line @typescript-eslint/no-explicit-any
  });
  // Search responses have multiple content blocks — extract all text blocks
  return response.content
    .filter((block: any) => block.type === 'text')
    .map((block: any) => block.text)
    .join('\n');
}

// ─── OpenAI-compatible (OpenAI, DeepSeek, Qwen, custom) ────

const OPENAI_BASE_URLS: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  deepseek: 'https://api.deepseek.com',
  qwen: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
  xai: 'https://api.x.ai/v1',
};

async function callOpenAICompatible(prompt: string, maxTokens: number): Promise<string> {
  const OpenAI = (await import('openai')).default;
  const baseURL = AI_BASE_URL || OPENAI_BASE_URLS[AI_PROVIDER] || 'https://api.openai.com/v1';
  const client = new OpenAI({ apiKey: AI_API_KEY, baseURL });
  const response = await client.chat.completions.create({
    model: AI_MODEL,
    max_tokens: maxTokens,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: prompt },
    ],
  });
  return response.choices[0]?.message?.content || '';
}

async function callOpenAIWithSearch(prompt: string, maxTokens: number): Promise<string> {
  const OpenAI = (await import('openai')).default;
  const baseURL = AI_BASE_URL || OPENAI_BASE_URLS[AI_PROVIDER] || 'https://api.openai.com/v1';
  const client = new OpenAI({ apiKey: AI_API_KEY, baseURL });
  const response = await client.chat.completions.create({
    model: AI_MODEL,
    max_tokens: maxTokens,
    web_search_options: {},
    messages: [
      { role: 'system', content: SYSTEM_PROMPT_RESEARCH },
      { role: 'user', content: prompt },
    ],
  } as any);  // eslint-disable-line @typescript-eslint/no-explicit-any
  return (response as any).choices[0]?.message?.content || '';
}

async function callXAIWithSearch(prompt: string, maxTokens: number): Promise<string> {
  // xAI requires the Responses API for web search (Chat Completions search is deprecated)
  const baseURL = AI_BASE_URL || 'https://api.x.ai/v1';
  const response = await fetch(`${baseURL}/responses`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${AI_API_KEY}`,
    },
    body: JSON.stringify({
      model: AI_MODEL,
      instructions: SYSTEM_PROMPT_RESEARCH,
      input: prompt,
      tools: [{ type: 'web_search' }],
      max_output_tokens: maxTokens,
    }),
  });
  if (!response.ok) {
    const err = await response.text();
    throw new Error(`xAI API error (${response.status}): ${err}`);
  }
  const data = await response.json();
  // Responses API returns output array — extract text from message blocks
  if (data.output_text) return data.output_text;
  if (Array.isArray(data.output)) {
    return data.output
      .filter((b: any) => b.type === 'message')
      .flatMap((b: any) => b.content || [])
      .filter((c: any) => c.type === 'output_text')
      .map((c: any) => c.text)
      .join('\n');
  }
  return '';
}

// ─── Google Gemini ──────────────────────────────────────────

async function callGoogle(prompt: string, maxTokens: number): Promise<string> {
  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const genAI = new GoogleGenerativeAI(AI_API_KEY);
  const model = genAI.getGenerativeModel({
    model: AI_MODEL,
    systemInstruction: SYSTEM_PROMPT,
  });
  const result = await model.generateContent({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens: maxTokens },
  });
  return result.response.text();
}

async function callGoogleWithSearch(prompt: string, maxTokens: number): Promise<string> {
  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const genAI = new GoogleGenerativeAI(AI_API_KEY);
  const model = genAI.getGenerativeModel({
    model: AI_MODEL,
    systemInstruction: SYSTEM_PROMPT_RESEARCH,
  });
  const result = await model.generateContent({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens: maxTokens },
    tools: [{ googleSearch: {} } as any],  // eslint-disable-line @typescript-eslint/no-explicit-any
  });
  return result.response.text();
}

// ─── Router ─────────────────────────────────────────────────

const OPENAI_COMPATIBLE = new Set(['openai', 'deepseek', 'qwen', 'xai']);

export async function callLLM(prompt: string, maxTokens: number = 4096): Promise<string> {
  if (AI_PROVIDER === 'anthropic') return callAnthropic(prompt, maxTokens);
  if (AI_PROVIDER === 'google') return callGoogle(prompt, maxTokens);
  if (OPENAI_COMPATIBLE.has(AI_PROVIDER)) return callOpenAICompatible(prompt, maxTokens);
  return callOpenAICompatible(prompt, maxTokens);
}

export async function callLLMWithSearch(prompt: string, maxTokens: number = 4096): Promise<string> {
  if (AI_PROVIDER === 'anthropic') return callAnthropicWithSearch(prompt, maxTokens);
  if (AI_PROVIDER === 'google') return callGoogleWithSearch(prompt, maxTokens);
  if (AI_PROVIDER === 'openai') return callOpenAIWithSearch(prompt, maxTokens);
  if (AI_PROVIDER === 'xai') return callXAIWithSearch(prompt, maxTokens);
  // Providers without native search — fall back to regular call (uses training data)
  return callLLM(prompt, maxTokens);
}

// ─── JSON Parser ────────────────────────────────────────────

export function parseLLMJson<T>(raw: string): T {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
  }
  if (!cleaned.startsWith('{') && !cleaned.startsWith('[')) {
    const objMatch = cleaned.match(/(\{[\s\S]*\})\s*$/);
    const arrMatch = cleaned.match(/(\[[\s\S]*\])\s*$/);
    if (objMatch) cleaned = objMatch[1];
    else if (arrMatch) cleaned = arrMatch[1];
  }
  return JSON.parse(cleaned) as T;
}

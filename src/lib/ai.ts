// FORKREALITY — AI Client
// Multi-provider LLM support. Provider controlled by env vars.
// Includes dev logging: every call is captured with prompt/response/timing.

import { SYSTEM_PROMPT } from '@/prompts';

const AI_PROVIDER = (process.env.AI_PROVIDER || 'anthropic').toLowerCase();
const AI_MODEL = process.env.AI_MODEL || 'claude-sonnet-4-20250514';
const AI_API_KEY = process.env.AI_API_KEY || process.env.ANTHROPIC_API_KEY || '';
const AI_BASE_URL = process.env.AI_BASE_URL;

if (!AI_API_KEY) {
  console.warn('FORKREALITY: No AI_API_KEY (or ANTHROPIC_API_KEY) set in .env.local');
}

// ─── Dev Log ────────────────────────────────────────────────────

export interface AICallLog {
  id: number;
  timestamp: string;
  label: string;
  provider: string;
  model: string;
  prompt_length: number;
  prompt_preview: string;    // first 300 chars
  prompt_full: string;
  response_length: number;
  response_preview: string;  // first 500 chars
  response_full: string;
  duration_ms: number;
  max_tokens: number;
  error: string | null;
}

const globalForLog = globalThis as unknown as {
  __forkreality_ai_logs?: AICallLog[];
  __forkreality_ai_log_id?: number;
  __forkreality_ai_log_listeners?: ((log: AICallLog) => void)[];
};
if (!globalForLog.__forkreality_ai_logs) globalForLog.__forkreality_ai_logs = [];
if (!globalForLog.__forkreality_ai_log_id) globalForLog.__forkreality_ai_log_id = 0;
if (!globalForLog.__forkreality_ai_log_listeners) globalForLog.__forkreality_ai_log_listeners = [];

export function getAILogs(): AICallLog[] {
  return globalForLog.__forkreality_ai_logs!;
}

export function clearAILogs(): void {
  globalForLog.__forkreality_ai_logs!.length = 0;
  globalForLog.__forkreality_ai_log_id = 0;
}

export function subscribeAILogs(cb: (log: AICallLog) => void): () => void {
  globalForLog.__forkreality_ai_log_listeners!.push(cb);
  return () => {
    const idx = globalForLog.__forkreality_ai_log_listeners!.indexOf(cb);
    if (idx >= 0) globalForLog.__forkreality_ai_log_listeners!.splice(idx, 1);
  };
}

function logCall(log: AICallLog) {
  globalForLog.__forkreality_ai_logs!.push(log);
  // Keep last 200 logs
  if (globalForLog.__forkreality_ai_logs!.length > 200) {
    globalForLog.__forkreality_ai_logs!.shift();
  }
  for (const cb of globalForLog.__forkreality_ai_log_listeners!) cb(log);
}

// Detect call type from prompt content
function detectLabel(prompt: string): string {
  if (prompt.includes('prepare a timeline simulation')) return 'initial-analysis';
  if (prompt.includes('reality fork evaluator')) return 'fork-evaluator';
  if (prompt.includes('generating structural events')) return 'structural-events';
  if (prompt.includes('simulating') && prompt.includes('psychology')) {
    const match = prompt.match(/simulating (.+?)'s psychology/);
    return match ? `agent-reaction:${match[1]}` : 'agent-reaction';
  }
  if (prompt.includes('Write a narrative summary')) return 'step-summary';
  if (prompt.includes('decision brief')) return 'decision-brief';
  if (prompt.includes('noise event')) return 'noise-event';
  return 'unknown';
}

// ─── Anthropic ──────────────────────────────────────────────────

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

// ─── OpenAI-compatible (OpenAI, DeepSeek, Qwen, custom) ────────

const OPENAI_BASE_URLS: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  deepseek: 'https://api.deepseek.com',
  qwen: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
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

// ─── Google Gemini ──────────────────────────────────────────────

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

// ─── Router with logging ────────────────────────────────────────

const OPENAI_COMPATIBLE = new Set(['openai', 'deepseek', 'qwen']);

export async function callLLM(prompt: string, maxTokens: number = 4096): Promise<string> {
  const label = detectLabel(prompt);
  const start = Date.now();
  const logId = ++globalForLog.__forkreality_ai_log_id!;

  let response = '';
  let error: string | null = null;

  try {
    if (AI_PROVIDER === 'anthropic') response = await callAnthropic(prompt, maxTokens);
    else if (AI_PROVIDER === 'google') response = await callGoogle(prompt, maxTokens);
    else if (OPENAI_COMPATIBLE.has(AI_PROVIDER)) response = await callOpenAICompatible(prompt, maxTokens);
    else response = await callOpenAICompatible(prompt, maxTokens);
  } catch (err: any) {
    error = err.message || 'Unknown error';
    throw err;
  } finally {
    const duration = Date.now() - start;
    logCall({
      id: logId,
      timestamp: new Date().toISOString(),
      label,
      provider: AI_PROVIDER,
      model: AI_MODEL,
      prompt_length: prompt.length,
      prompt_preview: prompt.slice(0, 300),
      prompt_full: prompt,
      response_length: response.length,
      response_preview: response.slice(0, 500),
      response_full: response,
      duration_ms: duration,
      max_tokens: maxTokens,
      error,
    });
  }

  return response;
}

// ─── JSON Parser ────────────────────────────────────────────────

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

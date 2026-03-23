// FORKREALITY — AI Client
// Multi-provider LLM support. Provider controlled by env vars.

import { SYSTEM_PROMPT } from '@/prompts';

const AI_PROVIDER = (process.env.AI_PROVIDER || 'anthropic').toLowerCase();
const AI_MODEL = process.env.AI_MODEL || 'claude-sonnet-4-20250514';
const AI_API_KEY = process.env.AI_API_KEY || process.env.ANTHROPIC_API_KEY || '';
const AI_BASE_URL = process.env.AI_BASE_URL;

if (!AI_API_KEY) {
  console.warn('FORKREALITY: No AI_API_KEY (or ANTHROPIC_API_KEY) set in .env.local');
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

// ─── OpenAI-compatible (OpenAI, DeepSeek, Qwen, custom) ────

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

// ─── Router ─────────────────────────────────────────────────

const OPENAI_COMPATIBLE = new Set(['openai', 'deepseek', 'qwen']);

export async function callLLM(prompt: string, maxTokens: number = 4096): Promise<string> {
  if (AI_PROVIDER === 'anthropic') return callAnthropic(prompt, maxTokens);
  if (AI_PROVIDER === 'google') return callGoogle(prompt, maxTokens);
  if (OPENAI_COMPATIBLE.has(AI_PROVIDER)) return callOpenAICompatible(prompt, maxTokens);
  return callOpenAICompatible(prompt, maxTokens);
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

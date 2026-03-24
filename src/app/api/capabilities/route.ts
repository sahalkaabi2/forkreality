// GET: Report what capabilities are available (search support, provider info)

import { NextResponse } from 'next/server';

const AI_PROVIDER = (process.env.AI_PROVIDER || 'anthropic').toLowerCase();
const SEARCH_PROVIDERS = new Set(['anthropic', 'openai', 'google', 'xai']);

export async function GET() {
  return NextResponse.json({
    provider: AI_PROVIDER,
    search_supported: SEARCH_PROVIDERS.has(AI_PROVIDER),
    enhanced_available: SEARCH_PROVIDERS.has(AI_PROVIDER),
  });
}

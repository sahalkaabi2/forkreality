import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    provider: process.env.AI_PROVIDER || 'anthropic',
    model: process.env.AI_MODEL || 'claude-sonnet-4-20250514',
  });
}

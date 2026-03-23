// POST: Create a new fork
// GET: List all forks

import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuid } from 'uuid';
import * as db from '@/lib/db';
import { runFork } from '@/lib/engine';
import { DecisionInput } from '@/types';

export async function POST(request: NextRequest) {
  const body = await request.json() as { scenario: DecisionInput };
  const id = uuid();

  db.createFork(id, body.scenario);

  // Run fork generation in background
  runFork(id).catch(err => {
    console.error('Background fork failed:', err);
  });

  return NextResponse.json({ id, status: 'generating' });
}

export async function GET() {
  const forks = db.listForks();
  return NextResponse.json(forks);
}

// POST: Create a new simulation
// GET: List all simulations

import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuid } from 'uuid';
import * as db from '@/lib/db';
import { runSimulation } from '@/lib/engine';
import { clearAILogs } from '@/lib/ai';
import { SimulationScenario } from '@/types';

export async function POST(request: NextRequest) {
  const body = await request.json() as { scenario: SimulationScenario };
  const id = uuid();

  clearAILogs();
  db.createSimulation(id, body.scenario);

  // Run simulation in background — don't await
  runSimulation(id).catch(err => {
    console.error('Background simulation failed:', err);
  });

  return NextResponse.json({ id, status: 'pending' });
}

export async function GET() {
  const simulations = db.listSimulations();
  return NextResponse.json(simulations);
}

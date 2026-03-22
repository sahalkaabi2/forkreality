import { NextResponse } from 'next/server';
import * as db from '@/lib/db';

export async function GET() {
  const sims = db.listSimulations();
  const result = sims.map(s => {
    const full = db.getSimulation(s.id);
    return {
      id: s.id,
      status: s.status,
      has_analysis: !!full?.analysis,
      num_agents: full?.agents?.length || 0,
      num_branches: full?.branches?.length || 0,
      branches: full?.branches?.map(b => ({
        name: b.name,
        status: b.status,
        current_step: b.current_step,
        fork_step: b.fork_step,
        total_steps: b.total_steps,
      })) || [],
    };
  });
  return NextResponse.json(result);
}

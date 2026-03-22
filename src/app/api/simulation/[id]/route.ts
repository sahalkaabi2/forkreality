// GET: Get full simulation state

import { NextRequest, NextResponse } from 'next/server';
import * as db from '@/lib/db';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const simulation = db.getSimulation(id);
  if (!simulation) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json(simulation);
}

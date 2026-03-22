// GET: Get all timeline steps for a branch

import { NextRequest, NextResponse } from 'next/server';
import * as db from '@/lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: simulationId } = await params;
  const branchId = request.nextUrl.searchParams.get('branch_id');

  if (!branchId) {
    return NextResponse.json({ error: 'branch_id required' }, { status: 400 });
  }

  const steps = db.getTimelineSteps(branchId);
  return NextResponse.json(steps);
}

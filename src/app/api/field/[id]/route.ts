// GET: Get full fork state

import { NextRequest, NextResponse } from 'next/server';
import * as db from '@/lib/db';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const fork = db.getFork(id);
  if (!fork) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json(fork);
}

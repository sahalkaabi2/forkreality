// POST: Expand a leaf node with 2 new children

import { NextRequest, NextResponse } from 'next/server';
import { expandLeaf } from '@/lib/engine';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: forkId } = await params;
  const { node_id } = await request.json() as { node_id: string };

  if (!node_id) {
    return NextResponse.json({ error: 'node_id is required' }, { status: 400 });
  }

  try {
    const children = await expandLeaf(forkId, node_id);
    return NextResponse.json({ children });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

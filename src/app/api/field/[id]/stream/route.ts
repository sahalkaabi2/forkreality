// GET: SSE stream for real-time fork updates
// Sends current tree snapshot on connect, then streams incremental updates.

import { NextRequest } from 'next/server';
import { subscribe } from '@/lib/engine';
import * as db from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: forkId } = await params;

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const send = (data: string) => {
        try {
          controller.enqueue(encoder.encode(`data: ${data}\n\n`));
        } catch {
          // Stream closed
        }
      };

      // Send current state so client catches up
      const fork = db.getFork(forkId);
      if (fork?.tree) {
        send(JSON.stringify({ type: 'tree_snapshot', tree: fork.tree }));
      }
      if (fork?.status) {
        send(JSON.stringify({ type: 'status_changed', status: fork.status }));
      }
      if (fork?.analysis) {
        send(JSON.stringify({ type: 'analysis_complete', analysis: fork.analysis }));
      }

      const keepalive = setInterval(() => {
        send(JSON.stringify({ type: 'keepalive' }));
      }, 15000);

      const unsubscribe = subscribe(forkId, (event) => {
        send(JSON.stringify(event));

        if (event.type === 'analysis_complete' || event.type === 'error') {
          clearInterval(keepalive);
          unsubscribe();
          try { controller.close(); } catch { /* already closed */ }
        }
      });

      _request.signal.addEventListener('abort', () => {
        clearInterval(keepalive);
        unsubscribe();
        try { controller.close(); } catch { /* already closed */ }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}

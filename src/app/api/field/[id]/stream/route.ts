// GET: SSE stream for real-time fork updates

import { NextRequest } from 'next/server';
import { subscribe } from '@/lib/engine';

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

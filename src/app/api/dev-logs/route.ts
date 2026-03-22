// GET: Fetch all AI call logs
// GET with ?stream=true: SSE stream of new logs

import { NextRequest } from 'next/server';
import { getAILogs, subscribeAILogs } from '@/lib/ai';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const stream = request.nextUrl.searchParams.get('stream');

  // SSE stream mode
  if (stream === 'true') {
    const readable = new ReadableStream({
      start(controller) {
        const encoder = new TextEncoder();
        const send = (data: string) => {
          try { controller.enqueue(encoder.encode(`data: ${data}\n\n`)); } catch { /* closed */ }
        };

        // Send existing logs first
        for (const log of getAILogs()) {
          send(JSON.stringify(log));
        }

        const keepalive = setInterval(() => send(JSON.stringify({ type: 'keepalive' })), 15000);

        const unsubscribe = subscribeAILogs((log) => {
          send(JSON.stringify(log));
        });

        request.signal.addEventListener('abort', () => {
          clearInterval(keepalive);
          unsubscribe();
          try { controller.close(); } catch { /* closed */ }
        });
      },
    });

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  }

  // Regular mode — return all logs
  return Response.json(getAILogs());
}

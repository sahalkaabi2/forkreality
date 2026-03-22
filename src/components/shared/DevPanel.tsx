'use client';

import { useState, useEffect, useRef } from 'react';

interface AICallLog {
  id: number;
  timestamp: string;
  label: string;
  provider: string;
  model: string;
  prompt_length: number;
  prompt_preview: string;
  prompt_full: string;
  response_length: number;
  response_preview: string;
  response_full: string;
  duration_ms: number;
  max_tokens: number;
  error: string | null;
}

const LABEL_COLORS: Record<string, string> = {
  'initial-analysis': '#8b5cf6',
  'fork-evaluator': '#f59e0b',
  'structural-events': '#555',
  'step-summary': '#10b981',
  'decision-brief': '#ec4899',
  'noise-event': '#f59e0b',
  'unknown': '#333',
};

function getLabelColor(label: string): string {
  if (label.startsWith('agent-reaction')) return '#3b82f6';
  return LABEL_COLORS[label] || '#555';
}

export default function DevPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [logs, setLogs] = useState<AICallLog[]>([]);
  const [selectedLog, setSelectedLog] = useState<AICallLog | null>(null);
  const [showTab, setShowTab] = useState<'prompt' | 'response'>('response');
  const [devInfo, setDevInfo] = useState({ provider: '', model: '' });
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/dev-info').then(r => r.json()).then(setDevInfo).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    // Reset client logs on reconnect
    setLogs([]);

    const es = new EventSource('/api/dev-logs?stream=true');
    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'keepalive') return;
        setLogs(prev => {
          // Dedupe by id
          if (prev.some(l => l.id === data.id)) return prev;
          return [...prev, data];
        });
      } catch { /* ignore */ }
    };
    return () => es.close();
  }, [isOpen]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (bottomRef.current && !selectedLog) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs.length, selectedLog]);

  // Toggle with keyboard shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'd' && e.metaKey && e.shiftKey) {
        e.preventDefault();
        setIsOpen(v => !v);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 z-[100] font-mono text-xs px-3 py-1.5 bg-[#101010] border border-[#1e1e1e] text-[#333] hover:text-[#888] hover:border-[#333] transition-colors rounded"
        title="Dev Panel (Cmd+Shift+D)"
      >
        DEV
      </button>
    );
  }

  const totalDuration = logs.reduce((sum, l) => sum + l.duration_ms, 0);
  const totalCalls = logs.length;
  const errorCount = logs.filter(l => l.error).length;

  return (
    <div className="fixed inset-0 z-[100] flex">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60" onClick={() => { setIsOpen(false); setSelectedLog(null); }} />

      {/* Panel */}
      <div className="relative ml-auto w-[700px] h-full bg-[#0a0a0a] border-l border-[#1e1e1e] flex flex-col animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#1e1e1e] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <span className="font-mono text-xs text-[#f59e0b] tracking-widest uppercase">Dev Panel</span>
            <span className="font-mono text-xs text-[#333]">
              {totalCalls} calls · {(totalDuration / 1000).toFixed(1)}s total
              {errorCount > 0 && <span className="text-[#ef4444] ml-2">{errorCount} errors</span>}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setLogs([]); setSelectedLog(null); }}
              className="font-mono text-xs text-[#333] hover:text-[#888] px-2 py-1"
            >
              clear
            </button>
            <button
              onClick={() => { setIsOpen(false); setSelectedLog(null); }}
              className="font-mono text-xs text-[#555] hover:text-[#eee] px-2 py-1"
            >
              close
            </button>
          </div>
        </div>

        {selectedLog ? (
          /* Detail view */
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="px-4 py-2 border-b border-[#1e1e1e] flex items-center gap-3 shrink-0">
              <button
                onClick={() => setSelectedLog(null)}
                className="font-mono text-xs text-[#555] hover:text-[#eee]"
              >
                &larr; back
              </button>
              <span
                className="font-mono text-xs px-1.5 py-0.5 border rounded"
                style={{ color: getLabelColor(selectedLog.label), borderColor: getLabelColor(selectedLog.label) }}
              >
                {selectedLog.label}
              </span>
              <span className="font-mono text-xs text-[#333]">
                {selectedLog.duration_ms}ms · {selectedLog.prompt_length} → {selectedLog.response_length} chars
              </span>
              {selectedLog.error && (
                <span className="font-mono text-xs text-[#ef4444]">ERROR: {selectedLog.error}</span>
              )}
            </div>

            {/* Tabs */}
            <div className="px-4 py-2 border-b border-[#1e1e1e] flex gap-4 shrink-0">
              <button
                onClick={() => setShowTab('prompt')}
                className={`font-mono text-xs ${showTab === 'prompt' ? 'text-[#eee]' : 'text-[#333] hover:text-[#888]'}`}
              >
                Prompt ({selectedLog.prompt_length} chars)
              </button>
              <button
                onClick={() => setShowTab('response')}
                className={`font-mono text-xs ${showTab === 'response' ? 'text-[#eee]' : 'text-[#333] hover:text-[#888]'}`}
              >
                Response ({selectedLog.response_length} chars)
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto p-4">
              <pre className="font-mono text-xs text-[#888] whitespace-pre-wrap break-words leading-relaxed">
                {showTab === 'prompt' ? selectedLog.prompt_full : selectedLog.response_full}
              </pre>
            </div>
          </div>
        ) : (
          /* Log list */
          <div className="flex-1 overflow-auto">
            {logs.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <span className="font-mono text-xs text-[#333]">No AI calls yet. Start a simulation.</span>
              </div>
            ) : (
              <div className="divide-y divide-[#1e1e1e]">
                {logs.map(log => (
                  <button
                    key={log.id}
                    onClick={() => setSelectedLog(log)}
                    className="w-full text-left px-4 py-3 hover:bg-[#111] transition-colors"
                  >
                    <div className="flex items-center gap-3 mb-1">
                      <span className="font-mono text-xs text-[#333] w-6 shrink-0 text-right">
                        #{log.id}
                      </span>
                      <span
                        className="font-mono text-xs px-1.5 py-0.5 border rounded shrink-0"
                        style={{ color: getLabelColor(log.label), borderColor: getLabelColor(log.label) }}
                      >
                        {log.label}
                      </span>
                      <span className="font-mono text-xs text-[#333]">
                        {log.duration_ms}ms
                      </span>
                      <span className="font-mono text-xs text-[#222] ml-auto">
                        {log.prompt_length}→{log.response_length}
                      </span>
                      {log.error && (
                        <span className="font-mono text-xs text-[#ef4444]">ERR</span>
                      )}
                    </div>
                    <p className="font-mono text-xs text-[#555] truncate pl-9">
                      {log.response_preview.slice(0, 120)}
                    </p>
                  </button>
                ))}
                <div ref={bottomRef} />
              </div>
            )}
          </div>
        )}

        {/* Footer stats */}
        <div className="px-4 py-2 border-t border-[#1e1e1e] flex gap-4 shrink-0">
          <span className="font-mono text-xs text-[#333]">
            {devInfo.provider || '...'} · {devInfo.model || '...'}
          </span>
        </div>
      </div>
    </div>
  );
}

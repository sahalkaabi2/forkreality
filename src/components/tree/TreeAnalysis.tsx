'use client';

import { TreeAnalysis as TreeAnalysisType } from '@/types';
import { motion } from 'framer-motion';

interface Props {
  analysis: TreeAnalysisType;
}

export default function TreeAnalysis({ analysis }: Props) {
  return (
    <div className="space-y-5">
      {/* Leverage Points */}
      {analysis.leverage_points?.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <div className="flex items-center gap-2 mb-3">
            <h2 className="font-mono text-[11px] text-[--color-accent] tracking-widest uppercase font-medium">
              Leverage Points
            </h2>
            <div className="flex-1 h-px bg-[--color-border-subtle]" />
          </div>
          <div className="space-y-2">
            {analysis.leverage_points
              .sort((a, b) => b.score - a.score)
              .map((lp, i) => (
                <div key={i} className="bg-[--color-surface] border border-[--color-border] rounded-lg p-3 card-glow">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <h3 className="font-serif text-[13px] text-[--color-text-primary] font-medium leading-tight">
                      {lp.node_path}
                    </h3>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="w-14 h-1 bg-[--color-border-subtle] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[--color-accent]"
                          style={{ width: `${lp.score * 10}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-[--color-accent]">{lp.score}</span>
                    </div>
                  </div>
                  <p className="font-serif text-[12px] text-[--color-text-secondary] leading-relaxed">{lp.impact}</p>
                  <p className="font-serif text-[11px] text-[--color-text-tertiary] mt-1 leading-relaxed">{lp.mechanism}</p>
                </div>
              ))}
          </div>
        </motion.section>
      )}

      {/* Upstream Actions */}
      {analysis.upstream_actions?.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <div className="flex items-center gap-2 mb-3">
            <h2 className="font-mono text-[11px] text-[--color-accent] tracking-widest uppercase font-medium">
              What To Do Now
            </h2>
            <div className="flex-1 h-px bg-[--color-border-subtle]" />
          </div>
          <div className="space-y-2">
            {analysis.upstream_actions.map((action, i) => (
              <div
                key={i}
                className={`bg-[--color-surface] border rounded-lg p-3 card-glow ${
                  action.priority === 'critical' ? 'border-[--color-danger]/25' :
                  action.priority === 'high' ? 'border-[--color-warning]/25' :
                  'border-[--color-border]'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <div className="flex items-start gap-2">
                    <span className={`font-mono text-xs font-medium mt-0.5 ${
                      action.priority === 'critical' ? 'text-[--color-danger]' :
                      action.priority === 'high' ? 'text-[--color-warning]' :
                      'text-[--color-info]'
                    }`}>
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <h3 className="font-serif text-[13px] text-[--color-text-primary] font-medium leading-tight">{action.action}</h3>
                  </div>
                  <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded-md shrink-0 ${
                    action.priority === 'critical' ? 'bg-[--color-danger]/10 text-[--color-danger]' :
                    action.priority === 'high' ? 'bg-[--color-warning]/10 text-[--color-warning]' :
                    'bg-[--color-info]/10 text-[--color-info]'
                  }`}>
                    {action.priority}
                  </span>
                </div>
                <p className="font-serif text-[12px] text-[--color-text-secondary] ml-6 leading-relaxed">{action.why}</p>
                <div className="mt-1.5 ml-6 font-mono text-[10px] text-[--color-text-tertiary]">
                  {action.timing}
                </div>
              </div>
            ))}
          </div>
        </motion.section>
      )}

      {/* Hidden Dynamics + Critical Unknowns */}
      {(analysis.hidden_dynamics?.length > 0 || analysis.critical_unknowns?.length > 0) && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="space-y-3"
        >
          {analysis.hidden_dynamics?.length > 0 && (
            <div className="bg-[--color-surface] border border-[--color-warning]/15 rounded-lg p-3">
              <h3 className="font-mono text-[10px] text-[--color-warning] tracking-widest uppercase mb-2">
                Hidden Dynamics
              </h3>
              <ul className="space-y-1.5">
                {analysis.hidden_dynamics.map((hd, i) => (
                  <li key={i} className="font-serif text-[12px] text-[--color-text-secondary] flex items-start gap-1.5 leading-relaxed">
                    <span className="text-[--color-warning] mt-0.5 shrink-0">&bull;</span>
                    <span>{hd}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {analysis.critical_unknowns?.length > 0 && (
            <div className="bg-[--color-surface] border border-[--color-danger]/15 rounded-lg p-3">
              <h3 className="font-mono text-[10px] text-[--color-danger] tracking-widest uppercase mb-2">
                Critical Unknowns
              </h3>
              <ul className="space-y-1.5">
                {analysis.critical_unknowns.map((cu, i) => (
                  <li key={i} className="font-serif text-[12px] text-[--color-text-secondary] flex items-start gap-1.5 leading-relaxed">
                    <span className="text-[--color-danger] mt-0.5 shrink-0">?</span>
                    <span>{cu}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </motion.section>
      )}
    </div>
  );
}

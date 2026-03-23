'use client';

import { TreeAnalysis as TreeAnalysisType } from '@/types';
import { motion } from 'framer-motion';

interface Props {
  analysis: TreeAnalysisType;
}

export default function TreeAnalysis({ analysis }: Props) {
  return (
    <div className="space-y-12">
      {/* Leverage Points */}
      {analysis.leverage_points.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <div className="flex items-center gap-3 mb-6">
            <h2 className="font-display text-2xl text-[--color-text-primary] font-light">
              Leverage Points
            </h2>
            <div className="flex-1 h-px bg-[--color-border-subtle]" />
            <span className="font-mono text-[11px] text-[--color-accent]">
              where small shifts create big impact
            </span>
          </div>
          <div className="space-y-3">
            {analysis.leverage_points
              .sort((a, b) => b.score - a.score)
              .map((lp, i) => (
                <div key={i} className="bg-[--color-surface] border border-[--color-border] rounded-xl p-5 card-glow">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <h3 className="font-serif text-base text-[--color-text-primary] font-medium">
                      {lp.node_path}
                    </h3>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="w-20 h-1.5 bg-[--color-border-subtle] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[--color-accent]"
                          style={{ width: `${lp.score * 10}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs text-[--color-accent]">{lp.score}/10</span>
                    </div>
                  </div>
                  <p className="font-serif text-sm text-[--color-text-secondary] leading-relaxed">{lp.impact}</p>
                  <p className="font-serif text-xs text-[--color-text-tertiary] mt-2 leading-relaxed">{lp.mechanism}</p>
                </div>
              ))}
          </div>
        </motion.section>
      )}

      {/* Upstream Actions */}
      {analysis.upstream_actions.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <div className="flex items-center gap-3 mb-6">
            <h2 className="font-display text-2xl text-[--color-text-primary] font-light">
              What To Do Now
            </h2>
            <div className="flex-1 h-px bg-[--color-border-subtle]" />
            <span className="font-mono text-[11px] text-[--color-accent]">
              act before the fork collapses
            </span>
          </div>
          <div className="space-y-3">
            {analysis.upstream_actions.map((action, i) => (
              <div
                key={i}
                className={`bg-[--color-surface] border rounded-xl p-5 card-glow ${
                  action.priority === 'critical' ? 'border-[--color-danger]/25' :
                  action.priority === 'high' ? 'border-[--color-warning]/25' :
                  'border-[--color-border]'
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-start gap-3">
                    <span className={`font-mono text-sm font-medium mt-0.5 ${
                      action.priority === 'critical' ? 'text-[--color-danger]' :
                      action.priority === 'high' ? 'text-[--color-warning]' :
                      'text-[--color-info]'
                    }`}>
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <h3 className="font-serif text-base text-[--color-text-primary] font-medium">{action.action}</h3>
                  </div>
                  <span className={`font-mono text-[10px] px-2 py-0.5 rounded-md shrink-0 ${
                    action.priority === 'critical' ? 'bg-[--color-danger]/10 text-[--color-danger]' :
                    action.priority === 'high' ? 'bg-[--color-warning]/10 text-[--color-warning]' :
                    'bg-[--color-info]/10 text-[--color-info]'
                  }`}>
                    {action.priority}
                  </span>
                </div>
                <p className="font-serif text-sm text-[--color-text-secondary] ml-8 leading-relaxed">{action.why}</p>
                <div className="mt-3 ml-8 font-mono text-xs text-[--color-text-tertiary]">
                  {action.timing}
                </div>
              </div>
            ))}
          </div>
        </motion.section>
      )}

      {/* Hidden Dynamics + Critical Unknowns */}
      {(analysis.hidden_dynamics.length > 0 || analysis.critical_unknowns.length > 0) && (
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          {analysis.hidden_dynamics.length > 0 && (
            <div className="bg-[--color-surface] border border-[--color-warning]/15 rounded-xl p-5">
              <h3 className="font-mono text-[11px] text-[--color-warning] tracking-widest uppercase mb-3">
                Hidden Dynamics
              </h3>
              <ul className="space-y-2">
                {analysis.hidden_dynamics.map((hd, i) => (
                  <li key={i} className="font-serif text-sm text-[--color-text-secondary] flex items-start gap-2 leading-relaxed">
                    <span className="text-[--color-warning] mt-0.5 shrink-0">&bull;</span>
                    <span>{hd}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {analysis.critical_unknowns.length > 0 && (
            <div className="bg-[--color-surface] border border-[--color-danger]/15 rounded-xl p-5">
              <h3 className="font-mono text-[11px] text-[--color-danger] tracking-widest uppercase mb-3">
                Critical Unknowns
              </h3>
              <ul className="space-y-2">
                {analysis.critical_unknowns.map((cu, i) => (
                  <li key={i} className="font-serif text-sm text-[--color-text-secondary] flex items-start gap-2 leading-relaxed">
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

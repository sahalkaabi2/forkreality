'use client';

import { useSimulation, getBranchColor } from '@/lib/hooks';
import { Branch } from '@/types';

interface Props {
  simulationId: string;
  onBack: () => void;
}

export default function DecisionBriefScreen({ simulationId, onBack }: Props) {
  const { simulation } = useSimulation(simulationId);
  const brief = simulation?.decision_brief;
  const branches = simulation?.branches || [];

  if (!brief) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <span className="font-mono text-xs text-[#555]">
            Decision brief not yet available.
          </span>
          <br />
          <button
            onClick={onBack}
            className="font-mono text-xs text-[#555] hover:text-[#eee] mt-4"
          >
            &larr; Back to timeline
          </button>
        </div>
      </div>
    );
  }

  // Look up branches by name (brief now uses names, not ids)
  const getBranchByName = (name: string): Branch | undefined =>
    branches.find(b => b.name === name);
  const getBranchIndexByName = (name: string): number =>
    branches.findIndex(b => b.name === name);

  return (
    <div className="min-h-screen">
      {/* Header */}
      <div className="px-8 py-6 border-b border-[#1e1e1e]">
        <button
          onClick={onBack}
          className="font-mono text-xs text-[#555] hover:text-[#eee] mb-4 block"
        >
          &larr; Back to timeline
        </button>
        <span className="font-mono text-xs text-[#555] tracking-widest uppercase">
          Decision Brief
        </span>
      </div>

      <div className="max-w-4xl mx-auto px-8 py-12 space-y-16">
        {/* Divergence Moments */}
        <section>
          <h2 className="font-serif text-3xl font-light mb-6">
            {brief.divergence_moments.length === 1
              ? 'The Moment Everything Diverged'
              : 'The Moments Everything Diverged'}
          </h2>
          <div className="space-y-4">
            {brief.divergence_moments.map((dm, i) => (
              <div key={i} className="bg-[#101010] border border-[#1e1e1e] rounded-lg p-8">
                <div className="flex items-center gap-3 mb-3">
                  <span className="font-mono text-sm text-[#f59e0b]">
                    Step {dm.step}
                  </span>
                  {dm.branches.length > 0 && (
                    <div className="flex gap-1.5">
                      {dm.branches.map(name => {
                        const idx = getBranchIndexByName(name);
                        return idx >= 0 ? (
                          <div
                            key={name}
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: getBranchColor(idx) }}
                            title={name}
                          />
                        ) : null;
                      })}
                    </div>
                  )}
                </div>
                <p className="font-serif text-lg text-[#eee] leading-relaxed mb-4">
                  {dm.description}
                </p>
                <p className="font-serif text-sm text-[#888] leading-relaxed">
                  {dm.why}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Branch Comparison */}
        <section>
          <h2 className="font-mono text-xs text-[#555] tracking-widest uppercase mb-6">
            Reality Comparison
          </h2>
          <div className="grid gap-4" style={{
            gridTemplateColumns: `repeat(${Math.min(branches.length, 4)}, 1fr)`
          }}>
            {branches.map((branch, i) => {
              const color = getBranchColor(i);
              const emotionalCost = brief.emotional_cost[branch.name] || '';
              const regret = brief.regret_map[branch.name];
              const robustnessRank = brief.robustness_ranking.indexOf(branch.name) + 1;
              const isSubBranch = !!branch.parent_branch_id;

              return (
                <div key={branch.id} className="bg-[#101010] border border-[#1e1e1e] rounded-lg p-5">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                    <span className="font-serif font-semibold text-sm" style={{ color }}>
                      {branch.name}
                    </span>
                  </div>
                  {isSubBranch && (
                    <div className="font-mono text-xs text-[#333] mb-3">
                      sub-fork at step {branch.fork_step}
                    </div>
                  )}
                  <div className="space-y-4 mt-3">
                    {robustnessRank > 0 && (
                      <div>
                        <span className="font-mono text-xs text-[#333]">Robustness</span>
                        <div className="font-mono text-sm text-[#eee]">
                          #{robustnessRank} of {brief.robustness_ranking.length}
                        </div>
                      </div>
                    )}
                    {emotionalCost && (
                      <div>
                        <span className="font-mono text-xs text-[#333]">Emotional cost</span>
                        <p className="font-serif text-xs text-[#888] mt-1 leading-relaxed">
                          {emotionalCost}
                        </p>
                      </div>
                    )}
                    {regret && (
                      <div>
                        <span className="font-mono text-xs text-[#333]">Regret likelihood</span>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="flex-1 h-1 bg-[#1e1e1e] rounded">
                            <div
                              className="h-full rounded"
                              style={{
                                width: `${regret.likelihood * 10}%`,
                                backgroundColor: regret.likelihood > 6 ? '#ef4444' :
                                  regret.likelihood > 3 ? '#f59e0b' : '#10b981',
                              }}
                            />
                          </div>
                          <span className="font-mono text-xs text-[#555]">
                            {regret.likelihood}/10
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Regret Map */}
        <section>
          <h2 className="font-serif text-2xl font-light mb-8">
            The Regret Map
          </h2>
          <div className="space-y-8">
            {branches.map((branch, i) => {
              const regret = brief.regret_map[branch.name];
              if (!regret) return null;
              const color = getBranchColor(i);

              return (
                <div key={branch.id} className="border-l-2 pl-6 py-2" style={{ borderColor: color }}>
                  <span className="font-serif font-semibold text-lg" style={{ color }}>
                    {branch.name}
                  </span>
                  <p className="font-serif text-lg text-[#eee] leading-relaxed mt-3">
                    {regret.feeling}
                  </p>
                  <p className="font-serif text-sm text-[#555] mt-2">
                    The moment: {regret.moment}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Robustness Ranking */}
        <section>
          <h2 className="font-mono text-xs text-[#555] tracking-widest uppercase mb-6">
            Robustness Ranking
          </h2>
          <p className="font-serif text-sm text-[#888] mb-4">
            Which reality survived chaos best?
          </p>
          <div className="space-y-3">
            {brief.robustness_ranking.map((branchName, rank) => {
              const idx = getBranchIndexByName(branchName);
              const color = idx >= 0 ? getBranchColor(idx) : '#555';
              return (
                <div key={branchName} className="flex items-center gap-4">
                  <span className="font-mono text-2xl text-[#333] w-8">
                    {rank + 1}
                  </span>
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                  <span className="font-serif text-sm" style={{ color }}>
                    {branchName}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Hidden Dynamics */}
        <section>
          <h2 className="font-serif text-2xl font-light mb-6">
            What You Didn&apos;t See Coming
          </h2>
          <div className="grid grid-cols-1 gap-4">
            {brief.hidden_dynamics.map((dynamic, i) => (
              <div
                key={i}
                className="bg-[#101010] border border-[#1e1e1e] rounded-lg p-5"
              >
                <p className="font-serif text-sm text-[#ccc] leading-relaxed">
                  {dynamic}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* THE RECOMMENDATION */}
        <section className="border-t border-[#1e1e1e] pt-16 pb-8">
          <h2 className="font-mono text-xs text-[#555] tracking-widest uppercase mb-8">
            The Recommendation
          </h2>
          {(() => {
            const recName = brief.recommendation.branch_name;
            const recIdx = getBranchIndexByName(recName);
            const color = recIdx >= 0 ? getBranchColor(recIdx) : '#eee';
            return (
              <div>
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: color }} />
                  <span className="font-serif text-3xl font-semibold" style={{ color }}>
                    {recName}
                  </span>
                </div>
                <p className="font-serif text-lg text-[#ccc] leading-relaxed max-w-2xl">
                  {brief.recommendation.reasoning}
                </p>
              </div>
            );
          })()}
        </section>
      </div>
    </div>
  );
}

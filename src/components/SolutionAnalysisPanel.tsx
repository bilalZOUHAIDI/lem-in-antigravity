import React from 'react';
import { Info, Route, ShieldAlert } from 'lucide-react';
import type { SimulationResult } from '../types/lemin';

interface SolutionAnalysisPanelProps {
  simulation: SimulationResult;
  totalAnts: number;
  highlightedPathId: string | null;
  onSelectPath: (pathId: string | null) => void;
}

export const SolutionAnalysisPanel: React.FC<SolutionAnalysisPanelProps> = ({
  simulation,
  totalAnts,
  highlightedPathId,
  onSelectPath,
}) => {
  const { analysis } = simulation;

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Solution Analysis
        </h2>
        {highlightedPathId && (
          <button
            type="button"
            onClick={() => onSelectPath(null)}
            className="text-[11px] text-sky-400 hover:underline"
          >
            Clear highlight
          </button>
        )}
      </div>

      {analysis.totalTurns === 0 ? (
        <p className="mt-2.5 text-xs text-slate-400">
          No movement turns found in this input. Paste or upload a complete Go{' '}
          <code className="text-slate-200">lem-in</code> output to analyze paths and ant distribution.
        </p>
      ) : (
        <div className="mt-3 space-y-3 text-xs">
          {/* Summary */}
          <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5 text-slate-300 leading-relaxed">
            This solution executes{' '}
            <strong className="font-mono text-white">{analysis.totalTurns}</strong> turns with{' '}
            <strong className="font-mono text-white">{analysis.totalMovements}</strong> total
            movements across{' '}
            <strong className="font-mono text-sky-400">{analysis.pathsUsed.length}</strong>{' '}
            observed path{analysis.pathsUsed.length === 1 ? '' : 's'}.
          </div>

          {/* Paths Used & Distribution */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 font-medium text-slate-300">
              <Route className="h-3.5 w-3.5 text-sky-400" />
              Paths & Ant Distribution
            </div>
            <div className="space-y-1.5">
              {analysis.pathsUsed.map((path, idx) => {
                const pct = totalAnts > 0 ? Math.round((path.antCount / totalAnts) * 100) : 0;
                const isSelected = highlightedPathId === path.id;
                const displayNodes =
                  path.nodes.length > 6
                    ? `${path.nodes.slice(0, 3).join(' → ')} → … → ${path.nodes.slice(-2).join(' → ')}`
                    : path.nodes.join(' → ');

                return (
                  <button
                    key={path.id}
                    type="button"
                    onClick={() => onSelectPath(isSelected ? null : path.id)}
                    className={`w-full rounded-lg border p-2 text-left transition ${
                      isSelected
                        ? 'border-sky-500/60 bg-sky-500/10'
                        : 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-slate-200">
                        Path #{idx + 1} ({path.length} hops)
                      </span>
                      <span className="font-mono text-emerald-400">
                        {path.antCount} ant{path.antCount === 1 ? '' : 's'} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1 truncate font-mono text-[11px] text-slate-400">
                      {displayNodes}
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-sky-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Constraints Explanation */}
          <div className="space-y-2 rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5 text-[11px] text-slate-400 leading-relaxed">
            <div className="flex items-center gap-1.5 font-semibold text-slate-300">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
              Room & Tunnel Constraints
            </div>
            <p>
              <strong className="text-slate-200">Room capacity (1 ant):</strong> Every intermediate
              room can hold at most one ant at the end of a turn. Two ants cannot enter the same
              intermediate room simultaneously, though one ant may enter a room in the same turn
              another vacates it.
            </p>
            <p>
              <strong className="text-slate-200">Tunnel & bottleneck impact:</strong> Each tunnel
              supports one ant per turn. Shared intermediate rooms act as bottlenecks, forcing ants
              to either queue one turn apart (pipelining) or split across vertex-disjoint paths.
            </p>
            {analysis.bottleneckRooms.length > 0 && (
              <p>
                <strong className="text-slate-200">Most traversed rooms:</strong>{' '}
                {analysis.bottleneckRooms
                  .slice(0, 3)
                  .map((b) => `${b.room} (${b.visits})`)
                  .join(', ')}
                .
              </p>
            )}
          </div>

          {/* Honest optimality disclaimer */}
          <div className="flex items-start gap-2 rounded-lg border border-slate-800 bg-slate-900/60 p-2 text-[11px] text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>
              Optimality is not claimed unless independently verified by your Go solver or an
              exhaustive flow proof.
            </span>
          </div>
        </div>
      )}
    </section>
  );
};

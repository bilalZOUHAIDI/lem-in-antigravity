import React from 'react';
import { ArrowRight, Terminal } from 'lucide-react';
import type { TurnSnapshot } from '../types/lemin';

interface BottomTimelinePanelProps {
  snapshots: TurnSnapshot[];
  currentTurn: number;
  onSelectTurn: (turn: number) => void;
}

export const BottomTimelinePanel: React.FC<BottomTimelinePanelProps> = ({
  snapshots,
  currentTurn,
  onSelectTurn,
}) => {
  const totalTurns = Math.max(0, snapshots.length - 1);
  const currentSnap = snapshots[currentTurn];

  return (
    <div className="flex h-44 flex-col border-t border-slate-800 bg-slate-900/95">
      {/* Turn Timeline Strip */}
      <div className="flex items-center gap-2 border-b border-slate-800/80 px-4 py-1.5">
        <span className="shrink-0 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Turn Timeline
        </span>
        <div className="flex flex-1 items-center gap-1 overflow-x-auto py-0.5">
          {snapshots.map((snap) => {
            const active = snap.turnNumber === currentTurn;
            return (
              <button
                key={snap.turnNumber}
                type="button"
                onClick={() => onSelectTurn(snap.turnNumber)}
                className={`shrink-0 rounded px-2 py-0.5 font-mono text-[11px] transition ${
                  active
                    ? 'bg-emerald-500 font-bold text-slate-950'
                    : 'bg-slate-800/80 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
                }`}
              >
                T{snap.turnNumber}
              </button>
            );
          })}
        </div>
        <span className="shrink-0 font-mono text-[11px] text-slate-400">
          {currentSnap?.movements.length ?? 0} moves
        </span>
      </div>

      {/* Movement Log for Current Turn */}
      <div className="flex flex-1 flex-col overflow-hidden px-4 py-2">
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <Terminal className="h-3.5 w-3.5 text-sky-400" />
          <span>
            Movement Log — {currentTurn === 0 ? 'Initial State (Turn 0)' : `Turn ${currentTurn} / ${totalTurns}`}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto">
          {currentTurn === 0 ? (
            <div className="font-mono text-xs text-slate-500">
              All ants are positioned at ##start. Press Play or Next Turn to begin simulation.
            </div>
          ) : !currentSnap || currentSnap.movements.length === 0 ? (
            <div className="font-mono text-xs text-slate-500">No movements in this turn.</div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {currentSnap.movements.map((m) => (
                <div
                  key={`${currentTurn}-${m.antId}`}
                  className="flex items-center gap-1 rounded border border-slate-800 bg-slate-950/80 px-2 py-1 font-mono text-[11px]"
                >
                  <span className="font-bold text-yellow-300">L{m.antId}</span>
                  <span className="text-slate-400">{m.from}</span>
                  <ArrowRight className="h-3 w-3 text-sky-400" />
                  <span className="font-semibold text-emerald-300">{m.to}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

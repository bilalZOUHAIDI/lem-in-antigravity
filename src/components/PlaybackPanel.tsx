import React from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Gauge,
  Sparkles,
} from 'lucide-react';

interface PlaybackPanelProps {
  isPlaying: boolean;
  currentTurn: number;
  totalTurns: number;
  speed: number;
  antsDelivered: number;
  totalAnts: number;
  disabled: boolean;
  canSolve?: boolean;
  onSolveMap?: () => void;
  onTogglePlay: () => void;
  onPrevTurn: () => void;
  onNextTurn: () => void;
  onRestart: () => void;
  onSeekTurn: (turn: number) => void;
  onChangeSpeed: (speed: number) => void;
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2, 4, 8];

export const PlaybackPanel: React.FC<PlaybackPanelProps> = ({
  isPlaying,
  currentTurn,
  totalTurns,
  speed,
  antsDelivered,
  totalAnts,
  disabled,
  canSolve = false,
  onSolveMap,
  onTogglePlay,
  onPrevTurn,
  onNextTurn,
  onRestart,
  onSeekTurn,
  onChangeSpeed,
}) => {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Playback Controls
        </h2>
        <span className="font-mono text-xs text-slate-300">
          Turn <strong className="text-white">{currentTurn}</strong> / {totalTurns}
        </span>
      </div>

      {/* Main transport buttons */}
      <div className="mt-3 flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={onRestart}
          disabled={disabled || totalTurns === 0}
          title="Restart (Turn 0)"
          className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onPrevTurn}
          disabled={disabled || currentTurn <= 0}
          title="Previous turn"
          className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <SkipBack className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          disabled={disabled || totalTurns === 0}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
            isPlaying
              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
              : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
          }`}
        >
          {isPlaying ? (
            <>
              <Pause className="h-4 w-4 fill-current" />
              Pause
            </>
          ) : (
            <>
              <Play className="h-4 w-4 fill-current" />
              Play
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onNextTurn}
          disabled={disabled || currentTurn >= totalTurns}
          title="Next turn"
          className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <SkipForward className="h-4 w-4" />
        </button>
      </div>

      {/* Timeline slider */}
      <div className="mt-3">
        <input
          type="range"
          min={0}
          max={Math.max(0, totalTurns)}
          value={currentTurn}
          disabled={disabled || totalTurns === 0}
          onChange={(e) => onSeekTurn(Number(e.target.value))}
          className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
        />
      </div>

      {/* Helper note when map has no movement turns or has validation errors */}
      {disabled && (
        <div className="mt-2.5 rounded-lg border border-red-500/30 bg-red-950/40 px-2.5 py-1.5 text-[11px] text-red-300">
          Playback is disabled until validation errors are resolved.
        </div>
      )}
      {!disabled && totalTurns === 0 && (
        <div className="mt-2.5 flex flex-col gap-2 rounded-lg border border-sky-500/30 bg-sky-950/40 px-2.5 py-2 text-[11px] text-sky-200 leading-relaxed">
          <span>
            This file contains the farm map only (0 movement turns). Upload your Go{' '}
            <code className="text-sky-300">lem-in</code> output or compute a valid multi-path
            solution directly in the browser:
          </span>
          {canSolve && onSolveMap && (
            <button
              type="button"
              onClick={onSolveMap}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Solve Map
            </button>
          )}
        </div>
      )}

      {/* Speed & Delivered summary */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
        <div className="flex items-center gap-1.5">
          <Gauge className="h-3.5 w-3.5 text-slate-400" />
          <div className="flex items-center gap-1">
            {SPEED_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => onChangeSpeed(opt)}
                className={`rounded px-1.5 py-0.5 font-mono text-[11px] transition ${
                  speed === opt
                    ? 'bg-sky-500/20 font-semibold text-sky-300 ring-1 ring-sky-500/40'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                {opt}x
              </button>
            ))}
          </div>
        </div>

        <div className="font-mono text-[11px] text-slate-400">
          Delivered:{' '}
          <span className="font-semibold text-emerald-400">
            {antsDelivered}/{totalAnts}
          </span>
        </div>
      </div>
    </section>
  );
};

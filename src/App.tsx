import { useMemo, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { LEMIN_EXAMPLES } from './data/examples';
import { parseLemInInput } from './parser/leminParser';
import { validateLemIn } from './validation/leminValidator';
import { simulateLemIn } from './simulation/leminSimulator';
import { computeLiveStatistics } from './statistics/leminStats';
import { solveAntFarm } from './solver/leminSolver';
import { usePlayback } from './playback/usePlayback';
import { TopBar } from './components/TopBar';
import { ValidationBanner } from './components/ValidationBanner';
import { GraphCanvas } from './visualization/GraphCanvas';
import { PlaybackPanel } from './components/PlaybackPanel';
import { StatsPanel } from './components/StatsPanel';
import { SolutionAnalysisPanel } from './components/SolutionAnalysisPanel';
import { BottomTimelinePanel } from './components/BottomTimelinePanel';
import { PasteInputModal } from './components/PasteInputModal';

export function App() {
  const [rawInput, setRawInput] = useState<string>(LEMIN_EXAMPLES[0].content);
  const [sourceLabel, setSourceLabel] = useState<string>(LEMIN_EXAMPLES[0].name);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [highlightedPathId, setHighlightedPathId] = useState<string | null>(null);

  const parsed = useMemo(() => parseLemInInput(rawInput), [rawInput]);
  const validation = useMemo(() => validateLemIn(parsed), [parsed]);
  const simulation = useMemo(
    () => simulateLemIn(parsed.farm, parsed.turns),
    [parsed],
  );

  const playback = usePlayback(simulation.analysis.totalTurns);

  const liveStats = useMemo(
    () => computeLiveStatistics(parsed.farm, simulation, playback.currentTurn),
    [parsed.farm, simulation, playback.currentTurn],
  );

  const handleLoadText = (text: string, label: string) => {
    setRawInput(text);
    setSourceLabel(label);
    setHighlightedPathId(null);
  };

  const handleSolveMap = () => {
    const lines = solveAntFarm(parsed.farm);
    if (!lines || lines.length === 0) return;
    const trimmed = rawInput.trimEnd();
    setRawInput(`${trimmed}\n\n${lines.join('\n')}`);
    setSourceLabel((prev) =>
      prev.includes('(Solved)') ? prev : `${prev} (Solved)`,
    );
    setHighlightedPathId(null);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
        <TopBar
          onLoadText={handleLoadText}
          sourceLabel={sourceLabel}
          isValid={validation.valid}
          errorCount={validation.errors.length}
          warningCount={validation.warnings.length}
          hasMovements={parsed.hasMovements}
          onOpenPasteModal={() => setPasteModalOpen(true)}
        />

        <ValidationBanner validation={validation} />

        {/* Main Workspace: Graph + Right Sidebar */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* Left / Center: Interactive Graph + Bottom Timeline */}
          <div className="flex min-h-0 flex-1 flex-col">
            <main className="relative min-h-[320px] flex-1">
              {parsed.farm.roomList.length > 0 ? (
                <GraphCanvas
                  farm={parsed.farm}
                  simulation={simulation}
                  currentTurn={playback.currentTurn}
                  isPlaying={playback.isPlaying}
                  animRef={playback.animRef}
                  highlightedPathId={highlightedPathId}
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-500">
                  No valid rooms to display. Upload or paste a Lem-in file to begin.
                </div>
              )}
            </main>

            <BottomTimelinePanel
              snapshots={simulation.snapshots}
              currentTurn={playback.currentTurn}
              onSelectTurn={playback.seekTurn}
            />
          </div>

          {/* Right Sidebar: Playback, Statistics, Solution Analysis */}
          <aside className="flex w-full shrink-0 flex-col gap-3 overflow-y-auto border-t border-slate-800 bg-slate-950/90 p-3 lg:w-96 lg:border-t-0 lg:border-l">
            <PlaybackPanel
              isPlaying={playback.isPlaying}
              currentTurn={playback.currentTurn}
              totalTurns={simulation.analysis.totalTurns}
              speed={playback.speed}
              antsDelivered={liveStats.antsDelivered}
              totalAnts={liveStats.totalAnts}
              disabled={!validation.valid}
              canSolve={validation.valid && !parsed.hasMovements}
              onSolveMap={handleSolveMap}
              onTogglePlay={playback.togglePlay}
              onPrevTurn={playback.prevTurn}
              onNextTurn={playback.nextTurn}
              onRestart={playback.restart}
              onSeekTurn={playback.seekTurn}
              onChangeSpeed={playback.setSpeed}
            />

            <StatsPanel
              stats={liveStats}
              deliverySeries={simulation.deliverySeries}
            />

            <SolutionAnalysisPanel
              simulation={simulation}
              totalAnts={parsed.farm.totalAnts}
              highlightedPathId={highlightedPathId}
              onSelectPath={setHighlightedPathId}
            />
          </aside>
        </div>

        <PasteInputModal
          isOpen={pasteModalOpen}
          initialValue={rawInput}
          onClose={() => setPasteModalOpen(false)}
          onSubmit={(text) => handleLoadText(text, 'Pasted Input')}
        />
      </div>
    </MotionConfig>
  );
}

export default App;

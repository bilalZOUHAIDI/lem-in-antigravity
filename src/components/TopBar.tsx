import React, { useRef, useState } from 'react';
import { Bug, ChevronDown, ClipboardPaste, Upload, CheckCircle2, AlertTriangle } from 'lucide-react';
import { LEMIN_EXAMPLES, type LemInExample } from '../data/examples';

interface TopBarProps {
  onLoadText: (text: string, sourceLabel: string) => void;
  sourceLabel: string;
  isValid: boolean;
  errorCount: number;
  warningCount: number;
  hasMovements: boolean;
  onOpenPasteModal: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  onLoadText,
  sourceLabel,
  isValid,
  errorCount,
  warningCount,
  hasMovements,
  onOpenPasteModal,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [examplesOpen, setExamplesOpen] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onLoadText(text, file.name);
    e.target.value = '';
  };

  const handleSelectExample = (ex: LemInExample) => {
    setExamplesOpen(false);
    onLoadText(ex.content, ex.name);
  };

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/95 px-4 py-2.5 backdrop-blur">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
          <Bug className="h-4 w-4" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-mono text-sm font-bold tracking-wider text-white">
              LEM-IN VISUALIZER
            </h1>
            <span className="hidden rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300 sm:inline-block">
              {sourceLabel}
            </span>
          </div>
        </div>

        {/* Status badge */}
        <div className="hidden items-center gap-1.5 md:flex">
          {isValid ? (
            <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-400 ring-1 ring-emerald-500/25">
              <CheckCircle2 className="h-3 w-3" />
              {hasMovements ? 'Valid Solution' : 'Valid Map (No Turns)'}
            </span>
          ) : (
            <span className="flex items-center gap-1 rounded-full bg-red-500/10 px-2.5 py-0.5 text-xs font-medium text-red-400 ring-1 ring-red-500/25">
              <AlertTriangle className="h-3 w-3" />
              {errorCount} Error{errorCount === 1 ? '' : 's'}
            </span>
          )}
          {warningCount > 0 && (
            <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300 ring-1 ring-amber-500/25">
              {warningCount} Warning{warningCount === 1 ? '' : 's'}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.lemin,.out,.map,text/plain"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-750 hover:text-white"
        >
          <Upload className="h-3.5 w-3.5 text-sky-400" />
          Upload file
        </button>

        <button
          type="button"
          onClick={onOpenPasteModal}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-750 hover:text-white"
        >
          <ClipboardPaste className="h-3.5 w-3.5 text-emerald-400" />
          Paste input
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setExamplesOpen((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:text-white"
          >
            Load example
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {examplesOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setExamplesOpen(false)}
              />
              <div className="absolute right-0 z-50 mt-1.5 w-72 rounded-xl border border-slate-700 bg-slate-900 p-1.5 shadow-2xl">
                {LEMIN_EXAMPLES.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => handleSelectExample(ex)}
                    className="w-full rounded-lg px-3 py-2 text-left transition hover:bg-slate-800"
                  >
                    <div className="text-xs font-semibold text-slate-100">{ex.name}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{ex.description}</div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

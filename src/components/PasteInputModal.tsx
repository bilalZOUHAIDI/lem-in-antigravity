import React, { useState } from 'react';
import { X } from 'lucide-react';

interface PasteInputModalProps {
  isOpen: boolean;
  initialValue: string;
  onClose: () => void;
  onSubmit: (text: string) => void;
}

export const PasteInputModal: React.FC<PasteInputModalProps> = ({
  isOpen,
  initialValue,
  onClose,
  onSubmit,
}) => {
  const [text, setText] = useState(initialValue);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="flex w-full max-w-2xl flex-col rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Paste Lem-in Input or Go Program Output
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Supports standard map format with optional <code className="text-sky-300">L&lt;id&gt;-&lt;room&gt;</code> turn lines.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={14}
            spellCheck={false}
            placeholder={`3\n##start\nstart 0 0\nroomA 10 0\n##end\nend 20 0\nstart-roomA\nroomA-end\n\nL1-roomA\nL1-end L2-roomA`}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200 placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3">
          <span className="font-mono text-xs text-slate-500">
            {text.split('\n').length} lines
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSubmit(text);
                onClose();
              }}
              className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Parse & Visualize
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

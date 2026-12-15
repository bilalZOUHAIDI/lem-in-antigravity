import React, { useState } from 'react';
import { AlertCircle, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import type { ValidationResult } from '../types/lemin';

interface ValidationBannerProps {
  validation: ValidationResult;
}

export const ValidationBanner: React.FC<ValidationBannerProps> = ({ validation }) => {
  const [expanded, setExpanded] = useState(true);

  if (validation.errors.length === 0 && validation.warnings.length === 0) {
    return null;
  }

  const hasErrors = validation.errors.length > 0;

  return (
    <div
      className={`border-b px-4 py-2 text-xs ${
        hasErrors
          ? 'border-red-500/30 bg-red-950/60 text-red-200'
          : 'border-amber-500/30 bg-amber-950/50 text-amber-200'
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-medium">
          {hasErrors ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          )}
          <span>
            {hasErrors
              ? `Validation failed with ${validation.errors.length} error${validation.errors.length === 1 ? '' : 's'}`
              : `${validation.warnings.length} warning${validation.warnings.length === 1 ? '' : 's'}`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] hover:bg-white/10"
        >
          {expanded ? (
            <>
              Hide <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              Details <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>

      {expanded && (
        <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto font-mono text-[11px]">
          {validation.errors.slice(0, 20).map((err, idx) => (
            <li key={`err-${idx}`} className="text-red-300">
              • [{err.code}] {err.message}
            </li>
          ))}
          {validation.errors.length > 20 && (
            <li className="text-red-400">
              … and {validation.errors.length - 20} more errors.
            </li>
          )}
          {validation.warnings.slice(0, 10).map((warn, idx) => (
            <li key={`warn-${idx}`} className="text-amber-300">
              • [{warn.code}] {warn.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

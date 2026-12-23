import React, { useEffect, useRef } from 'react';
import { ChevronRight, ChevronLeft } from 'lucide-react';
import {
  PIECE_UNICODE,
  TIME_CONTROL_LABELS,
  getMaterialScore,
  groupMoveHistory,
} from '../lib/chessHelpers';
import type { CapturedPieces, TimeControl } from '../types/chess';

interface SidePanelProps {
  open: boolean;
  onToggle: () => void;
  moveSans: string[];
  captured: CapturedPieces;
  timeControl: TimeControl;
  canChangeTimeControl: boolean;
  onChangeTimeControl: (tc: TimeControl) => void;
  gameActive: boolean;
  onResign: () => void;
  onResetGame: () => void;
}

export const SidePanel: React.FC<SidePanelProps> = ({
  open,
  onToggle,
  moveSans,
  captured,
  timeControl,
  canChangeTimeControl,
  onChangeTimeControl,
  gameActive,
  onResign,
  onResetGame,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const rows = groupMoveHistory(moveSans);
  const material = getMaterialScore(captured);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [moveSans.length]);

  if (!open) {
    return (
      <button
        onClick={onToggle}
        className="fixed right-4 top-1/2 -translate-y-1/2 z-20 salon-surface rounded-sm px-2 py-4 text-stone hover:text-brass-soft transition-colors flex flex-col items-center gap-2.5"
        title="Open Scorebook"
        aria-label="Open Scorebook"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
        <span
          className="text-[9px] uppercase tracking-[0.26em] text-stone/90"
          style={{ writingMode: 'vertical-rl' }}
        >
          Ledger
        </span>
      </button>
    );
  }

  return (
    <aside className="fixed right-4 top-20 bottom-20 w-[252px] max-w-[calc(100vw-32px)] z-20 salon-surface rounded-sm flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-brass/15 flex items-center justify-between">
        <span className="font-serif text-base tracking-[0.12em] uppercase text-bone">
          Scorebook
        </span>
        <button
          onClick={onToggle}
          className="p-1 text-stone hover:text-bone transition-colors"
          aria-label="Collapse scorebook"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Captured Summary */}
      <div className="px-4 py-3 border-b border-brass/12 space-y-2.5">
        <div>
          <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.18em] text-stone mb-1">
            <span>White Captures</span>
            {material.diff > 0 && (
              <span className="font-mono text-brass-soft">+{material.diff}</span>
            )}
          </div>
          <div className="min-h-[18px] text-[15px] leading-tight text-stone flex flex-wrap gap-0.5">
            {captured.whiteCaptured.length > 0 ? (
              captured.whiteCaptured.map((t, i) => (
                <span key={i}>{PIECE_UNICODE.b[t]}</span>
              ))
            ) : (
              <span className="text-[10px] text-stone/40 font-serif italic">None</span>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.18em] text-stone mb-1">
            <span>Black Captures</span>
            {material.diff < 0 && (
              <span className="font-mono text-brass-soft">+{Math.abs(material.diff)}</span>
            )}
          </div>
          <div className="min-h-[18px] text-[15px] leading-tight text-bone/90 flex flex-wrap gap-0.5">
            {captured.blackCaptured.length > 0 ? (
              captured.blackCaptured.map((t, i) => (
                <span key={i}>{PIECE_UNICODE.w[t]}</span>
              ))
            ) : (
              <span className="text-[10px] text-stone/40 font-serif italic">None</span>
            )}
          </div>
        </div>
      </div>

      {/* Time Control */}
      <div className="px-4 py-2.5 border-b border-brass/12">
        <div className="text-[9px] uppercase tracking-[0.18em] text-stone mb-2">
          Cadence
        </div>
        <div className="grid grid-cols-4 gap-1">
          {([300, 600, 900, 0] as TimeControl[]).map((tc) => (
            <button
              key={tc}
              disabled={!canChangeTimeControl}
              onClick={() => onChangeTimeControl(tc)}
              className={`py-1 rounded-sm text-[10px] font-mono font-medium border transition-colors ${
                timeControl === tc
                  ? 'border-[#dfc594] bg-[#c9a96e] text-[#14100c]'
                  : 'border-brass/20 text-stone hover:text-bone disabled:opacity-40'
              }`}
              title={TIME_CONTROL_LABELS[tc]}
            >
              {tc === 0 ? '∞' : `${tc / 60}m`}
            </button>
          ))}
        </div>
      </div>

      {/* Move History */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto subtle-scroll px-3 py-2">
        {rows.length === 0 ? (
          <div className="h-full flex items-center justify-center font-serif italic text-sm text-stone/60">
            White to open the game.
          </div>
        ) : (
          <div className="font-mono text-[11px] divide-y divide-brass/[0.07]">
            {rows.map((row) => (
              <div
                key={row.moveNumber}
                className="grid grid-cols-[26px_1fr_1fr] items-center px-1.5 py-1.5"
              >
                <span className="text-stone/65 text-[10px] tabular-nums">{row.moveNumber}.</span>
                <span className="text-bone">{row.white ?? ''}</span>
                <span className="text-stone">{row.black ?? ''}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="p-3 border-t border-brass/15 flex gap-2">
        <button
          onClick={onResetGame}
          className="salon-btn flex-1 py-2 rounded-sm text-[10px] uppercase tracking-[0.16em]"
        >
          New
        </button>
        <button
          onClick={onResign}
          disabled={!gameActive}
          className="flex-1 py-2 rounded-sm border border-crimson/35 text-[#d98d90] hover:bg-crimson/15 disabled:opacity-30 text-[10px] uppercase tracking-[0.16em] transition-colors"
        >
          Resign
        </button>
      </div>
    </aside>
  );
};

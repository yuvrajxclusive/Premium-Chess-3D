import React from 'react';
import { RotateCcw } from 'lucide-react';
import type { GameOverState, GameMode } from '../types/chess';

interface GameOverModalProps {
  gameOver: GameOverState;
  gameMode: GameMode;
  rematchPending: boolean;
  opponentRequestedRematch: boolean;
  onRematch: () => void;
  onClose: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  gameOver,
  gameMode,
  rematchPending,
  opponentRequestedRematch,
  onRematch,
  onClose,
}) => {
  const isDraw = gameOver.winner === null;
  const title = isDraw
    ? 'Match Drawn'
    : `${gameOver.winner === 'w' ? 'White' : 'Black'} Victorious`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/74 backdrop-blur-sm p-4">
      <div className="salon-modal rounded-md p-8 max-w-sm w-full text-center relative">
        <div className="absolute inset-2 border border-brass/15 pointer-events-none rounded-sm" />

        <p className="text-[10px] uppercase tracking-[0.3em] text-brass font-medium mb-2 relative z-10">
          {gameOver.reason}
        </p>
        <div className="w-10 h-px bg-brass/45 mx-auto mb-4" />
        <h2 className="font-serif text-4xl font-medium text-bone tracking-wide mb-2 relative z-10">
          {title}
        </h2>
        <p className="text-xs text-stone leading-relaxed mb-7 relative z-10">{gameOver.detail}</p>

        {opponentRequestedRematch && (
          <div className="mb-5 px-3 py-2 border border-brass/35 bg-brass/10 text-brass-soft text-[11px] tracking-wide relative z-10">
            Opponent requested a rematch.
          </div>
        )}

        <div className="flex flex-col gap-2.5 relative z-10">
          <button
            onClick={onRematch}
            disabled={rematchPending}
            className="salon-btn-primary w-full py-3 rounded-sm font-medium text-xs uppercase tracking-[0.18em] flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {rematchPending
              ? 'Awaiting Opponent'
              : opponentRequestedRematch
                ? 'Accept Rematch'
                : gameMode === 'online'
                  ? 'Request Rematch'
                  : 'New Game'}
          </button>

          <button
            onClick={onClose}
            className="salon-btn w-full py-2.5 rounded-sm text-[11px] uppercase tracking-[0.18em]"
          >
            Review Board
          </button>
        </div>
      </div>
    </div>
  );
};

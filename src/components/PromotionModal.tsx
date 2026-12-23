import React from 'react';
import { PIECE_UNICODE } from '../lib/chessHelpers';
import type { PieceColor, PromotionPiece } from '../types/chess';

interface PromotionModalProps {
  color: PieceColor;
  onSelect: (piece: PromotionPiece) => void;
  onCancel: () => void;
}

const OPTIONS: Array<{ piece: PromotionPiece; label: string }> = [
  { piece: 'q', label: 'Queen' },
  { piece: 'r', label: 'Rook' },
  { piece: 'b', label: 'Bishop' },
  { piece: 'n', label: 'Knight' },
];

export const PromotionModal: React.FC<PromotionModalProps> = ({ color, onSelect, onCancel }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-sm p-4">
      <div className="salon-modal rounded-md p-7 max-w-sm w-full text-center relative">
        <div className="absolute inset-2 border border-brass/15 pointer-events-none rounded-sm" />
        <p className="text-[10px] uppercase tracking-[0.28em] text-brass font-medium mb-1">
          Promotion
        </p>
        <h3 className="font-serif text-3xl font-medium text-bone tracking-wide mb-6">
          Select Piece
        </h3>

        <div className="grid grid-cols-4 gap-2 relative z-10">
          {OPTIONS.map(({ piece, label }) => (
            <button
              key={piece}
              onClick={() => onSelect(piece)}
              className="salon-btn flex flex-col items-center justify-center py-4 px-2 rounded-sm"
            >
              <span className="text-4xl leading-none mb-2 text-bone">
                {PIECE_UNICODE[color][piece]}
              </span>
              <span className="text-[10px] uppercase tracking-[0.14em] text-stone">
                {label}
              </span>
            </button>
          ))}
        </div>

        <button
          onClick={onCancel}
          className="mt-5 relative z-10 text-[11px] uppercase tracking-[0.18em] text-stone hover:text-bone transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};

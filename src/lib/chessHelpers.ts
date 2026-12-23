import { Chess } from 'chess.js';
import type { BoardPiece, CapturedPieces, MoveRecord, PieceColor, PieceType } from '../types/chess';

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;
export const SQUARE_SIZE = 1;

/** Converts algebraic square (e.g. 'e4') to 3D world position on the board surface (y = 0). */
export function squareToPosition(square: string): [number, number, number] {
  const fileIndex = square.charCodeAt(0) - 97; // 'a' = 0 .. 'h' = 7
  const rank = parseInt(square[1], 10); // 1 .. 8
  const x = fileIndex - 3.5;
  const z = 4.5 - rank; // rank 8 -> -3.5, rank 1 -> +3.5
  return [x, 0, z];
}

export function isLightSquare(square: string): boolean {
  const fileIndex = square.charCodeAt(0) - 97;
  const rankIndex = parseInt(square[1], 10) - 1;
  return (fileIndex + rankIndex) % 2 === 1;
}

/** Finds the square of the king for a given color. */
export function findKingSquare(chess: Chess, color: PieceColor): string | null {
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell && cell.type === 'k' && cell.color === color) {
        return cell.square;
      }
    }
  }
  return null;
}

/** Extracts current pieces on the board from a Chess instance with stable IDs. */
export function extractPieces(chess: Chess): BoardPiece[] {
  const board = chess.board();
  const list: BoardPiece[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell) {
        list.push({
          id: `${cell.color}-${cell.type}-${cell.square}`,
          type: cell.type as PieceType,
          color: cell.color as PieceColor,
          square: cell.square,
        });
      }
    }
  }
  return list;
}

/** Computes captured pieces by comparing current board counts to starting set. */
export function computeCapturedPieces(chess: Chess): CapturedPieces {
  const initial: Record<PieceType, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
  const currentW: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  const currentB: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };

  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      if (cell.color === 'w') currentW[cell.type as PieceType]++;
      else currentB[cell.type as PieceType]++;
    }
  }

  const order: PieceType[] = ['q', 'r', 'b', 'n', 'p'];
  const whiteCaptured: PieceType[] = [];
  const blackCaptured: PieceType[] = [];

  for (const t of order) {
    const missingB = Math.max(0, initial[t] - currentB[t]);
    const missingW = Math.max(0, initial[t] - currentW[t]);
    for (let i = 0; i < missingB; i++) whiteCaptured.push(t);
    for (let i = 0; i < missingW; i++) blackCaptured.push(t);
  }

  return { whiteCaptured, blackCaptured };
}

export function getMaterialScore(captured: CapturedPieces): { white: number; black: number; diff: number } {
  const values: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const white = captured.whiteCaptured.reduce((acc, p) => acc + values[p], 0);
  const black = captured.blackCaptured.reduce((acc, p) => acc + values[p], 0);
  return { white, black, diff: white - black };
}

export function formatClock(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function groupMoveHistory(sans: string[]): MoveRecord[] {
  const rows: MoveRecord[] = [];
  for (let i = 0; i < sans.length; i += 2) {
    rows.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: sans[i],
      black: sans[i + 1],
    });
  }
  return rows;
}

export const PIECE_UNICODE: Record<PieceColor, Record<PieceType, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

export const TIME_CONTROL_LABELS: Record<number, string> = {
  300: '5m Blitz',
  600: '10m Rapid',
  900: '15m Classical',
  0: 'Unlimited',
};

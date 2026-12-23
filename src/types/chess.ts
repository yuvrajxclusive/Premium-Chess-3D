export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

export type GameMode = 'local' | 'online';

export type CameraViewMode = 'default' | 'top' | 'free';

export type TimeControl = 300 | 600 | 900 | 0; // seconds (0 = Unlimited)

export interface LastMove {
  from: string;
  to: string;
  san?: string;
  capture?: boolean;
  castle?: boolean;
}

export interface PendingPromotion {
  from: string;
  to: string;
  color: PieceColor;
}

export interface GameOverState {
  reason: 'checkmate' | 'timeout' | 'resignation' | 'stalemate' | 'draw';
  detail: string;
  winner: PieceColor | null;
}

export interface BoardPiece {
  id: string;
  type: PieceType;
  color: PieceColor;
  square: string;
}

export interface MoveRecord {
  moveNumber: number;
  white?: string;
  black?: string;
}

export interface CapturedPieces {
  whiteCaptured: PieceType[];
  blackCaptured: PieceType[];
}

export interface ChatMessage {
  id: string;
  sender: 'w' | 'b' | 'system';
  senderName: string;
  text: string;
  timestamp: number;
}

export type ConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'waiting'
  | 'connected'
  | 'opponent_left'
  | 'error'
  | 'unconfigured';

export interface OnlineMovePayload {
  fen: string;
  from: string;
  to: string;
  san: string;
  promotion?: PromotionPiece;
  whiteTime: number;
  blackTime: number;
  timestamp: number;
  capture?: boolean;
  castle?: boolean;
}

export interface PresencePayload {
  role: 'host' | 'guest';
  joinedAt: number;
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  Camera,
  FlipVertical2,
  Volume2,
  VolumeX,
  Check,
  Copy,
} from 'lucide-react';
import { ChessScene, type ChessSceneHandle } from './components/ChessScene';
import { PromotionModal } from './components/PromotionModal';
import { GameOverModal } from './components/GameOverModal';
import { OnlineModal } from './components/OnlineModal';
import { SidePanel } from './components/SidePanel';
import { LiveChatPanel } from './components/LiveChatPanel';
import {
  computeCapturedPieces,
  extractPieces,
  findKingSquare,
  formatClock,
} from './lib/chessHelpers';
import { soundEngine } from './lib/sound';
import {
  generateRoomCode,
  getRoomCodeFromUrl,
  getSupabaseClient,
  isSupabaseConfigured,
  setRoomCodeInUrl,
} from './lib/supabase';
import type {
  CameraViewMode,
  ChatMessage,
  ConnectionStatus,
  GameMode,
  GameOverState,
  LastMove,
  OnlineMovePayload,
  PendingPromotion,
  PieceColor,
  PresencePayload,
  PromotionPiece,
  TimeControl,
} from './types/chess';

const VIEW_MODES: Array<{ id: CameraViewMode; label: string }> = [
  { id: 'default', label: 'Default' },
  { id: 'top', label: 'Top' },
  { id: 'free', label: 'Free' },
];

export default function App() {
  const chessRef = useRef<Chess>(new Chess());
  const sceneRef = useRef<ChessSceneHandle>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const [fen, setFen] = useState<string>(() => chessRef.current.fen());
  const [moveSans, setMoveSans] = useState<string[]>([]);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<LastMove | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  const [gameOver, setGameOver] = useState<GameOverState | null>(null);
  const [showGameOverModal, setShowGameOverModal] = useState(false);

  const [timeControl, setTimeControl] = useState<TimeControl>(600);
  const [whiteTime, setWhiteTime] = useState<number>(600);
  const [blackTime, setBlackTime] = useState<number>(600);

  // Camera & Audio
  const [viewMode, setViewMode] = useState<CameraViewMode>('default');
  const [muted, setMuted] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [onlineModalOpen, setOnlineModalOpen] = useState(false);
  const [toastText, setToastText] = useState<string | null>(null);

  // Live Chat state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;

  // Multiplayer state
  const [gameMode, setGameMode] = useState<GameMode>('local');
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [playerColor, setPlayerColor] = useState<PieceColor>('w');
  const [boardOrientation, setBoardOrientation] = useState<PieceColor>('w');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('idle');
  const [rematchPending, setRematchPending] = useState(false);
  const [opponentRequestedRematch, setOpponentRequestedRematch] = useState(false);

  const turn: PieceColor = useMemo(() => chessRef.current.turn() as PieceColor, [fen]);
  const pieces = useMemo(() => extractPieces(chessRef.current), [fen]);
  const captured = useMemo(() => computeCapturedPieces(chessRef.current), [fen]);
  const inCheck = useMemo(() => chessRef.current.inCheck(), [fen]);
  const checkKingSquare = useMemo(
    () => (inCheck ? findKingSquare(chessRef.current, turn) : null),
    [inCheck, turn, fen]
  );

  const legalMoveObjects = useMemo(() => {
    if (!selectedSquare) return [];
    return chessRef.current.moves({ square: selectedSquare as never, verbose: true });
  }, [selectedSquare, fen]);

  const legalMoves = useMemo(() => legalMoveObjects.map((m) => m.to), [legalMoveObjects]);
  const captureSquares = useMemo(() => {
    const s = new Set<string>();
    for (const m of legalMoveObjects) {
      if (m.captured || m.flags.includes('e')) s.add(m.to);
    }
    return s;
  }, [legalMoveObjects]);

  const showToast = useCallback((msg: string, ms = 2400) => {
    setToastText(msg);
    window.setTimeout(() => {
      setToastText((prev) => (prev === msg ? null : prev));
    }, ms);
  }, []);

  const pushSystemChat = useCallback((text: string) => {
    setChatMessages((prev) => [
      ...prev,
      {
        id: `sys-${Date.now()}-${Math.random()}`,
        sender: 'system',
        senderName: 'System',
        text,
        timestamp: Date.now(),
      },
    ]);
  }, []);

  const timeRef = useRef({ whiteTime, blackTime });
  timeRef.current = { whiteTime, blackTime };
  const playerColorRef = useRef(playerColor);
  playerColorRef.current = playerColor;
  const gameOverRef = useRef(gameOver);
  gameOverRef.current = gameOver;
  const gameModeRef = useRef(gameMode);
  gameModeRef.current = gameMode;
  const timeControlRef = useRef(timeControl);
  timeControlRef.current = timeControl;

  const evaluateGameOver = useCallback((chess: Chess): GameOverState | null => {
    if (chess.isCheckmate()) {
      const winner: PieceColor = chess.turn() === 'w' ? 'b' : 'w';
      return {
        reason: 'checkmate',
        winner,
        detail: `${winner === 'w' ? 'White' : 'Black'} delivered checkmate.`,
      };
    }
    if (chess.isStalemate()) {
      return { reason: 'stalemate', winner: null, detail: 'No legal moves remain. Drawn by stalemate.' };
    }
    if (chess.isThreefoldRepetition()) {
      return { reason: 'draw', winner: null, detail: 'Drawn by threefold repetition.' };
    }
    if (chess.isInsufficientMaterial()) {
      return { reason: 'draw', winner: null, detail: 'Drawn by insufficient material.' };
    }
    if (chess.isDraw()) {
      return { reason: 'draw', winner: null, detail: 'Drawn by the fifty-move rule.' };
    }
    return null;
  }, []);

  const resetBoardLocal = useCallback((newTimeControl?: TimeControl) => {
    const tc = newTimeControl ?? timeControlRef.current;
    chessRef.current.reset();
    setFen(chessRef.current.fen());
    setMoveSans([]);
    setSelectedSquare(null);
    setLastMove(null);
    setPendingPromotion(null);
    setGameOver(null);
    setShowGameOverModal(false);
    setRematchPending(false);
    setOpponentRequestedRematch(false);
    if (newTimeControl !== undefined) setTimeControl(newTimeControl);
    setWhiteTime(tc);
    setBlackTime(tc);
  }, []);

  const playMoveAudio = useCallback(
    (opts: { capture?: boolean; castle?: boolean; inCheck: boolean; gameOver: boolean }) => {
      if (opts.castle) soundEngine.playCastle();
      else if (opts.capture) soundEngine.playCapture();
      else soundEngine.playMove();

      if (opts.gameOver) {
        setTimeout(() => soundEngine.playGameOver(), 160);
      } else if (opts.inCheck) {
        setTimeout(() => soundEngine.playCheck(), 90);
      }
    },
    []
  );

  const teardownChannel = useCallback(() => {
    if (channelRef.current) {
      const client = getSupabaseClient();
      if (client) client.removeChannel(channelRef.current);
      else channelRef.current.unsubscribe();
      channelRef.current = null;
    }
  }, []);

  // Connect to Supabase Realtime room with instant broadcast & zero-lag presence
  const connectToRoom = useCallback(
    (code: string, role: 'host' | 'guest') => {
      teardownChannel();
      const myColor: PieceColor = role === 'host' ? 'w' : 'b';
      setGameMode('online');
      setRoomCode(code);
      setPlayerColor(myColor);
      setBoardOrientation(myColor);
      setRoomCodeInUrl(code);
      resetBoardLocal();
      setChatMessages([]);
      setUnreadCount(0);

      if (!isSupabaseConfigured) {
        setConnectionStatus('unconfigured');
        pushSystemChat(`Room ${code} created (offline preview).`);
        return;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        setConnectionStatus('unconfigured');
        return;
      }

      setConnectionStatus('connecting');
      const channel = supabase.channel(`chess-room-${code}`, {
        config: {
          broadcast: { self: false, ack: false }, // ack: false for minimum latency
          presence: { key: role },
        },
      });

      channel
        .on('presence', { event: 'sync' }, () => {
          const state = channel.presenceState<PresencePayload>();
          const hasHost = Boolean(state.host?.length);
          const hasGuest = Boolean(state.guest?.length);
          if (hasHost && hasGuest) {
            setConnectionStatus((prev) => {
              if (prev !== 'connected') {
                showToast('Opponent connected — Game on!');
                pushSystemChat('Opponent connected.');
              }
              return 'connected';
            });
          } else {
            setConnectionStatus('waiting');
          }
        })
        .on('presence', { event: 'leave' }, ({ key }) => {
          if ((role === 'host' && key === 'guest') || (role === 'guest' && key === 'host')) {
            setConnectionStatus('opponent_left');
            pushSystemChat('Opponent disconnected.');
          }
        })
        .on('broadcast', { event: 'move' }, ({ payload }) => {
          const data = payload as OnlineMovePayload;
          if (!data || !data.from || !data.to) return;

          const chess = chessRef.current;
          let appliedSan = data.san;
          let capture = data.capture;
          let castle = data.castle;

          try {
            const res = chess.move({ from: data.from, to: data.to, promotion: data.promotion });
            if (res) {
              appliedSan = res.san;
              capture = Boolean(res.captured || res.flags.includes('e'));
              castle = res.flags.includes('k') || res.flags.includes('q');
            }
          } catch {
            if (data.fen) chess.load(data.fen);
          }

          setFen(chess.fen());
          setMoveSans((prev) => [...prev, appliedSan]);
          setLastMove({ from: data.from, to: data.to, san: appliedSan, capture, castle });
          setSelectedSquare(null);
          setPendingPromotion(null);
          if (typeof data.whiteTime === 'number') setWhiteTime(data.whiteTime);
          if (typeof data.blackTime === 'number') setBlackTime(data.blackTime);

          const ended = evaluateGameOver(chess);
          if (ended) {
            setGameOver(ended);
            setShowGameOverModal(true);
          }
          playMoveAudio({ capture, castle, inCheck: chess.inCheck(), gameOver: Boolean(ended) });
        })
        .on('broadcast', { event: 'chat' }, ({ payload }) => {
          const msg = payload as ChatMessage;
          if (!msg || !msg.text) return;
          setChatMessages((prev) => [...prev, msg]);
          soundEngine.playChatPing();
          if (!chatOpenRef.current) {
            setUnreadCount((c) => c + 1);
          }
        })
        .on('broadcast', { event: 'resign' }, ({ payload }) => {
          const resigner = (payload as { color?: PieceColor })?.color;
          const winner: PieceColor = resigner === 'w' ? 'b' : 'w';
          setGameOver({
            reason: 'resignation',
            winner,
            detail: `${resigner === 'w' ? 'White' : 'Black'} resigned.`,
          });
          setShowGameOverModal(true);
          soundEngine.playGameOver();
        })
        .on('broadcast', { event: 'timeout' }, ({ payload }) => {
          const flagged = (payload as { color?: PieceColor })?.color;
          const winner: PieceColor = flagged === 'w' ? 'b' : 'w';
          setGameOver({
            reason: 'timeout',
            winner,
            detail: `${flagged === 'w' ? 'White' : 'Black'} ran out of time.`,
          });
          setShowGameOverModal(true);
          soundEngine.playGameOver();
        })
        .on('broadcast', { event: 'time_control' }, ({ payload }) => {
          const tc = (payload as { timeControl?: TimeControl })?.timeControl;
          if (typeof tc === 'number') {
            setTimeControl(tc);
            setWhiteTime(tc);
            setBlackTime(tc);
          }
        })
        .on('broadcast', { event: 'rematch_request' }, () => {
          setOpponentRequestedRematch(true);
          pushSystemChat('Opponent requested a rematch.');
        })
        .on('broadcast', { event: 'rematch_accept' }, () => {
          resetBoardLocal();
          pushSystemChat('Rematch started.');
        });

      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ role, joinedAt: Date.now() });
          if (role === 'host') {
            channel.send({
              type: 'broadcast',
              event: 'time_control',
              payload: { timeControl: timeControlRef.current },
            });
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnectionStatus('error');
        }
      });

      channelRef.current = channel;
    },
    [evaluateGameOver, playMoveAudio, pushSystemChat, resetBoardLocal, showToast, teardownChannel]
  );

  // Instant non-blocking auto-join when friend opens ?room=CODE
  useEffect(() => {
    const urlCode = getRoomCodeFromUrl();
    if (urlCode) {
      connectToRoom(urlCode, 'guest');
      showToast(`Joining Room ${urlCode} as Black...`, 3000);
    }
    return () => teardownChannel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Chess clock ticking
  useEffect(() => {
    if (timeControl === 0 || gameOver || moveSans.length === 0) return;
    if (gameMode === 'online' && connectionStatus !== 'connected') return;

    const timer = window.setInterval(() => {
      if (turn === 'w') {
        setWhiteTime((prev) => {
          if (prev <= 1) {
            setGameOver({ reason: 'timeout', winner: 'b', detail: 'White ran out of time.' });
            setShowGameOverModal(true);
            soundEngine.playGameOver();
            channelRef.current?.send({ type: 'broadcast', event: 'timeout', payload: { color: 'w' } });
            return 0;
          }
          return prev - 1;
        });
      } else {
        setBlackTime((prev) => {
          if (prev <= 1) {
            setGameOver({ reason: 'timeout', winner: 'w', detail: 'Black ran out of time.' });
            setShowGameOverModal(true);
            soundEngine.playGameOver();
            channelRef.current?.send({ type: 'broadcast', event: 'timeout', payload: { color: 'b' } });
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [timeControl, turn, gameOver, moveSans.length, gameMode, connectionStatus]);

  // Optimistic instant move execution (zero perceived lag)
  const executeMove = useCallback(
    (from: string, to: string, promotion?: PromotionPiece) => {
      const chess = chessRef.current;
      let result;
      try {
        result = chess.move({ from, to, promotion });
      } catch {
        return false;
      }
      if (!result) return false;

      const capture = Boolean(result.captured || result.flags.includes('e'));
      const castle = result.flags.includes('k') || result.flags.includes('q');
      const nextFen = chess.fen();

      // Update local state immediately
      setFen(nextFen);
      setMoveSans((prev) => [...prev, result.san]);
      setLastMove({ from, to, san: result.san, capture, castle });
      setSelectedSquare(null);
      setPendingPromotion(null);

      const ended = evaluateGameOver(chess);
      if (ended) {
        setGameOver(ended);
        setShowGameOverModal(true);
      }

      playMoveAudio({ capture, castle, inCheck: chess.inCheck(), gameOver: Boolean(ended) });

      // Fire-and-forget realtime broadcast
      if (gameModeRef.current === 'online' && channelRef.current) {
        const payload: OnlineMovePayload = {
          fen: nextFen,
          from,
          to,
          san: result.san,
          promotion,
          whiteTime: timeRef.current.whiteTime,
          blackTime: timeRef.current.blackTime,
          timestamp: Date.now(),
          capture,
          castle,
        };
        channelRef.current.send({ type: 'broadcast', event: 'move', payload });
      }

      return true;
    },
    [evaluateGameOver, playMoveAudio]
  );

  const canInteractColor = useCallback(
    (color: PieceColor) => {
      if (gameOver) return false;
      if (turn !== color) return false;
      if (gameMode === 'online' && connectionStatus !== 'unconfigured') {
        return color === playerColor;
      }
      return true;
    },
    [gameOver, turn, gameMode, connectionStatus, playerColor]
  );

  const handleSquareClick = useCallback(
    (square: string) => {
      if (gameOverRef.current || pendingPromotion) return;

      const chess = chessRef.current;
      const clickedPiece = chess.get(square as never);

      const isOnlineLocked =
        gameMode === 'online' &&
        connectionStatus !== 'unconfigured' &&
        turn !== playerColorRef.current;

      if (selectedSquare) {
        if (selectedSquare === square) {
          setSelectedSquare(null);
          return;
        }
        const matchingMove = legalMoveObjects.find((m) => m.to === square);
        if (matchingMove && !isOnlineLocked) {
          if (matchingMove.flags.includes('p') || matchingMove.promotion) {
            setPendingPromotion({ from: selectedSquare, to: square, color: turn });
            return;
          }
          executeMove(selectedSquare, square);
          return;
        }
      }

      if (clickedPiece && clickedPiece.color === turn && !isOnlineLocked) {
        setSelectedSquare(square);
        soundEngine.playSelect();
      } else {
        setSelectedSquare(null);
      }
    },
    [selectedSquare, legalMoveObjects, turn, gameMode, connectionStatus, pendingPromotion, executeMove]
  );

  const handleSendChat = useCallback(
    (text: string) => {
      const senderColor: PieceColor = gameModeRef.current === 'online' ? playerColorRef.current : turn;
      const msg: ChatMessage = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sender: senderColor,
        senderName:
          gameModeRef.current === 'online'
            ? senderColor === 'w'
              ? 'White (You)'
              : 'Black (You)'
            : senderColor === 'w'
              ? 'White'
              : 'Black',
        text,
        timestamp: Date.now(),
      };
      setChatMessages((prev) => [...prev, msg]);
      if (gameModeRef.current === 'online' && channelRef.current) {
        const outgoing: ChatMessage = {
          ...msg,
          senderName: senderColor === 'w' ? 'White' : 'Black',
        };
        channelRef.current.send({ type: 'broadcast', event: 'chat', payload: outgoing });
      }
    },
    [turn]
  );

  const handleToggleChat = useCallback(() => {
    setChatOpen((prev) => {
      const next = !prev;
      if (next) setUnreadCount(0);
      return next;
    });
  }, []);

  const handleCreateRoom = useCallback(async () => {
    const code = generateRoomCode();
    connectToRoom(code, 'host');
    const url = `${window.location.origin}${window.location.pathname}?room=${code}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Room created — Invite link copied!', 3000);
    } catch {
      showToast(`Room ${code} created!`, 2600);
    }
  }, [connectToRoom, showToast]);

  const handleQuickCopyInvite = useCallback(async () => {
    if (!roomCode) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Invite link copied!');
    } catch {
      showToast(`Room code: ${roomCode}`);
    }
  }, [roomCode, showToast]);

  const handleJoinRoom = useCallback(
    (code: string) => {
      connectToRoom(code, 'guest');
      setOnlineModalOpen(false);
      showToast(`Joined Room ${code} as Black`);
    },
    [connectToRoom, showToast]
  );

  const handleSelectOfflineMode = useCallback(() => {
    teardownChannel();
    setGameMode('local');
    setRoomCode(null);
    setConnectionStatus('idle');
    setPlayerColor('w');
    setBoardOrientation('w');
    setRoomCodeInUrl(null);
    resetBoardLocal();
    setOnlineModalOpen(false);
    showToast('Offline Pass & Play mode active');
  }, [resetBoardLocal, showToast, teardownChannel]);

  const handleChangeTimeControl = useCallback(
    (tc: TimeControl) => {
      if (moveSans.length > 0 && !gameOver) return;
      setTimeControl(tc);
      setWhiteTime(tc);
      setBlackTime(tc);
      if (gameMode === 'online' && channelRef.current) {
        channelRef.current.send({
          type: 'broadcast',
          event: 'time_control',
          payload: { timeControl: tc },
        });
      }
    },
    [moveSans.length, gameOver, gameMode]
  );

  const handleResign = useCallback(() => {
    if (gameOver) return;
    const resigner: PieceColor = gameMode === 'online' ? playerColor : turn;
    const winner: PieceColor = resigner === 'w' ? 'b' : 'w';
    setGameOver({
      reason: 'resignation',
      winner,
      detail: `${resigner === 'w' ? 'White' : 'Black'} resigned.`,
    });
    setShowGameOverModal(true);
    soundEngine.playGameOver();

    if (gameMode === 'online' && channelRef.current) {
      channelRef.current.send({ type: 'broadcast', event: 'resign', payload: { color: resigner } });
    }
  }, [gameOver, gameMode, playerColor, turn]);

  const handleRematch = useCallback(() => {
    if (gameMode === 'online' && channelRef.current && connectionStatus === 'connected') {
      if (opponentRequestedRematch) {
        channelRef.current.send({ type: 'broadcast', event: 'rematch_accept', payload: {} });
        resetBoardLocal();
      } else {
        setRematchPending(true);
        channelRef.current.send({ type: 'broadcast', event: 'rematch_request', payload: {} });
      }
    } else {
      resetBoardLocal();
    }
  }, [gameMode, connectionStatus, opponentRequestedRematch, resetBoardLocal]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const statusLine = useMemo(() => {
    if (gameOver) {
      return gameOver.winner ? `${gameOver.winner === 'w' ? 'White' : 'Black'} wins` : 'Draw';
    }
    if (inCheck) return `${turn === 'w' ? 'White' : 'Black'} in check`;
    if (gameMode === 'online' && connectionStatus === 'waiting') {
      return `Room ${roomCode} · Waiting for friend`;
    }
    if (gameMode === 'online' && roomCode) {
      return `Room ${roomCode} · ${turn === 'w' ? 'White' : 'Black'} to move`;
    }
    return `Offline · ${turn === 'w' ? 'White' : 'Black'} to move`;
  }, [gameOver, inCheck, turn, gameMode, connectionStatus, roomCode]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-espresso text-bone">
      {/* Heirloom 3D Chess Studio Scene */}
      <ChessScene
        ref={sceneRef}
        pieces={pieces}
        captured={captured}
        selectedSquare={selectedSquare}
        legalMoves={legalMoves}
        captureSquares={captureSquares}
        lastMove={lastMove}
        checkKingSquare={checkKingSquare}
        playerOrientation={boardOrientation}
        viewMode={viewMode}
        canInteractColor={canInteractColor}
        onSquareClick={handleSquareClick}
      />

      {/* Quiet Editorial Top Bar */}
      <header className="fixed top-4 left-5 right-5 z-20 flex items-start justify-between gap-3 pointer-events-none">
        {/* Typographic Wordmark */}
        <div className="pointer-events-auto flex flex-col">
          <div className="flex items-baseline gap-3">
            <h1 className="font-serif text-2xl sm:text-[26px] font-medium tracking-[0.22em] text-bone leading-none">
              STAUNTON
            </h1>
            <span className="hidden sm:inline text-[9px] uppercase tracking-[0.26em] text-brass/90">
              No. 01
            </span>
          </div>
          <div className="w-16 h-px bg-brass/45 my-1.5" />
          <p
            className={`text-[10px] uppercase tracking-[0.2em] ${
              inCheck ? 'text-[#df8e91]' : 'text-stone'
            }`}
          >
            {statusLine}
          </p>
        </div>

        {/* Right Controls: 3 Camera Views + Utility Strip */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          {/* 3-View Camera Switcher: Default | Top | Free */}
          <div
            className="salon-surface rounded-sm flex items-center divide-x divide-brass/15 overflow-hidden"
            role="group"
            aria-label="Camera View"
          >
            {VIEW_MODES.map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setViewMode(id)}
                className={`px-2.5 py-2 text-[9px] uppercase tracking-[0.18em] transition-colors ${
                  viewMode === id
                    ? 'bg-[#c9a96e] text-[#14100c] font-semibold'
                    : 'text-stone hover:text-bone'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Mode / Utility Strip */}
          <div className="salon-surface rounded-sm flex items-center divide-x divide-brass/15">
            {gameMode === 'online' && roomCode && (
              <button
                onClick={handleQuickCopyInvite}
                className="p-2 text-brass-soft hover:text-bone transition-colors"
                title="Copy Invite Link"
                aria-label="Copy Invite Link"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              onClick={() => setOnlineModalOpen(true)}
              className={`px-3 py-2 text-[9px] sm:text-[10px] uppercase tracking-[0.18em] transition-colors ${
                gameMode === 'online' && connectionStatus === 'connected'
                  ? 'text-brass-soft'
                  : 'text-bone/90 hover:text-brass-soft'
              }`}
            >
              {gameMode === 'online' && roomCode
                ? connectionStatus === 'connected'
                  ? roomCode
                  : roomCode
                : 'Play Online'}
            </button>

            <button
              onClick={() => setBoardOrientation((o) => (o === 'w' ? 'b' : 'w'))}
              className="p-2 text-stone hover:text-bone transition-colors"
              title="Flip Board View"
              aria-label="Flip Board View"
            >
              <FlipVertical2 className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => sceneRef.current?.resetView()}
              className="p-2 text-stone hover:text-bone transition-colors"
              title="Reset Camera View"
              aria-label="Reset Camera View"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={toggleMute}
              className="p-2 text-stone hover:text-bone transition-colors"
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-[#d98d90]" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Single Sleek Tournament Clock Instrument */}
      <footer className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
        <div className="pointer-events-auto salon-surface rounded-sm flex items-stretch divide-x divide-brass/18 overflow-hidden">
          <div className="relative px-4 sm:px-5 py-2 flex items-center gap-3">
            {turn === 'w' && !gameOver && (
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-brass" />
            )}
            <span className="w-2.5 h-2.5 rounded-full bg-[#e9dfc9] border border-brass/40" />
            <div className="flex items-baseline gap-2">
              <span className="text-[9px] uppercase tracking-[0.2em] text-stone hidden sm:inline">
                White{gameMode === 'online' && playerColor === 'w' ? ' · You' : ''}
              </span>
              <span
                className={`font-serif text-xl font-medium leading-none tabular-nums ${
                  timeControl > 0 && whiteTime < 30 && turn === 'w' ? 'text-[#df8e91]' : 'text-bone'
                }`}
              >
                {timeControl === 0 ? '∞' : formatClock(whiteTime)}
              </span>
            </div>
          </div>

          <div className="relative px-4 sm:px-5 py-2 flex items-center gap-3">
            {turn === 'b' && !gameOver && (
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-brass" />
            )}
            <div className="flex items-baseline gap-2">
              <span
                className={`font-serif text-xl font-medium leading-none tabular-nums ${
                  timeControl > 0 && blackTime < 30 && turn === 'b' ? 'text-[#df8e91]' : 'text-bone'
                }`}
              >
                {timeControl === 0 ? '∞' : formatClock(blackTime)}
              </span>
              <span className="text-[9px] uppercase tracking-[0.2em] text-stone hidden sm:inline">
                Black{gameMode === 'online' && playerColor === 'b' ? ' · You' : ''}
              </span>
            </div>
            <span className="w-2.5 h-2.5 rounded-full bg-[#241812] border border-brass/55" />
          </div>
        </div>
      </footer>

      {/* Live Chat Correspondence Drawer (Bottom-Left) */}
      <LiveChatPanel
        open={chatOpen}
        onToggle={handleToggleChat}
        messages={chatMessages}
        unreadCount={unreadCount}
        gameMode={gameMode}
        onSendMessage={handleSendChat}
      />

      {/* Sleek Toast Notification */}
      {toastText && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 salon-modal rounded-sm px-4 py-2 flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-brass-soft">
          <Check className="w-3.5 h-3.5" />
          <span>{toastText}</span>
        </div>
      )}

      {/* Collapsible Tournament Scorebook */}
      <SidePanel
        open={panelOpen}
        onToggle={() => setPanelOpen((o) => !o)}
        moveSans={moveSans}
        captured={captured}
        timeControl={timeControl}
        canChangeTimeControl={moveSans.length === 0 || Boolean(gameOver)}
        onChangeTimeControl={handleChangeTimeControl}
        gameActive={!gameOver && moveSans.length > 0}
        onResign={handleResign}
        onResetGame={handleRematch}
      />

      {pendingPromotion && (
        <PromotionModal
          color={pendingPromotion.color}
          onSelect={(piece: PromotionPiece) => executeMove(pendingPromotion.from, pendingPromotion.to, piece)}
          onCancel={() => setPendingPromotion(null)}
        />
      )}

      <OnlineModal
        isOpen={onlineModalOpen}
        gameMode={gameMode}
        roomCode={roomCode}
        connectionStatus={connectionStatus}
        playerColor={playerColor}
        timeControl={timeControl}
        onSelectOfflineMode={handleSelectOfflineMode}
        onChangeTimeControl={handleChangeTimeControl}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        onLeaveRoom={handleSelectOfflineMode}
        onClose={() => setOnlineModalOpen(false)}
      />

      {showGameOverModal && gameOver && (
        <GameOverModal
          gameOver={gameOver}
          gameMode={gameMode}
          rematchPending={rematchPending}
          opponentRequestedRematch={opponentRequestedRematch}
          onRematch={handleRematch}
          onClose={() => setShowGameOverModal(false)}
        />
      )}
    </div>
  );
}

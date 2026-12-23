import React, { useState } from 'react';
import { Copy, Check, X, Link2, AlertCircle } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import type { ConnectionStatus, GameMode, TimeControl } from '../types/chess';
import { TIME_CONTROL_LABELS } from '../lib/chessHelpers';

interface OnlineModalProps {
  isOpen: boolean;
  gameMode: GameMode;
  roomCode: string | null;
  connectionStatus: ConnectionStatus;
  playerColor: 'w' | 'b';
  timeControl: TimeControl;
  onSelectOfflineMode: () => void;
  onChangeTimeControl: (tc: TimeControl) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export const OnlineModal: React.FC<OnlineModalProps> = ({
  isOpen,
  gameMode,
  roomCode,
  connectionStatus,
  playerColor,
  timeControl,
  onSelectOfflineMode,
  onChangeTimeControl,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onClose,
}) => {
  const [joinInput, setJoinInput] = useState('');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const inviteUrl = roomCode
    ? `${window.location.origin}${window.location.pathname}?room=${roomCode}`
    : '';

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length >= 4) {
      onJoinRoom(cleaned);
      setJoinInput('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/74 backdrop-blur-sm p-4">
      <div className="salon-modal rounded-md p-7 max-w-md w-full relative">
        <div className="absolute inset-2 border border-brass/15 pointer-events-none rounded-sm" />

        <button
          onClick={onClose}
          className="absolute top-5 right-5 z-20 p-1 text-stone hover:text-bone transition-colors"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative z-10">
          <p className="text-[10px] uppercase tracking-[0.28em] text-brass font-medium mb-1">
            Match Setup
          </p>
          <h2 className="font-serif text-3xl font-medium text-bone tracking-wide mb-4">
            Play Mode
          </h2>

          {/* Offline vs Online Segmented Switch */}
          <div className="grid grid-cols-2 border border-brass/25 rounded-sm overflow-hidden mb-5">
            <button
              onClick={onSelectOfflineMode}
              className={`py-2 text-[10px] uppercase tracking-[0.2em] font-medium transition-colors ${
                gameMode === 'local'
                  ? 'bg-[#c9a96e] text-[#14100c]'
                  : 'bg-black/30 text-stone hover:text-bone'
              }`}
            >
              Offline (Pass &amp; Play)
            </button>
            <button
              onClick={() => {
                // Already viewing online tab
              }}
              className={`py-2 text-[10px] uppercase tracking-[0.2em] font-medium transition-colors border-l border-brass/25 ${
                gameMode === 'online'
                  ? 'bg-[#c9a96e] text-[#14100c]'
                  : 'bg-black/30 text-stone hover:text-bone'
              }`}
            >
              Online with Friend
            </button>
          </div>

          {!isSupabaseConfigured && (
            <div className="mb-5 p-3.5 rounded-sm bg-brass/10 border border-brass/30 flex gap-2.5">
              <AlertCircle className="w-4 h-4 text-brass shrink-0 mt-0.5" />
              <p className="text-[11px] text-bone/85 leading-relaxed">
                Supabase credentials are not configured yet. Add{' '}
                <code className="font-mono text-brass-soft">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono text-brass-soft">VITE_SUPABASE_ANON_KEY</code> to{' '}
                <code className="font-mono">.env.local</code> or Vercel Environment Variables.
              </p>
            </div>
          )}

          {roomCode ? (
            <div className="space-y-4">
              <div className="py-5 px-4 border border-brass/25 bg-black/30 rounded-sm text-center">
                <p className="text-[10px] uppercase tracking-[0.22em] text-stone mb-2">
                  Room Code &middot; Playing {playerColor === 'w' ? 'White' : 'Black'}
                </p>
                <div className="font-mono text-3xl font-medium tracking-[0.26em] text-brass-soft">
                  {roomCode}
                </div>
                <div className="w-10 h-px bg-brass/30 mx-auto my-3" />
                <p className="text-[11px] tracking-wide text-bone/90">
                  {connectionStatus === 'connected'
                    ? 'Opponent Connected — Ready to Play'
                    : connectionStatus === 'waiting'
                      ? 'Waiting for friend to open link...'
                      : connectionStatus === 'connecting'
                        ? 'Connecting instantly...'
                        : connectionStatus === 'opponent_left'
                          ? 'Opponent departed'
                          : connectionStatus === 'unconfigured'
                            ? 'Offline preview — link ready'
                            : 'Connection interrupted'}
                </p>
              </div>

              <div className="flex items-stretch gap-2">
                <div className="flex-1 flex items-center gap-2 px-3 py-2.5 bg-black/40 border border-brass/20 rounded-sm text-[11px] font-mono text-stone truncate">
                  <Link2 className="w-3.5 h-3.5 text-brass/70 shrink-0" />
                  <span className="truncate">{inviteUrl}</span>
                </div>
                <button
                  onClick={handleCopy}
                  className="salon-btn-primary px-4 rounded-sm text-[11px] uppercase tracking-[0.14em] font-medium flex items-center gap-1.5 shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  onClick={onClose}
                  className="salon-btn flex-1 py-2.5 rounded-sm text-[11px] uppercase tracking-[0.16em]"
                >
                  Return to Board
                </button>
                <button
                  onClick={onLeaveRoom}
                  className="px-4 py-2.5 rounded-sm border border-crimson/45 text-[#d98d90] hover:bg-crimson/15 text-[11px] uppercase tracking-[0.16em] transition-colors"
                >
                  Leave
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-stone mb-2">
                  Time Control
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  {([300, 600, 900, 0] as TimeControl[]).map((tc) => (
                    <button
                      key={tc}
                      onClick={() => onChangeTimeControl(tc)}
                      className={`py-2 px-1.5 rounded-sm text-[11px] font-medium tracking-wide border transition-colors ${
                        timeControl === tc
                          ? 'border-[#dfc594] bg-[#c9a96e] text-[#14100c]'
                          : 'border-brass/20 bg-black/30 text-stone hover:text-bone hover:border-brass/45'
                      }`}
                    >
                      {TIME_CONTROL_LABELS[tc].split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={onCreateRoom}
                className="salon-btn-primary w-full py-3 rounded-sm text-xs font-medium uppercase tracking-[0.18em]"
              >
                Create Instant Room &amp; Copy Link
              </button>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-brass/15" />
                <span className="text-[10px] uppercase tracking-[0.22em] text-stone/80">
                  Or Join with Code
                </span>
                <div className="flex-1 h-px bg-brass/15" />
              </div>

              <form onSubmit={handleJoinSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                  placeholder="ROOM CODE"
                  maxLength={10}
                  className="flex-1 px-3.5 py-2.5 rounded-sm bg-black/45 border border-brass/20 focus:border-brass/65 outline-none font-mono text-xs tracking-[0.22em] text-bone placeholder:text-stone/50"
                />
                <button
                  type="submit"
                  disabled={joinInput.trim().length < 4}
                  className="salon-btn px-5 py-2.5 rounded-sm text-[11px] uppercase tracking-[0.16em] disabled:opacity-35"
                >
                  Join
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

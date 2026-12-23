import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import type { ChatMessage, GameMode } from '../types/chess';

interface LiveChatPanelProps {
  open: boolean;
  onToggle: () => void;
  messages: ChatMessage[];
  unreadCount: number;
  gameMode: GameMode;
  onSendMessage: (text: string) => void;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const LiveChatPanel: React.FC<LiveChatPanelProps> = ({
  open,
  onToggle,
  messages,
  unreadCount,
  gameMode,
  onSendMessage,
}) => {
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && endRef.current) {
      endRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onSendMessage(cleaned);
    setDraft('');
  };

  if (!open) {
    return (
      <button
        onClick={onToggle}
        className="fixed left-4 bottom-4 z-20 salon-surface rounded-sm px-3.5 py-2 text-[10px] uppercase tracking-[0.2em] text-stone hover:text-brass-soft transition-colors flex items-center gap-2"
        title="Open Live Chat"
        aria-label="Open Live Chat"
      >
        <MessageSquare className="w-3.5 h-3.5" />
        <span>Chat</span>
        {unreadCount > 0 && (
          <span className="ml-0.5 min-w-[16px] h-4 px-1 rounded-sm bg-brass text-[#14100c] font-mono text-[9px] font-semibold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
    );
  }

  return (
    <section
      className="fixed left-4 bottom-4 z-30 salon-surface rounded-sm w-[288px] max-w-[calc(100vw-32px)] h-[320px] flex flex-col overflow-hidden"
      aria-label="Live Match Chat"
    >
      {/* Header */}
      <div className="px-4 py-2.5 border-b border-brass/15 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-serif text-base tracking-[0.12em] uppercase text-bone">
            Correspondence
          </span>
          <span className="text-[9px] uppercase tracking-[0.16em] text-stone">
            {gameMode === 'online' ? 'Live' : 'Notes'}
          </span>
        </div>
        <button
          onClick={onToggle}
          className="p-1 text-stone hover:text-bone transition-colors"
          aria-label="Close chat"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto subtle-scroll px-3.5 py-2.5 space-y-2.5">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center font-serif italic text-sm text-stone/60 text-center px-3">
            {gameMode === 'online'
              ? 'Send a note to your opponent.'
              : 'Local correspondence notes during offline play.'}
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.sender === 'system') {
              return (
                <div key={msg.id} className="text-center">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-brass/80">
                    {msg.text}
                  </span>
                </div>
              );
            }
            const isWhite = msg.sender === 'w';
            return (
              <div key={msg.id} className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.14em]">
                  <span className={isWhite ? 'text-bone' : 'text-brass-soft'}>
                    {msg.senderName}
                  </span>
                  <span className="font-mono text-stone/60">{formatTime(msg.timestamp)}</span>
                </div>
                <p className="text-xs text-bone/90 leading-relaxed break-words bg-black/25 border border-brass/12 px-2.5 py-1.5 rounded-sm">
                  {msg.text}
                </p>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="p-2.5 border-t border-brass/15 flex items-center gap-2 bg-black/20"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={gameMode === 'online' ? 'Message opponent...' : 'Write a note...'}
          maxLength={240}
          className="flex-1 min-w-0 bg-black/45 border border-brass/18 focus:border-brass/55 rounded-sm px-2.5 py-1.5 text-xs text-bone placeholder:text-stone/50 outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="salon-btn-primary p-2 rounded-sm disabled:opacity-35 shrink-0"
          aria-label="Send message"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </section>
  );
};

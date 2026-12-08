import React, { useState } from 'react';
import { BookmarkPlus, CheckSquare, Clipboard, MessageCircle, Mic, X } from 'lucide-react';
import type { CompanionMode, OrbState } from '../types/nexus.ts';
import { MaternalOrb } from './MaternalOrb.tsx';

interface FloatingCompanionOrbProps {
  mode: CompanionMode;
  orbState: OrbState;
  companionName: string;
  onQuickNote: (noteText: string) => void;
  onQuickTask: (taskTitle: string) => void;
  onOpenVoice: () => void;
  onOpenChat: () => void;
}

export const FloatingCompanionOrb: React.FC<FloatingCompanionOrbProps> = ({
  mode,
  orbState,
  companionName,
  onQuickNote,
  onQuickTask,
  onOpenVoice,
  onOpenChat,
}) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [clipboardFeedback, setClipboardFeedback] = useState('');

  const handleClipboardImport = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setDraft(text.trim());
        setClipboardFeedback('Imported from clipboard');
      } else {
        setClipboardFeedback('Clipboard is empty');
      }
    } catch {
      setClipboardFeedback('Paste directly into the box below');
    }
    setTimeout(() => setClipboardFeedback(''), 2500);
  };

  return (
    <div className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40">
      {open && (
        <div className="mb-3 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Quick {companionName} Panel
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              aria-label="Close quick panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenVoice();
              }}
              className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              Voice
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenChat();
              }}
              className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs font-medium cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Chat
            </button>
          </div>

          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Quick note, idea, or task..."
            className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--accent-primary)]"
          />

          {clipboardFeedback && (
            <p className="text-[11px] text-[var(--text-muted)]">{clipboardFeedback}</p>
          )}

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void handleClipboardImport()}
              className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Clipboard className="w-3.5 h-3.5" />
              Clipboard
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!draft.trim()}
                onClick={() => {
                  onQuickNote(draft.trim());
                  setDraft('');
                  setOpen(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                Save Note
              </button>
              <button
                type="button"
                disabled={!draft.trim()}
                onClick={() => {
                  onQuickTask(draft.trim());
                  setDraft('');
                  setOpen(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--accent-soft)] text-[11px] font-medium text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                Add Task
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <MaternalOrb
          state={orbState}
          mode={mode}
          size="sm"
          onClick={() => setOpen((v) => !v)}
          label={`Open ${companionName} quick assistant`}
        />
      </div>
    </div>
  );
};

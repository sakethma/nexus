import React, { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { COMPANION_MODES } from '../engine/maternalIntelligence.ts';
import type { CompanionMode, MainTab, MemoryItem, ThemeName } from '../types/nexus.ts';

interface CommandPaletteProps {
  open: boolean;
  memories: MemoryItem[];
  onClose: () => void;
  onSelectTab: (tab: MainTab) => void;
  onSelectMode: (mode: CompanionMode) => void;
  onSelectTheme: (theme: ThemeName) => void;
  onOpenVoice: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  memories,
  onClose,
  onSelectTab,
  onSelectMode,
  onSelectTheme,
  onOpenVoice,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const actions: Array<{ label: string; group: string; run: () => void }> = [
    { label: 'Go to Home & Daily Care', group: 'Navigate', run: () => onSelectTab('home') },
    { label: 'Go to Companion Assistant', group: 'Navigate', run: () => onSelectTab('assistant') },
    { label: 'Open Voice Sanctuary', group: 'Voice', run: onOpenVoice },
    { label: 'Go to MEMORA & Knowledge Graph', group: 'Navigate', run: () => onSelectTab('memory') },
    { label: 'Go to Agents, Automations & Research', group: 'Navigate', run: () => onSelectTab('agents') },
    { label: 'Go to Profile & Maternal Settings', group: 'Navigate', run: () => onSelectTab('profile') },
    ...COMPANION_MODES.map((m) => ({
      label: `Switch to ${m.label}`,
      group: 'Companion Mode',
      run: () => onSelectMode(m.id),
    })),
    ...(
      [
        ['cream', 'Theme: Warm Cream'],
        ['lavender', 'Theme: Soft Lavender'],
        ['peach', 'Theme: Peach'],
        ['rose', 'Theme: Rose'],
        ['amoled', 'Theme: AMOLED Black'],
      ] as Array<[ThemeName, string]>
    ).map(([id, label]) => ({
      label,
      group: 'Theme',
      run: () => onSelectTheme(id),
    })),
    ...memories.slice(0, 8).map((m) => ({
      label: `Memory: ${m.title}`,
      group: 'MEMORA',
      run: () => onSelectTab('memory'),
    })),
  ].filter((a) => !q || a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-[12vh] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-hairline)]">
          <Search className="w-4 h-4 text-[var(--text-muted)]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to screens, companion modes, themes, or memories..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border-hairline)]">
          {actions.length === 0 ? (
            <p className="p-6 text-center text-xs text-[var(--text-muted)]">No matching commands.</p>
          ) : (
            actions.map((a, i) => (
              <button
                key={`${a.label}-${i}`}
                type="button"
                onClick={() => {
                  a.run();
                  onClose();
                }}
                className="w-full px-4 py-3 text-left flex items-center justify-between gap-4 hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
              >
                <span className="text-sm text-[var(--text-primary)]">{a.label}</span>
                <span className="text-[11px] text-[var(--text-muted)]">{a.group}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

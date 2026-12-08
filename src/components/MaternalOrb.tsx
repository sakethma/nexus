import React from 'react';
import { Mic, Volume2, Pause, ShieldAlert } from 'lucide-react';
import type { CompanionMode, OrbState } from '../types/nexus.ts';
import { COMPANION_MODES } from '../engine/maternalIntelligence.ts';

interface MaternalOrbProps {
  state: OrbState;
  mode: CompanionMode;
  size?: 'sm' | 'md' | 'lg';
  audioLevel?: number; // 0 to 1
  onClick?: () => void;
  label?: string;
}

const STATE_LABELS: Record<OrbState, string> = {
  idle: 'Here with you',
  listening: 'Listening closely',
  processing: 'Thinking gently',
  planning: 'Planning steps',
  executing: 'Running agents',
  speaking: 'Speaking',
  awaiting_approval: 'Waiting for your approval',
  comforting: 'Quiet company',
  sleep: 'Soft night calm',
  error: 'Something paused',
  offline: 'Offline local preview',
};

export const MaternalOrb: React.FC<MaternalOrbProps> = ({
  state,
  mode,
  size = 'md',
  audioLevel = 0,
  onClick,
  label,
}) => {
  const modeInfo = COMPANION_MODES.find((m) => m.id === mode) ?? COMPANION_MODES[0];
  const speedMs =
    state === 'listening' || state === 'speaking'
      ? 2200
      : state === 'processing' || state === 'planning' || state === 'executing'
        ? 1800
        : modeInfo.orbBreathMs;

  const dims =
    size === 'lg'
      ? { outer: 'w-52 h-52 sm:w-60 sm:h-60', core: 'w-32 h-32 sm:w-36 sm:h-36' }
      : size === 'sm'
        ? { outer: 'w-14 h-14', core: 'w-10 h-10' }
        : { outer: 'w-36 h-36 sm:w-44 sm:h-44', core: 'w-24 h-24 sm:w-28 sm:h-28' };

  const dynamicScale =
    state === 'listening' || state === 'speaking'
      ? 1 + Math.min(0.16, audioLevel * 0.22)
      : 1;

  const isBusy = state === 'processing' || state === 'planning' || state === 'executing';

  return (
    <div className="flex flex-col items-center gap-3 select-none">
      <button
        type="button"
        onClick={onClick}
        aria-label={label || `Companion Orb — ${STATE_LABELS[state]}`}
        style={{ ['--orb-speed' as string]: `${speedMs}ms` }}
        className={`relative ${dims.outer} flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)] transition-transform duration-200 active:scale-[0.97] cursor-pointer`}
      >
        {/* Ambient breathing halo */}
        <span
          className="absolute inset-0 rounded-full animate-orb-halo pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, var(--orb-glow) 0%, transparent 72%)',
          }}
        />

        {/* Delicate orbital ring during active planning/execution */}
        {isBusy && (
          <span
            className="absolute inset-2 rounded-full border border-dashed border-[var(--accent-primary)] opacity-55 animate-orb-spin pointer-events-none"
          />
        )}

        {/* Secondary warm aura */}
        <span
          className="absolute inset-4 rounded-full animate-orb-breathe pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 35% 30%, var(--orb-mid) 0%, var(--orb-core) 68%, transparent 100%)',
            opacity: state === 'sleep' ? 0.55 : 0.78,
            transform: `scale(${dynamicScale})`,
          }}
        />

        {/* Luminous core */}
        <span
          className={`relative ${dims.core} rounded-full flex items-center justify-center shadow-lg transition-transform duration-150`}
          style={{
            background:
              'radial-gradient(circle at 32% 28%, #ffffffb8 0%, var(--orb-mid) 32%, var(--orb-core) 82%, var(--accent-primary) 100%)',
            boxShadow: '0 14px 36px -10px var(--orb-glow)',
            transform: `scale(${dynamicScale})`,
          }}
        >
          {/* Subtle abstract lotus/embrace SVG motif */}
          <svg
            viewBox="0 0 64 64"
            className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M32 14 C39 24, 39 38, 32 48 C25 38, 25 24, 32 14 Z"
              fill="currentColor"
              className="text-white"
            />
            <path
              d="M16 34 C24 30, 32 34, 32 46 C23 44, 17 40, 16 34 Z"
              fill="currentColor"
              className="text-white"
            />
            <path
              d="M48 34 C40 30, 32 34, 32 46 C41 44, 47 40, 48 34 Z"
              fill="currentColor"
              className="text-white"
            />
          </svg>

          {size !== 'sm' && (
            <span className="relative z-10 text-white drop-shadow-sm">
              {state === 'listening' ? (
                <Mic className="w-6 h-6" />
              ) : state === 'speaking' ? (
                <Volume2 className="w-6 h-6" />
              ) : state === 'awaiting_approval' ? (
                <ShieldAlert className="w-6 h-6" />
              ) : isBusy ? (
                <Pause className="w-5 h-5 opacity-80" />
              ) : null}
            </span>
          )}
        </span>
      </button>

      {size !== 'sm' && (
        <div className="text-center">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            {label || STATE_LABELS[state]}
          </p>
        </div>
      )}
    </div>
  );
};

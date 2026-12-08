import React, { useState } from 'react';
import {
  Cloud,
  Download,
  HeartHandshake,
  LogIn,
  LogOut,
  Plus,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import { MATERNAL_STYLES, VOICE_PROFILES } from '../engine/maternalIntelligence.ts';
import type {
  AuditLog,
  DevTelemetryEntry,
  MaternalSettings,
  PrimaryLanguage,
  ThemeName,
} from '../types/nexus.ts';

interface ProfileSettingsViewProps {
  settings: MaternalSettings;
  userEmail: string | null;
  userDisplayName: string | null;
  isAuthenticated: boolean;
  authLoading: boolean;
  syncStatus: string;
  auditLogs: AuditLog[];
  telemetry: DevTelemetryEntry[];
  onChangeSettings: (next: MaternalSettings) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onExportData: () => void;
  onLoadStarterPack: () => Promise<void>;
}

const THEME_SWATCHES: Array<{ id: ThemeName; label: string; bg: string; accent: string }> = [
  { id: 'cream', label: 'Warm Cream', bg: '#fbf7f0', accent: '#c26d4a' },
  { id: 'lavender', label: 'Soft Lavender', bg: '#f7f5fb', accent: '#7253b5' },
  { id: 'peach', label: 'Peach', bg: '#fff6f0', accent: '#d1653e' },
  { id: 'rose', label: 'Rose', bg: '#fdf5f7', accent: '#b84f6c' },
  { id: 'amoled', label: 'AMOLED Black', bg: '#000000', accent: '#9d7bfa' },
];

const NICKNAME_PRESETS = ['Bangaram', 'Nanna', 'Kannayya', 'Bujji', 'Chinna', 'Kanna', 'My child'];

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  settings,
  userEmail,
  userDisplayName,
  isAuthenticated,
  authLoading,
  syncStatus,
  auditLogs,
  telemetry,
  onChangeSettings,
  onSignIn,
  onSignOut,
  onExportData,
  onLoadStarterPack,
}) => {
  const [topicInput, setTopicInput] = useState('');
  const [showDevConsole, setShowDevConsole] = useState(false);

  const patch = <K extends keyof MaternalSettings>(key: K, value: MaternalSettings[K]) => {
    onChangeSettings({ ...settings, [key]: value });
  };

  const addAvoidTopic = () => {
    const clean = topicInput.trim();
    if (!clean || settings.topicsToAvoid.includes(clean)) return;
    patch('topicsToAvoid', [...settings.topicsToAvoid, clean].slice(0, 20));
    setTopicInput('');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      <div>
        <p className="text-xs text-[var(--text-muted)]">
          Personalization, Cloud Sync, Emotional Safety &amp; Observability
        </p>
        <h1 className="font-display text-3xl font-semibold text-[var(--text-primary)] mt-1">
          Profile &amp; Maternal Settings
        </h1>
      </div>

      {/* Firebase Cloud Sync & Account */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-[var(--accent-primary)]" />
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              {isAuthenticated ? userDisplayName || 'Signed In' : 'Guest Session'}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {isAuthenticated
              ? `${userEmail} · Cloud Firestore sync active (${syncStatus})`
              : 'Sign in with Google to sync memories, journals, conversations, agents, and settings securely across devices.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={() => void onLoadStarterPack()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                Add Sample Pack
              </button>
              <button
                type="button"
                onClick={onExportData}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={authLoading}
              onClick={() => void onSignIn()}
              className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              {authLoading ? 'Signing in...' : 'Sign in with Google'}
            </button>
          )}
        </div>
      </section>

      {/* Theme Switcher */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
          Sanctuary Theme
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {THEME_SWATCHES.map((t) => {
            const active = settings.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => patch('theme', t.id)}
                className={`p-3.5 rounded-xl border text-left space-y-2.5 transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-6 h-6 rounded-full border border-black/15"
                    style={{ backgroundColor: t.bg }}
                  />
                  <span
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: t.accent }}
                  />
                </div>
                <p className="text-xs font-medium text-[var(--text-primary)]">{t.label}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Maternal Personality & Language */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-6">
        <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
          Maternal Personality &amp; Language
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Companion Name</span>
            <input
              type="text"
              value={settings.companionName}
              onChange={(e) => patch('companionName', e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
          </label>

          <div className="space-y-1.5">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Preferred Affectionate Nickname
              </span>
              <input
                type="text"
                value={settings.preferredNickname}
                onChange={(e) => patch('preferredNickname', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              />
            </label>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {NICKNAME_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => patch('preferredNickname', n)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                    settings.preferredNickname === n
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Conversational Style
            </span>
            <select
              value={settings.maternalStyle}
              onChange={(e) => patch('maternalStyle', e.target.value as MaternalSettings['maternalStyle'])}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            >
              {MATERNAL_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Primary Language</span>
            <select
              value={settings.primaryLanguage}
              onChange={(e) => patch('primaryLanguage', e.target.value as PrimaryLanguage)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            >
              <option value="tenglish">Mixed Telugu-English (Tenglish)</option>
              <option value="english">English (Warm Indian English)</option>
              <option value="telugu">Telugu</option>
              <option value="hindi">Hindi / Hinglish</option>
            </select>
          </label>
        </div>

        {settings.maternalStyle === 'custom' && (
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Custom Maternal Personality Instructions
            </span>
            <textarea
              rows={2}
              value={settings.customPersonaPrompt}
              onChange={(e) => patch('customPersonaPrompt', e.target.value)}
              placeholder="Describe the tone, expressions, and warmth you prefer..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
          </label>
        )}

        {/* Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
          {(
            [
              ['teluguMixLevel', 'Telugu-English Mixing Level', 0, 100, 5, '%'],
              ['affectionIntensity', 'Affection Warmth', 0, 100, 5, '%'],
              ['strictnessLevel', 'Playful Strictness Level', 0, 100, 5, '%'],
              ['humorLevel', 'Humor & Gentle Teasing', 0, 100, 5, '%'],
            ] as const
          ).map(([key, label, min, max, step, unit]) => (
            <label key={key} className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[var(--text-secondary)]">{label}</span>
                <span className="font-mono-tabular text-[var(--text-primary)]">
                  {settings[key]}
                  {unit}
                </span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={settings[key]}
                onChange={(e) => patch(key, Number(e.target.value))}
                className="w-full accent-[var(--accent-primary)]"
              />
            </label>
          ))}
        </div>

        {/* Voice & Schedule Settings */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-[var(--border-hairline)]">
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Voice Profile</span>
            <select
              value={settings.voiceProfile}
              onChange={(e) => patch('voiceProfile', e.target.value as MaternalSettings['voiceProfile'])}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
            >
              {VOICE_PROFILES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-[var(--text-secondary)]">Speaking Speed</span>
              <span className="font-mono-tabular">{settings.speakingSpeed.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.4}
              step={0.05}
              value={settings.speakingSpeed}
              onChange={(e) => patch('speakingSpeed', Number(e.target.value))}
              className="w-full accent-[var(--accent-primary)] mt-2"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Morning Greeting</span>
            <input
              type="time"
              value={settings.morningGreetingTime}
              onChange={(e) => patch('morningGreetingTime', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-tabular text-[var(--text-primary)]"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Bedtime Reminder</span>
            <input
              type="time"
              value={settings.bedtimeReminder}
              onChange={(e) => patch('bedtimeReminder', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-tabular text-[var(--text-primary)]"
            />
          </label>
        </div>

        {/* Permissions & Boundaries */}
        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
          <div className="flex flex-wrap gap-6">
            <label className="inline-flex items-center gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.emotionalMemoryEnabled}
                onChange={(e) => patch('emotionalMemoryEnabled', e.target.checked)}
                className="w-4 h-4 accent-[var(--accent-primary)]"
              />
              Allow Emotional Memory Recall
            </label>

            <label className="inline-flex items-center gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.scoldingEnabled}
                onChange={(e) => patch('scoldingEnabled', e.target.checked)}
                className="w-4 h-4 accent-[var(--accent-primary)]"
              />
              Allow Playful Affectionate Scolding
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Topics to Avoid (Boundaries)
            </span>
            <div className="flex gap-2">
              <input
                type="text"
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addAvoidTopic();
                  }
                }}
                placeholder="Add any sensitive topic NEXUS should avoid..."
                className="flex-1 px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={addAvoidTopic}
                className="min-h-[38px] inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
            {settings.topicsToAvoid.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {settings.topicsToAvoid.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() =>
                      patch(
                        'topicsToAvoid',
                        settings.topicsToAvoid.filter((t) => t !== topic)
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] cursor-pointer"
                  >
                    <span>{topic}</span>
                    <X className="w-3 h-3 text-[var(--text-muted)]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Emotional Safety Charter */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-3">
        <div className="flex items-center gap-2">
          <HeartHandshake className="w-5 h-5 text-[var(--accent-primary)]" />
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Emotional Safety &amp; Transparency Charter
          </h2>
        </div>
        <ul className="text-xs text-[var(--text-secondary)] space-y-1.5 leading-relaxed list-disc list-inside">
          <li>NEXUS is always transparent that it is an AI companion and never claims to be your biological mother or human.</li>
          <li>Emotional readings are always treated as uncertain — NEXUS asks gently rather than assuming how you feel.</li>
          <li>Zero covert monitoring: NEXUS never claims to know whether you ate or slept unless you explicitly log or tell it.</li>
          <li>NEXUS encourages healthy real-world relationships with family, friends, and professionals, and never creates guilt for stepping away.</li>
        </ul>
      </section>

      {/* Optional Developer Observability & Audit Console */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-[var(--accent-primary)]" />
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Audit Trail &amp; Developer Console
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowDevConsole((v) => !v)}
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
          >
            {showDevConsole ? 'Hide Details' : 'Inspect Logs'}
          </button>
        </div>

        {showDevConsole && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Permission &amp; Execution Audit ({auditLogs.length})
              </p>
              <div className="divide-y divide-[var(--border-hairline)] rounded-xl bg-[var(--bg-elevated)] p-3 max-h-60 overflow-y-auto">
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-3">No agent actions recorded yet.</p>
                ) : (
                  auditLogs.map((log) => (
                    <div key={log.id} className="py-2 first:pt-0 last:pb-0 text-xs space-y-0.5">
                      <div className="flex justify-between font-mono-tabular">
                        <span className="font-medium text-[var(--text-primary)]">{log.agentName}</span>
                        <span className="text-[var(--text-muted)]">
                          {log.riskLevel} · {log.status}
                        </span>
                      </div>
                      <p className="text-[var(--text-secondary)]">{log.summary}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Recent Gemini Endpoint Calls ({telemetry.length})
              </p>
              <div className="divide-y divide-[var(--border-hairline)] rounded-xl bg-[var(--bg-elevated)] p-3 max-h-60 overflow-y-auto">
                {telemetry.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-3">No API requests logged in this session.</p>
                ) : (
                  telemetry.map((t) => (
                    <div
                      key={t.id}
                      className="py-2 first:pt-0 last:pb-0 flex items-center justify-between text-xs font-mono-tabular"
                    >
                      <span className="text-[var(--text-primary)] truncate">{t.endpoint}</span>
                      <span className="text-[var(--text-muted)] shrink-0">
                        {t.model} · {t.durationMs}ms · {t.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  Droplets,
  Heart,
  MessageCircle,
  Mic,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Utensils,
  X,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  COMPANION_MODES,
  CheckInManager,
  ProactiveCareScheduler,
} from '../engine/maternalIntelligence.ts';
import { MOTHERLY_QUICK_PROMPTS } from '../data/starters.ts';
import type {
  CareLog,
  CompanionMode,
  JournalEntry,
  MaternalSettings,
  MemoryItem,
  OrbState,
  ProactiveSuggestion,
  TaskItem,
} from '../types/nexus.ts';
import { MaternalOrb } from './MaternalOrb.tsx';

interface HomeViewProps {
  settings: MaternalSettings;
  orbState: OrbState;
  careLog: CareLog;
  memories: MemoryItem[];
  tasks: TaskItem[];
  journalEntries: JournalEntry[];
  dismissedSuggestionIds: string[];
  dailyBriefing: string;
  briefingLoading: boolean;
  onModeChange: (mode: CompanionMode) => void;
  onUpdateCareLog: (next: CareLog) => void;
  onStartVoice: () => void;
  onQuickPrompt: (promptText: string) => void;
  onGenerateBriefing: () => void;
  onDismissSuggestion: (id: string) => void;
  onAddJournalEntry: (entry: {
    title: string;
    content: string;
    moodCue: JournalEntry['moodCue'];
    energyLevel: number;
    gratitude: string;
  }) => Promise<void>;
  onOpenTab: (tab: 'assistant' | 'memory' | 'agents' | 'profile') => void;
}

const MOOD_OPTIONS: JournalEntry['moodCue'][] = [
  'happiness',
  'neutral',
  'stress',
  'exhaustion',
  'sadness',
  'anxiety',
  'excitement',
  'overthinking',
  'playfulness',
];

export const HomeView: React.FC<HomeViewProps> = ({
  settings,
  orbState,
  careLog,
  memories,
  tasks,
  journalEntries,
  dismissedSuggestionIds,
  dailyBriefing,
  briefingLoading,
  onModeChange,
  onUpdateCareLog,
  onStartVoice,
  onQuickPrompt,
  onGenerateBriefing,
  onDismissSuggestion,
  onAddJournalEntry,
  onOpenTab,
}) => {
  const greeting = CheckInManager.getPersonalizedGreeting(settings);
  const completedTasksCount = tasks.filter((t) => t.status === 'done').length;

  const suggestions = ProactiveCareScheduler.buildSuggestions({
    settings,
    careLog,
    memories,
    completedTasksCount,
  }).filter((s) => !dismissedSuggestionIds.includes(s.id));

  const [showJournalForm, setShowJournalForm] = useState(false);
  const [journalTitle, setJournalTitle] = useState('');
  const [journalContent, setJournalContent] = useState('');
  const [journalMood, setJournalMood] = useState<JournalEntry['moodCue']>('neutral');
  const [journalEnergy, setJournalEnergy] = useState(6);
  const [journalGratitude, setJournalGratitude] = useState('');
  const [savingJournal, setSavingJournal] = useState(false);

  const handleSuggestionAction = (s: ProactiveSuggestion) => {
    if (s.id === 'care-water') {
      onUpdateCareLog({ ...careLog, waterGlasses: Math.min(20, careLog.waterGlasses + 1) });
      onDismissSuggestion(s.id);
    } else if (s.id === 'care-sleep') {
      onModeChange('sleep');
      onDismissSuggestion(s.id);
    } else if (s.category === 'study') {
      onModeChange('study_amma');
      onOpenTab('agents');
    } else if (s.id === 'care-celebrate') {
      onModeChange('celebration');
      onQuickPrompt('I completed my tasks today!');
    } else {
      onDismissSuggestion(s.id);
    }
  };

  const submitJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!journalTitle.trim() || !journalContent.trim()) return;
    setSavingJournal(true);
    try {
      await onAddJournalEntry({
        title: journalTitle.trim(),
        content: journalContent.trim(),
        moodCue: journalMood,
        energyLevel: journalEnergy,
        gratitude: journalGratitude.trim(),
      });
      setJournalTitle('');
      setJournalContent('');
      setJournalGratitude('');
      setShowJournalForm(false);
    } finally {
      setSavingJournal(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Hero Companion Presence */}
      <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span>{settings.companionName}</span>
              <span aria-hidden="true">·</span>
              <span>
                {COMPANION_MODES.find((m) => m.id === settings.activeMode)?.label}
              </span>
              <span aria-hidden="true">·</span>
              <span>AI Companion</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-[var(--text-primary)] leading-[1.15]">
              {greeting.headline}
            </h1>

            <p className="text-base text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              {greeting.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onStartVoice}
                className="min-h-[44px] inline-flex items-center gap-2.5 px-5 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-sm font-medium hover:bg-[var(--accent-primary-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                Talk to {settings.companionName}
              </button>

              <button
                type="button"
                onClick={() => onOpenTab('assistant')}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-sm font-medium hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                Open Chat
              </button>

              <button
                type="button"
                onClick={onGenerateBriefing}
                disabled={briefingLoading}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] text-[var(--text-secondary)] text-sm font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                {briefingLoading ? 'Preparing Briefing...' : 'Daily Briefing'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col items-center justify-center py-2">
            <MaternalOrb
              state={orbState}
              mode={settings.activeMode}
              size="lg"
              onClick={onStartVoice}
            />
          </div>
        </div>

        {/* Companion Mode Switcher */}
        <div className="mt-8 pt-6 border-t border-[var(--border-hairline)]">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Companion Mode
            </h2>
            <p className="text-xs text-[var(--text-muted)] hidden sm:block">
              {COMPANION_MODES.find((m) => m.id === settings.activeMode)?.description}
            </p>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {COMPANION_MODES.map((m) => {
              const active = settings.activeMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onModeChange(m.id)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* AI Daily Briefing Display (when generated) */}
      {dailyBriefing && (
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Today&apos;s Briefing from {settings.companionName}
            </h2>
            <span className="text-xs text-[var(--text-muted)] font-mono-tabular">
              {careLog.dateKey}
            </span>
          </div>
          <div className="prose prose-sm max-w-none text-[var(--text-secondary)] leading-relaxed">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{dailyBriefing}</ReactMarkdown>
          </div>
        </section>
      )}

      {/* Two-Column Main Care & Proactive Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daily Care Dashboard */}
        <section className="lg:col-span-7 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Daily Care Check-In
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Log only what you want to share — {settings.companionName} never assumes unreported habits.
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-[var(--text-muted)]">
              {careLog.dateKey}
            </span>
          </div>

          {/* Water & Focus & Sleep Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[var(--bg-elevated)] space-y-3">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span className="font-medium">Water Intake</span>
                <Droplets className="w-4 h-4 text-[var(--accent-primary)]" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-semibold font-mono-tabular text-[var(--text-primary)]">
                  {careLog.waterGlasses}
                </span>
                <span className="text-xs text-[var(--text-muted)]">/ 8 glasses</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCareLog({
                      ...careLog,
                      waterGlasses: Math.max(0, careLog.waterGlasses - 1),
                    })
                  }
                  className="min-h-[36px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  -1
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCareLog({
                      ...careLog,
                      waterGlasses: Math.min(20, careLog.waterGlasses + 1),
                    })
                  }
                  className="min-h-[36px] flex-1 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium hover:bg-[var(--accent-primary-hover)] cursor-pointer"
                >
                  +1 Glass
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-elevated)] space-y-3">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span className="font-medium">Rest &amp; Sleep</span>
                <Moon className="w-4 h-4 text-[var(--accent-primary)]" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-semibold font-mono-tabular text-[var(--text-primary)]">
                  {careLog.sleepHours}h
                </span>
                <span className="text-xs text-[var(--text-muted)]">logged</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCareLog({
                      ...careLog,
                      sleepHours: Math.max(0, Number((careLog.sleepHours - 0.5).toFixed(1))),
                    })
                  }
                  className="min-h-[36px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                >
                  -0.5h
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCareLog({
                      ...careLog,
                      sleepHours: Math.min(16, Number((careLog.sleepHours + 0.5).toFixed(1))),
                    })
                  }
                  className="min-h-[36px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  +0.5h
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-elevated)] space-y-3">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span className="font-medium">Focus Time</span>
                <Clock className="w-4 h-4 text-[var(--accent-primary)]" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-semibold font-mono-tabular text-[var(--text-primary)]">
                  {careLog.focusMinutes}m
                </span>
                <span className="text-xs text-[var(--text-muted)]">today</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateCareLog({
                    ...careLog,
                    focusMinutes: careLog.focusMinutes + 25,
                  })
                }
                className="min-h-[36px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                Log +25m Sprint
              </button>
            </div>
          </div>

          {/* Meals Check-in */}
          <div className="pt-4 border-t border-[var(--border-hairline)]">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Meals Logged Today
              </span>
              <Utensils className="w-4 h-4 text-[var(--text-muted)]" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  ['breakfastDone', 'Breakfast'],
                  ['lunchDone', 'Lunch'],
                  ['dinnerDone', 'Dinner'],
                ] as const
              ).map(([field, label]) => {
                const checked = careLog[field];
                return (
                  <button
                    key={field}
                    type="button"
                    onClick={() => onUpdateCareLog({ ...careLog, [field]: !checked })}
                    className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      checked
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)]" />}
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Morning & Bedtime Schedule Summary */}
          <div className="pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
            <div className="flex items-center gap-2">
              <Sun className="w-4 h-4 text-[var(--accent-primary)]" />
              <span>Morning check-in</span>
              <span className="font-mono-tabular font-medium text-[var(--text-primary)]">
                {settings.morningGreetingTime}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Moon className="w-4 h-4 text-[var(--accent-primary)]" />
              <span>Bedtime cue</span>
              <span className="font-mono-tabular font-medium text-[var(--text-primary)]">
                {settings.bedtimeReminder}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenTab('profile')}
              className="text-[var(--accent-primary)] font-medium hover:underline cursor-pointer"
            >
              Adjust routines
            </button>
          </div>
        </section>

        {/* Proactive Care Suggestions & Quick Starters */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Gentle Check-Ins
              </h2>
              <span className="text-xs text-[var(--text-muted)]">
                {suggestions.length} active
              </span>
            </div>

            {suggestions.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)] py-3">
                All quiet right now, {settings.preferredNickname}. You are doing well — check in whenever you like.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {suggestions.map((s) => (
                  <div key={s.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                          {s.title}
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                          {s.message}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDismissSuggestion(s.id)}
                        aria-label={`Dismiss ${s.title}`}
                        className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSuggestionAction(s)}
                      className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      {s.actionLabel}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Motherly Quick Conversation Starters */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-3">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Start a Conversation
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tap any moment to speak with {settings.companionName} right away.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {MOTHERLY_QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp.label}
                  type="button"
                  onClick={() => onQuickPrompt(qp.text)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                >
                  {qp.label}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Emotional Journal Section */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Emotional Journal
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Private space to unload your thoughts and receive a gentle reflection from {settings.companionName}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowJournalForm((v) => !v)}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showJournalForm ? 'Close Entry' : 'New Reflection'}
          </button>
        </div>

        {showJournalForm && (
          <form
            onSubmit={submitJournal}
            className="p-5 rounded-xl bg-[var(--bg-elevated)] space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Title</span>
                <input
                  type="text"
                  required
                  value={journalTitle}
                  onChange={(e) => setJournalTitle(e.target.value)}
                  placeholder="How today felt..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Mood Cue
                  </span>
                  <select
                    value={journalMood}
                    onChange={(e) => setJournalMood(e.target.value as JournalEntry['moodCue'])}
                    className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)]"
                  >
                    {MOOD_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Energy ({journalEnergy}/10)
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={journalEnergy}
                    onChange={(e) => setJournalEnergy(Number(e.target.value))}
                    className="w-full accent-[var(--accent-primary)] mt-2"
                  />
                </label>
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                What is on your mind?
              </span>
              <textarea
                rows={3}
                required
                value={journalContent}
                onChange={(e) => setJournalContent(e.target.value)}
                placeholder="Write freely — no pressure to organize it neatly."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                One small thing you appreciated today (optional)
              </span>
              <input
                type="text"
                value={journalGratitude}
                onChange={(e) => setJournalGratitude(e.target.value)}
                placeholder="Warm tea, solving a bug, calling a friend..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowJournalForm(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingJournal}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
              >
                {savingJournal ? 'Saving & Reflecting...' : 'Save Entry'}
              </button>
            </div>
          </form>
        )}

        {journalEntries.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <BookOpen className="w-6 h-6 mx-auto text-[var(--text-muted)]" />
            <p className="text-sm text-[var(--text-secondary)]">
              No journal reflections yet. Write your first entry whenever you want to pause and reflect.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)]">
            {journalEntries.slice(0, 4).map((entry) => (
              <article key={entry.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {entry.title}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] font-mono-tabular">
                    <span>{entry.moodCue.replace('_', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>Energy {entry.energyLevel}/10</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(entry.createdAtMs).toLocaleDateString()}</span>
                  </div>
                </div>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {entry.content}
                </p>
                {entry.ammaReflection && (
                  <div className="mt-2 p-3.5 rounded-xl bg-[var(--bg-elevated)] flex items-start gap-2.5">
                    <Heart className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                      <span className="font-semibold">{settings.companionName}: </span>
                      {entry.ammaReflection}
                    </p>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ExternalLink,
  Globe,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Workflow,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  compileWorkflowApi,
  generateStudyDeckApi,
  runOrchestratorApi,
  runResearchApi,
} from '../lib/api.ts';
import type {
  AgentExecutionStep,
  AgentWorkspaceSubTab,
  CitationItem,
  CustomAgent,
  MaternalSettings,
  MemoryItem,
  StudyDeck,
  TaskItem,
  WorkflowItem,
} from '../types/nexus.ts';

interface AgentsWorkspaceViewProps {
  settings: MaternalSettings;
  agents: CustomAgent[];
  memories: MemoryItem[];
  tasks: TaskItem[];
  workflows: WorkflowItem[];
  studyDecks: StudyDeck[];
  activeAbortController: React.MutableRefObject<AbortController | null>;
  onCreateAgent: (agent: Omit<CustomAgent, 'id' | 'ownerId'>) => Promise<void>;
  onDeleteAgent: (id: string) => Promise<void>;
  onCreateWorkflow: (wf: Omit<WorkflowItem, 'id' | 'ownerId' | 'createdAtMs'>) => Promise<void>;
  onUpdateWorkflowState: (id: string, enabled: boolean, lastRunStatus: WorkflowItem['lastRunStatus']) => Promise<void>;
  onDeleteWorkflow: (id: string) => Promise<void>;
  onCreateTask: (task: Omit<TaskItem, 'id' | 'ownerId' | 'createdAtMs'>) => Promise<void>;
  onUpdateTaskStatus: (id: string, status: TaskItem['status']) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onSaveMemory: (item: Omit<MemoryItem, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>) => Promise<void>;
  onSaveStudyDeck: (deck: StudyDeck, isNew: boolean) => Promise<void>;
  onLogFocusMinutes: (mins: number) => void;
  onLogAudit: (entry: {
    actionType: string;
    agentName: string;
    summary: string;
    riskLevel: 'low' | 'medium' | 'high' | 'restricted';
    status: 'approved' | 'completed' | 'blocked' | 'canceled' | 'error';
  }) => Promise<void>;
  onRecordTelemetry: (endpoint: string, model: string, durationMs: number, status: 'ok' | 'error' | 'aborted') => void;
}

export const AgentsWorkspaceView: React.FC<AgentsWorkspaceViewProps> = ({
  settings,
  agents,
  memories,
  tasks,
  workflows,
  studyDecks,
  activeAbortController,
  onCreateAgent,
  onDeleteAgent,
  onCreateWorkflow,
  onUpdateWorkflowState,
  onDeleteWorkflow,
  onCreateTask,
  onUpdateTaskStatus,
  onDeleteTask,
  onSaveMemory,
  onSaveStudyDeck,
  onLogFocusMinutes,
  onLogAudit,
  onRecordTelemetry,
}) => {
  const [subTab, setSubTab] = useState<AgentWorkspaceSubTab>('orchestrator');

  // --- Orchestrator State ---
  const [goalInput, setGoalInput] = useState('');
  const [orchLoading, setOrchLoading] = useState(false);
  const [orchError, setOrchError] = useState<string | null>(null);
  const [orchResult, setOrchResult] = useState<{
    riskLevel: 'low' | 'medium' | 'high' | 'restricted';
    requiresApproval: boolean;
    approvalPreview?: string;
    blockedReason?: string;
    steps: AgentExecutionStep[];
    consolidatedOutput: string;
    suggestedTasks?: Array<{ title: string; priority: 'low' | 'medium' | 'high'; project: string }>;
    suggestedMemory?: { title: string; summary: string; tags: string[] };
  } | null>(null);

  // --- Agent Studio State ---
  const [showAgentForm, setShowAgentForm] = useState(false);
  const [agentName, setAgentName] = useState('');
  const [agentRole, setAgentRole] = useState('');
  const [agentDesc, setAgentDesc] = useState('');
  const [agentPrompt, setAgentPrompt] = useState('');
  const [agentRisk, setAgentRisk] = useState<CustomAgent['riskLevel']>('low');

  // --- Automation State ---
  const [wfInstruction, setWfInstruction] = useState('');
  const [wfLoading, setWfLoading] = useState(false);
  const [wfError, setWfError] = useState<string | null>(null);

  // --- Research State ---
  const [researchQuery, setResearchQuery] = useState('');
  const [researchDepth, setResearchDepth] = useState<'quick' | 'standard' | 'deep'>('standard');
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [researchReport, setResearchReport] = useState('');
  const [researchCitations, setResearchCitations] = useState<CitationItem[]>([]);

  // --- Learning Studio State ---
  const [studySubject, setStudySubject] = useState('');
  const [studyNotes, setStudyNotes] = useState('');
  const [studyLoading, setStudyLoading] = useState(false);
  const [studyError, setStudyError] = useState<string | null>(null);
  const [activeDeckId, setActiveDeckId] = useState<string>(studyDecks[0]?.id || '');
  const [flippedCardIds, setFlippedCardIds] = useState<Record<string, boolean>>({});
  const [studyEncouragement, setStudyEncouragement] = useState('');
  const [revisionPlan, setRevisionPlan] = useState<string[]>([]);

  // --- Productivity & Pomodoro State ---
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskProject, setNewTaskProject] = useState('Personal');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskItem['priority']>('medium');
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          onLogFocusMinutes(25);
          return 25 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, onLogFocusMinutes]);

  const executeOrchestrator = async (approvedHighRisk = false) => {
    if (!goalInput.trim()) return;
    setOrchLoading(true);
    setOrchError(null);
    const controller = new AbortController();
    activeAbortController.current = controller;
    const started = performance.now();

    try {
      const enabledAgents = agents.filter((a) => a.enabled);
      const res = await runOrchestratorApi({
        goal: goalInput.trim(),
        selectedAgents: enabledAgents.map((a) => ({
          name: a.name,
          role: a.role,
          systemPrompt: a.systemPrompt,
          riskLevel: a.riskLevel,
        })),
        settings,
        memories,
        approvedHighRisk,
        signal: controller.signal,
      });
      setOrchResult(res);
      onRecordTelemetry('/api/agents/run', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'ok');
      await onLogAudit({
        actionType: 'multi_agent_orchestration',
        agentName: 'Master Orchestrator',
        summary: goalInput.trim().slice(0, 200),
        riskLevel: res.riskLevel,
        status: res.blockedReason
          ? 'blocked'
          : res.requiresApproval
            ? 'approved'
            : 'completed',
      });
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        setOrchError('Execution halted via Emergency Stop.');
        onRecordTelemetry('/api/agents/run', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'aborted');
      } else {
        setOrchError(err instanceof Error ? err.message : 'Orchestrator run failed');
        onRecordTelemetry('/api/agents/run', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'error');
      }
    } finally {
      setOrchLoading(false);
      activeAbortController.current = null;
    }
  };

  const handleCompileWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wfInstruction.trim()) return;
    setWfLoading(true);
    setWfError(null);
    const started = performance.now();
    try {
      const compiled = await compileWorkflowApi(wfInstruction.trim());
      await onCreateWorkflow({
        ...compiled,
        enabled: true,
        lastRunStatus: compiled.approvalRequired ? 'awaiting_approval' : 'idle',
      });
      setWfInstruction('');
      onRecordTelemetry('/api/workflow/compile', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'ok');
    } catch (err) {
      setWfError(err instanceof Error ? err.message : 'Workflow compilation failed');
      onRecordTelemetry('/api/workflow/compile', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'error');
    } finally {
      setWfLoading(false);
    }
  };

  const handleRunResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!researchQuery.trim()) return;
    setResearchLoading(true);
    setResearchError(null);
    const controller = new AbortController();
    activeAbortController.current = controller;
    const started = performance.now();
    try {
      const res = await runResearchApi({
        query: researchQuery.trim(),
        depth: researchDepth,
        settings,
        signal: controller.signal,
      });
      setResearchReport(res.reportMarkdown);
      setResearchCitations(res.citations);
      onRecordTelemetry('/api/research/run', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'ok');
    } catch (err) {
      setResearchError(err instanceof Error ? err.message : 'Research failed');
      onRecordTelemetry('/api/research/run', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'error');
    } finally {
      setResearchLoading(false);
      activeAbortController.current = null;
    }
  };

  const handleGenerateStudyDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studySubject.trim() && !studyNotes.trim()) return;
    setStudyLoading(true);
    setStudyError(null);
    const started = performance.now();
    try {
      const res = await generateStudyDeckApi({
        subject: studySubject.trim() || 'Study Session',
        sourceText: studyNotes.trim(),
        language: settings.primaryLanguage,
      });
      const deck: StudyDeck = {
        id: `deck_${Date.now()}`,
        ownerId: settings.ownerId,
        subject: res.subject,
        title: res.title,
        masteryPct: 0,
        cards: res.cards.map((c, idx) => ({
          id: c.id || `card_${idx}`,
          front: c.front,
          back: c.back,
          known: false,
        })),
        createdAtMs: Date.now(),
      };
      await onSaveStudyDeck(deck, true);
      setActiveDeckId(deck.id);
      setStudyEncouragement(res.encouragement);
      setRevisionPlan(res.revisionPlan || []);
      setStudySubject('');
      setStudyNotes('');
      onRecordTelemetry('/api/learning/generate', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'ok');
    } catch (err) {
      setStudyError(err instanceof Error ? err.message : 'Study deck generation failed');
      onRecordTelemetry('/api/learning/generate', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'error');
    } finally {
      setStudyLoading(false);
    }
  };

  const activeDeck = studyDecks.find((d) => d.id === activeDeckId) ?? studyDecks[0] ?? null;

  const toggleCardKnown = async (deck: StudyDeck, cardId: string) => {
    const nextCards = deck.cards.map((c) => (c.id === cardId ? { ...c, known: !c.known } : c));
    const knownCount = nextCards.filter((c) => c.known).length;
    const masteryPct = nextCards.length > 0 ? Math.round((knownCount / nextCards.length) * 100) : 0;
    await onSaveStudyDeck({ ...deck, cards: nextCards, masteryPct }, false);
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div>
        <p className="text-xs text-[var(--text-muted)]">
          NEXUS Intelligence Core · Risk-Gated Multi-Agent &amp; Productivity Hub
        </p>
        <h1 className="font-display text-3xl font-semibold text-[var(--text-primary)] mt-1">
          Agents &amp; Workspaces
        </h1>
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] overflow-x-auto">
        {(
          [
            ['orchestrator', 'Orchestrator'],
            ['studio', 'Agent Studio'],
            ['automation', 'Automations'],
            ['research', 'Research'],
            ['learning', 'Study Studio'],
            ['productivity', 'Tasks & Focus'],
          ] as Array<[AgentWorkspaceSubTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === id
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 1. Multi-Agent Orchestrator */}
      {subTab === 'orchestrator' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Master Orchestrator
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Describe a multi-step goal. NEXUS observes context, delegates to active specialists ({agents.filter((a) => a.enabled).length} active), enforces risk approval gates, and reports verified results.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                placeholder="e.g., Plan my 5-day Distributed Systems revision schedule and extract 3 study tasks..."
                className="flex-1 px-4 py-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="button"
                disabled={!goalInput.trim() || orchLoading}
                onClick={() => void executeOrchestrator(false)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-sm font-medium hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4" />
                {orchLoading ? 'Orchestrating...' : 'Run Goal'}
              </button>
            </div>
            {orchError && <p className="text-xs text-[var(--status-danger)]">{orchError}</p>}
          </section>

          {orchResult && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Execution Pipeline Steps */}
              <section className="lg:col-span-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    Execution Trace
                  </h3>
                  <span className="text-xs font-mono-tabular text-[var(--text-muted)] capitalize">
                    Risk: {orchResult.riskLevel}
                  </span>
                </div>

                {orchResult.blockedReason && (
                  <div className="p-4 rounded-xl border border-[var(--status-danger)] bg-[var(--bg-elevated)] space-y-1">
                    <p className="text-xs font-semibold text-[var(--status-danger)] flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4" />
                      Blocked by Privacy Guardian
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">{orchResult.blockedReason}</p>
                  </div>
                )}

                {orchResult.requiresApproval && !orchResult.blockedReason && (
                  <div className="p-4 rounded-xl border border-[var(--status-warn)] bg-[var(--bg-elevated)] space-y-3">
                    <p className="text-xs font-semibold text-[var(--status-warn)]">
                      High-Risk Approval Required
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {orchResult.approvalPreview || 'Please review the proposed steps before authorizing execution.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => void executeOrchestrator(true)}
                      className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium cursor-pointer"
                    >
                      Approve &amp; Execute
                    </button>
                  </div>
                )}

                <ol className="divide-y divide-[var(--border-hairline)]">
                  {orchResult.steps.map((step, i) => (
                    <li key={`${step.phase}-${i}`} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {i + 1}. {step.phase} · {step.agentName}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--text-muted)] capitalize">
                          {step.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {step.detail}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>

              {/* Consolidated Output */}
              <section className="lg:col-span-7 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Consolidated Result
                </h3>
                <div className="prose prose-sm max-w-none text-[var(--text-primary)] leading-relaxed">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {orchResult.consolidatedOutput}
                  </ReactMarkdown>
                </div>

                {orchResult.suggestedTasks && orchResult.suggestedTasks.length > 0 && (
                  <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
                    <p className="text-xs font-semibold text-[var(--text-secondary)]">
                      Actionable Tasks Extracted
                    </p>
                    <div className="space-y-2">
                      {orchResult.suggestedTasks.map((t, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-elevated)]"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                              {t.title}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {t.project} · {t.priority} priority
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void onCreateTask({
                                title: t.title,
                                description: 'Extracted by NEXUS Orchestrator',
                                status: 'todo',
                                priority: t.priority,
                                project: t.project,
                                dueDate: '',
                                estimateMins: 30,
                              })
                            }
                            className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] shrink-0 cursor-pointer"
                          >
                            Add Task
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {orchResult.suggestedMemory?.title && (
                  <div className="pt-3 border-t border-[var(--border-hairline)]">
                    <button
                      type="button"
                      onClick={() =>
                        void onSaveMemory({
                          title: orchResult.suggestedMemory!.title,
                          summary: orchResult.suggestedMemory!.summary,
                          content: orchResult.consolidatedOutput.slice(0, 2000),
                          memoryType: 'project',
                          sourceType: 'note',
                          entityKind: 'project',
                          tags: orchResult.suggestedMemory!.tags || [],
                          relatedIds: [],
                          deadline: '',
                          importance: 7,
                        })
                      }
                      className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      Save &ldquo;{orchResult.suggestedMemory.title}&rdquo; to MEMORA
                    </button>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* 2. Agent Studio */}
      {subTab === 'studio' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[var(--text-secondary)]">
              {agents.length} specialized agents available. Build custom no-code agents tailored to your workflow.
            </p>
            <button
              type="button"
              onClick={() => setShowAgentForm((v) => !v)}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create Custom Agent
            </button>
          </div>

          {showAgentForm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!agentName.trim() || !agentPrompt.trim()) return;
                await onCreateAgent({
                  name: agentName.trim(),
                  role: agentRole.trim() || 'Custom Specialist',
                  description: agentDesc.trim(),
                  systemPrompt: agentPrompt.trim(),
                  riskLevel: agentRisk,
                  tools: ['memory_lookup'],
                  enabled: true,
                });
                setAgentName('');
                setAgentRole('');
                setAgentDesc('');
                setAgentPrompt('');
                setShowAgentForm(false);
              }}
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
            >
              <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                New Custom Agent
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  placeholder="Agent Name (e.g., Interview Coach)"
                  className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                />
                <input
                  type="text"
                  required
                  value={agentRole}
                  onChange={(e) => setAgentRole(e.target.value)}
                  placeholder="Role (e.g., System design practice)"
                  className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                />
                <select
                  value={agentRisk}
                  onChange={(e) => setAgentRisk(e.target.value as CustomAgent['riskLevel'])}
                  className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                >
                  <option value="low">Low Risk (Read/Plan)</option>
                  <option value="medium">Medium Risk (Internal Edits)</option>
                  <option value="high">High Risk (Approval Required)</option>
                </select>
              </div>
              <input
                type="text"
                value={agentDesc}
                onChange={(e) => setAgentDesc(e.target.value)}
                placeholder="Short description..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              />
              <textarea
                rows={3}
                required
                value={agentPrompt}
                onChange={(e) => setAgentPrompt(e.target.value)}
                placeholder="System instructions for this agent..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAgentForm(false)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium cursor-pointer"
                >
                  Save Agent
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {agents.map((agent) => (
              <div
                key={agent.id}
                className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Bot className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        {agent.name}
                      </h3>
                    </div>
                    {!agent.isBuiltin && (
                      <button
                        type="button"
                        onClick={() => void onDeleteAgent(agent.id)}
                        className="p-1 text-[var(--text-muted)] hover:text-[var(--status-danger)] cursor-pointer"
                        aria-label={`Delete ${agent.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    {agent.role} · {agent.riskLevel} risk
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {agent.description || agent.systemPrompt}
                  </p>
                </div>

                <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)]">
                    {agent.isBuiltin ? 'Built-in Specialist' : 'Custom Agent'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setGoalInput(`Ask ${agent.name} to help with: `);
                      setSubTab('orchestrator');
                    }}
                    className="font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                  >
                    Test in Orchestrator
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Visual Automation Builder */}
      {subTab === 'automation' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCompileWorkflow}
            className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Workflow className="w-5 h-5 text-[var(--accent-primary)]" />
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Natural-Language Automation Builder
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Describe a routine in plain language. NEXUS compiles it into an editable, approval-gated node workflow.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={wfInstruction}
                onChange={(e) => setWfInstruction(e.target.value)}
                placeholder="Every evening at 9 PM, summarize my saved notes, list tomorrow's tasks, and prepare a briefing."
                className="flex-1 px-4 py-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              />
              <button
                type="submit"
                disabled={!wfInstruction.trim() || wfLoading}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-sm font-medium whitespace-nowrap disabled:opacity-45 cursor-pointer"
              >
                {wfLoading ? 'Compiling Nodes...' : 'Build Workflow'}
              </button>
            </div>
            {wfError && <p className="text-xs text-[var(--status-danger)]">{wfError}</p>}
          </form>

          <div className="space-y-4">
            {workflows.map((wf) => (
              <div
                key={wf.id}
                className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">{wf.name}</h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Trigger: {wf.triggerType} ({wf.triggerDetail}) · Status: {wf.lastRunStatus.replace('_', ' ')}
                    </p>
                    <p className="text-sm text-[var(--text-secondary)] mt-1.5">{wf.description}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateWorkflowState(wf.id, !wf.enabled, wf.lastRunStatus)
                      }
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                    >
                      {wf.enabled ? 'Enabled' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onUpdateWorkflowState(wf.id, wf.enabled, 'completed');
                        await onLogAudit({
                          actionType: 'workflow_dry_run',
                          agentName: 'Automation Agent',
                          summary: `Executed workflow "${wf.name}" (${wf.steps.length} nodes)`,
                          riskLevel: wf.approvalRequired ? 'high' : 'low',
                          status: 'completed',
                        });
                      }}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium cursor-pointer"
                    >
                      Dry-Run
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteWorkflow(wf.id)}
                      aria-label={`Delete ${wf.name}`}
                      className="p-2 text-[var(--text-muted)] hover:text-[var(--status-danger)] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Visual Node Flow */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  {wf.steps.map((node, idx) => (
                    <div
                      key={node.id || idx}
                      className="p-3.5 rounded-xl bg-[var(--bg-elevated)] space-y-1"
                    >
                      <p className="text-[11px] font-mono-tabular text-[var(--accent-primary)]">
                        0{idx + 1}. {node.kind.replace('_', ' ')}
                      </p>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        {node.label}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">{node.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Grounded Research Workspace */}
      {subTab === 'research' && (
        <div className="space-y-6">
          <form
            onSubmit={handleRunResearch}
            className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-[var(--accent-primary)]" />
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Autonomous Grounded Research
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Investigates sub-questions using live Google Search grounding and returns verified source links with structured comparisons.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={researchQuery}
                onChange={(e) => setResearchQuery(e.target.value)}
                placeholder="Compare Jetpack Compose vs React Native performance for local AI apps..."
                className="flex-1 px-4 py-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              />
              <select
                value={researchDepth}
                onChange={(e) => setResearchDepth(e.target.value as 'quick' | 'standard' | 'deep')}
                className="px-3.5 py-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)]"
              >
                <option value="quick">Quick Scan</option>
                <option value="standard">Standard Depth</option>
                <option value="deep">Deep Synthesis</option>
              </select>
              <button
                type="submit"
                disabled={!researchQuery.trim() || researchLoading}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-sm font-medium whitespace-nowrap disabled:opacity-45 cursor-pointer"
              >
                {researchLoading ? 'Researching...' : 'Investigate'}
              </button>
            </div>
            {researchError && <p className="text-xs text-[var(--status-danger)]">{researchError}</p>}
          </form>

          {researchReport && (
            <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Research Report
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    void onSaveMemory({
                      title: `Research: ${researchQuery.slice(0, 80)}`,
                      summary: researchReport.slice(0, 260),
                      content: researchReport.slice(0, 7500),
                      memoryType: 'semantic',
                      sourceType: 'document',
                      entityKind: 'document',
                      tags: ['research', 'cited'],
                      relatedIds: [],
                      deadline: '',
                      importance: 8,
                    })
                  }
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  Save to MEMORA
                </button>
              </div>

              <div className="prose prose-sm max-w-none text-[var(--text-primary)] leading-relaxed">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{researchReport}</ReactMarkdown>
              </div>

              {researchCitations.length > 0 && (
                <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    Verified Web Citations ({researchCitations.length})
                  </p>
                  <ul className="space-y-1.5">
                    {researchCitations.map((c, i) => (
                      <li key={`${c.uri}-${i}`}>
                        <a
                          href={c.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-primary)] hover:underline"
                        >
                          <span>{c.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* 5. Study Amma Learning Studio */}
      {subTab === 'learning' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleGenerateStudyDeck}
            className="lg:col-span-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[var(--accent-primary)]" />
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Study Amma Generator
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Enter any exam subject or paste rough notes to create interactive flashcards and a calm revision plan.
            </p>
            <input
              type="text"
              value={studySubject}
              onChange={(e) => setStudySubject(e.target.value)}
              placeholder="Subject (e.g., Operating Systems Deadlocks)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
            <textarea
              rows={4}
              value={studyNotes}
              onChange={(e) => setStudyNotes(e.target.value)}
              placeholder="Paste syllabus topics, lecture snippets, or questions you find confusing..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
            <button
              type="submit"
              disabled={studyLoading || (!studySubject.trim() && !studyNotes.trim())}
              className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-sm font-medium disabled:opacity-45 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {studyLoading ? 'Creating Flashcards...' : 'Generate Study Deck'}
            </button>
            {studyError && <p className="text-xs text-[var(--status-danger)]">{studyError}</p>}

            {studyEncouragement && (
              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] space-y-2">
                <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                  <span className="font-semibold">{settings.companionName}: </span>
                  {studyEncouragement}
                </p>
                {revisionPlan.length > 0 && (
                  <ol className="list-decimal list-inside text-xs text-[var(--text-secondary)] space-y-1">
                    {revisionPlan.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  {activeDeck ? activeDeck.title : 'Your Flashcards'}
                </h3>
                {activeDeck && (
                  <p className="text-xs text-[var(--text-muted)] font-mono-tabular">
                    {activeDeck.subject} · Mastery {activeDeck.masteryPct}%
                  </p>
                )}
              </div>

              {studyDecks.length > 1 && (
                <select
                  value={activeDeck?.id || ''}
                  onChange={(e) => setActiveDeckId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                >
                  {studyDecks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {!activeDeck ? (
              <p className="text-sm text-[var(--text-muted)] py-8">
                Generate your first study deck on the left to start practicing.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {activeDeck.cards.map((card) => {
                  const flipped = Boolean(flippedCardIds[card.id]);
                  return (
                    <div
                      key={card.id}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 flex flex-col justify-between gap-4 min-h-[152px]"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setFlippedCardIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                        }
                        className="text-left flex-1 cursor-pointer space-y-2"
                      >
                        <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                          {flipped ? 'Answer (tap to flip)' : 'Question (tap to reveal)'}
                        </span>
                        <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                          {flipped ? card.back : card.front}
                        </p>
                      </button>

                      <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between">
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {card.known ? 'Mastered' : 'Needs review'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void toggleCardKnown(activeDeck, card.id)}
                          className={`inline-flex items-center gap-1 text-xs font-medium cursor-pointer ${
                            card.known ? 'text-[var(--status-ok)]' : 'text-[var(--accent-primary)]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          {card.known ? 'Known' : 'Mark Known'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. Productivity Kanban & Focus Timer */}
      {subTab === 'productivity' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Add Task */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newTaskTitle.trim()) return;
                await onCreateTask({
                  title: newTaskTitle.trim(),
                  description: '',
                  status: 'todo',
                  priority: newTaskPriority,
                  project: newTaskProject.trim() || 'Personal',
                  dueDate: '',
                  estimateMins: 25,
                });
                setNewTaskTitle('');
              }}
              className="lg:col-span-8 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3"
            >
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Add Task
              </h2>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="What would you like to finish next?"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                />
                <input
                  type="text"
                  value={newTaskProject}
                  onChange={(e) => setNewTaskProject(e.target.value)}
                  placeholder="Project"
                  className="sm:w-32 px-3 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                />
                <select
                  value={newTaskPriority}
                  onChange={(e) => setNewTaskPriority(e.target.value as TaskItem['priority'])}
                  className="px-3 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
                <button
                  type="submit"
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  Add
                </button>
              </div>
            </form>

            {/* NEXUS Focus Pomodoro Timer */}
            <div className="lg:col-span-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  NEXUS Focus Sprint
                </p>
                <p className="text-3xl font-semibold font-mono-tabular text-[var(--text-primary)] mt-1">
                  {formatTimer(timerSeconds)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] cursor-pointer"
                  aria-label={timerRunning ? 'Pause timer' : 'Start timer'}
                >
                  {timerRunning ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSeconds(25 * 60);
                  }}
                  className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[var(--text-secondary)] cursor-pointer"
                  aria-label="Reset focus timer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* 3-Column Kanban */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(
              [
                ['todo', 'To Do'],
                ['in_progress', 'In Progress'],
                ['done', 'Completed'],
              ] as Array<[TaskItem['status'], string]>
            ).map(([colStatus, colLabel]) => {
              const colTasks = tasks.filter((t) => t.status === colStatus);
              return (
                <div
                  key={colStatus}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">{colLabel}</h3>
                    <span className="text-xs font-mono-tabular text-[var(--text-muted)]">
                      {colTasks.length}
                    </span>
                  </div>

                  {colTasks.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-6 text-center">No tasks here</p>
                  ) : (
                    <div className="space-y-2.5">
                      {colTasks.map((t) => (
                        <div
                          key={t.id}
                          className="p-3.5 rounded-xl bg-[var(--bg-elevated)] space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium text-[var(--text-primary)] leading-snug">
                              {t.title}
                            </p>
                            <button
                              type="button"
                              onClick={() => void onDeleteTask(t.id)}
                              className="p-1 text-[var(--text-muted)] hover:text-[var(--status-danger)] cursor-pointer"
                              aria-label={`Delete ${t.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {t.project} · {t.priority} priority
                          </p>
                          <div className="flex items-center gap-2 pt-1">
                            {colStatus !== 'todo' && (
                              <button
                                type="button"
                                onClick={() => void onUpdateTaskStatus(t.id, 'todo')}
                                className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                              >
                                To Do
                              </button>
                            )}
                            {colStatus !== 'in_progress' && (
                              <button
                                type="button"
                                onClick={() => void onUpdateTaskStatus(t.id, 'in_progress')}
                                className="text-[11px] text-[var(--accent-primary)] hover:underline cursor-pointer"
                              >
                                Start
                              </button>
                            )}
                            {colStatus !== 'done' && (
                              <button
                                type="button"
                                onClick={() => void onUpdateTaskStatus(t.id, 'done')}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--status-ok)] hover:underline cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Complete
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Brain,
  Command,
  Home,
  LogIn,
  MessageCircle,
  OctagonX,
  User as UserIcon,
} from 'lucide-react';
import {
  DEFAULT_MATERNAL_SETTINGS,
  EmotionalMemoryRepository,
  UserBoundaryManager,
} from './engine/maternalIntelligence.ts';
import {
  buildExternalAction,
  loadQuickContacts,
  looksLikeDeviceCommand,
  parseVoiceCommandFast,
  saveQuickContacts,
  type QuickContact,
  type VoiceActionCommand,
} from './engine/voiceCommands.ts';
import { BUILTIN_AGENTS, createStarterGuestData } from './data/starters.ts';
import {
  analyzeEmotionApi,
  generateDailyBriefingApi,
  parseVoiceCommandApi,
  reflectJournalApi,
  streamCompanionChatApi,
  synthesizeVoiceApi,
  transcribeAudioApi,
} from './lib/api.ts';
import {
  auth,
  createAuditLogDoc,
  createConversationDoc,
  createCustomAgentDoc,
  createJournalDoc,
  createMemoryDoc,
  createMessageDoc,
  createTaskDoc,
  createWorkflowDoc,
  deleteCustomAgentDoc,
  deleteMemoryDoc,
  deleteTaskDoc,
  deleteWorkflowDoc,
  listAuditLogs,
  listConversations,
  listCustomAgents,
  listJournalEntries,
  listMemories,
  listMessages,
  listStudyDecks,
  listTasks,
  listWorkflows,
  loadOrInitUserProfile,
  loadTodayCareLog,
  makeSafeId,
  onAuthStateChanged,
  saveCareLogDoc,
  saveStudyDeckDoc,
  saveUserSettings,
  signInWithGooglePopup,
  signOut,
  updateConversationDoc,
  updateMemoryDoc,
  updateTaskStatusDoc,
  updateWorkflowStateDoc,
  type User,
} from './lib/firebase.ts';
import type {
  AuditLog,
  CareLog,
  ChatMessage,
  CompanionMode,
  ConversationThread,
  CustomAgent,
  DevTelemetryEntry,
  JournalEntry,
  MainTab,
  MaternalSettings,
  MemoryItem,
  OrbState,
  StudyDeck,
  TaskItem,
  ThemeName,
  VoiceProfileName,
  WorkflowItem,
} from './types/nexus.ts';
import { HomeView } from './components/HomeView.tsx';
import { AssistantView } from './components/AssistantView.tsx';
import { MemoryView } from './components/MemoryView.tsx';
import { AgentsWorkspaceView } from './components/AgentsWorkspaceView.tsx';
import { ProfileSettingsView } from './components/ProfileSettingsView.tsx';
import { FloatingCompanionOrb } from './components/FloatingCompanionOrb.tsx';
import { CommandPalette } from './components/CommandPalette.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';

function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function App() {
  const todayKey = useMemo(() => getTodayDateKey(), []);
  const guestStarter = useMemo(() => createStarterGuestData('guest'), []);

  // Auth & Sync State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState('Local preview');

  // Navigation & Global UI
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [commandOpen, setCommandOpen] = useState(false);
  const [voiceSanctuaryOpen, setVoiceSanctuaryOpen] = useState(false);
  const [orbState, setOrbState] = useState<OrbState>('idle');
  const [toast, setToast] = useState<string | null>(null);

  // Domain State
  const [settings, setSettings] = useState<MaternalSettings>(DEFAULT_MATERNAL_SETTINGS);
  const [conversations, setConversations] = useState<ConversationThread[]>([
    {
      id: 'conv_welcome',
      ownerId: 'guest',
      title: 'With Amma',
      mode: 'amma',
      pinned: true,
      archived: false,
      lastPreview: 'Good morning, bangaram!',
      updatedAtMs: Date.now(),
    },
  ]);
  const [activeConversationId, setActiveConversationId] = useState<string>('conv_welcome');
  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessage[]>>({
    conv_welcome: [
      {
        id: 'msg_init_1',
        ownerId: 'guest',
        conversationId: 'conv_welcome',
        role: 'assistant',
        text: 'Namaste, bangaram! I am Amma inside NEXUS AI — here to help with your work, studies, and everyday life with warmth. Remember I am an AI companion, so you are always in control of what you share. Tell me how your day is going, or tap Voice Mode if you feel like talking.',
        mode: 'amma',
        createdAtMs: Date.now(),
      },
    ],
  });

  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [memories, setMemories] = useState<MemoryItem[]>(guestStarter.memories);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [careLog, setCareLog] = useState<CareLog>({
    id: `care_${todayKey}`,
    ownerId: 'guest',
    dateKey: todayKey,
    waterGlasses: 2,
    breakfastDone: false,
    lunchDone: false,
    dinnerDone: false,
    sleepHours: 7,
    focusMinutes: 25,
    notes: '',
  });
  const [dismissedSuggestions, setDismissedSuggestions] = useState<string[]>([]);
  const [dailyBriefing, setDailyBriefing] = useState('');
  const [briefingLoading, setBriefingLoading] = useState(false);

  const [tasks, setTasks] = useState<TaskItem[]>(guestStarter.tasks);
  const [customAgents, setCustomAgents] = useState<CustomAgent[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowItem[]>(guestStarter.workflows);
  const [studyDecks, setStudyDecks] = useState<StudyDeck[]>(guestStarter.studyDecks);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [telemetry, setTelemetry] = useState<DevTelemetryEntry[]>([]);
  const [quickContacts, setQuickContacts] = useState<QuickContact[]>(() => loadQuickContacts());
  const [pendingAction, setPendingAction] = useState<VoiceActionCommand | null>(null);

  // Refs for Abort, Audio Playback, and Debounced Saves
  const activeAbortRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const settingsDebounceRef = useRef<number | null>(null);
  const activeTimerRef = useRef<number | null>(null);

  const allAgents = useMemo(() => [...BUILTIN_AGENTS, ...customAgents], [customAgents]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const recordTelemetry = useCallback(
    (endpoint: string, model: string, durationMs: number, status: 'ok' | 'error' | 'aborted') => {
      setTelemetry((prev) => [
        {
          id: makeSafeId('tel'),
          endpoint,
          model,
          durationMs,
          status,
          timestampMs: Date.now(),
        },
        ...prev.slice(0, 29),
      ]);
    },
    []
  );

  // Sync HTML theme attribute & dark class
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    if (settings.theme === 'amoled') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings.theme]);

  // Global Cmd/Ctrl+K Command Palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Firebase Auth & Cloud Hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setSyncStatus('Local preview');
        return;
      }

      setSyncStatus('Syncing...');
      try {
        // 1. Ensure parent user profile exists first (Master Gate)
        const loadedProfile = await loadOrInitUserProfile(nextUser, {
          ...DEFAULT_MATERNAL_SETTINGS,
          ownerId: nextUser.uid,
          displayName: nextUser.displayName || 'Friend',
          email: nextUser.email || '',
        });
        setSettings(loadedProfile);

        // 2. Load bounded user collections in parallel
        const [
          convs,
          mems,
          journals,
          todayCare,
          userTasks,
          userAgents,
          userWfs,
          userDecks,
          userAudits,
        ] = await Promise.all([
          listConversations(nextUser.uid),
          listMemories(nextUser.uid),
          listJournalEntries(nextUser.uid),
          loadTodayCareLog(nextUser.uid, todayKey),
          listTasks(nextUser.uid),
          listCustomAgents(nextUser.uid),
          listWorkflows(nextUser.uid),
          listStudyDecks(nextUser.uid),
          listAuditLogs(nextUser.uid),
        ]);

        if (convs.length > 0) {
          setConversations(convs);
          setActiveConversationId(convs[0].id);
          const firstMsgs = await listMessages(nextUser.uid, convs[0].id);
          setMessagesByConv({ [convs[0].id]: firstMsgs });
        } else {
          const initConv: ConversationThread = {
            id: makeSafeId('conv'),
            ownerId: nextUser.uid,
            title: `With ${loadedProfile.companionName}`,
            mode: loadedProfile.activeMode,
            pinned: true,
            archived: false,
            lastPreview: 'Cloud-synced conversation ready',
            updatedAtMs: Date.now(),
          };
          await createConversationDoc(nextUser.uid, initConv);
          setConversations([initConv]);
          setActiveConversationId(initConv.id);
          setMessagesByConv({ [initConv.id]: [] });
        }

        setMemories(mems);
        setJournalEntries(journals);
        setCareLog(
          todayCare || {
            id: `care_${todayKey}`,
            ownerId: nextUser.uid,
            dateKey: todayKey,
            waterGlasses: 0,
            breakfastDone: false,
            lunchDone: false,
            dinnerDone: false,
            sleepHours: 0,
            focusMinutes: 0,
            notes: '',
          }
        );
        setTasks(userTasks);
        setCustomAgents(userAgents);
        setWorkflows(userWfs);
        setStudyDecks(userDecks);
        setAuditLogs(userAudits);
        setSyncStatus('Synced');
      } catch (err) {
        console.error('Cloud hydration error:', err);
        setSyncStatus('Sync paused — check permissions');
      }
    });

    return () => unsub();
  }, [todayKey]);

  // Debounced Firestore Settings Persistence
  const handleSettingsChange = useCallback(
    (next: MaternalSettings) => {
      setSettings(next);
      if (!user) return;
      if (settingsDebounceRef.current) window.clearTimeout(settingsDebounceRef.current);
      setSyncStatus('Saving...');
      settingsDebounceRef.current = window.setTimeout(async () => {
        try {
          await saveUserSettings(user.uid, next);
          setSyncStatus('Synced');
        } catch (err) {
          console.error(err);
          setSyncStatus('Save failed');
        }
      }, 1000);
    },
    [user]
  );

  // Stop Speaking
  const stopSpeaking = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  // Emergency Stop — cancels all active requests, streams, and voice playback immediately
  const handleEmergencyStop = useCallback(() => {
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }
    stopSpeaking();
    setIsStreaming(false);
    setStreamingText('');
    setOrbState('idle');
    showToast('Emergency Stop activated — all active operations halted.');
  }, [stopSpeaking, showToast]);

  // Expressive Maternal Voice Playback (Gemini 3.8 TTS WAV)
  const speakText = useCallback(
    async (text: string) => {
      stopSpeaking();
      setIsSpeaking(true);
      setOrbState('speaking');
      const started = performance.now();
      const controller = new AbortController();
      activeAbortRef.current = controller;

      try {
        const res = await synthesizeVoiceApi({
          text,
          settings,
          signal: controller.signal,
        });
        recordTelemetry('/api/voice/tts', 'gemini-3.8-flash-lite-tts', Math.round(performance.now() - started), 'ok');

        const audio = new Audio(`data:${res.mimeType};base64,${res.audioBase64}`);
        audio.playbackRate = res.playbackRate || settings.speakingSpeed || 1.0;
        audioRef.current = audio;

        audio.onended = () => {
          setIsSpeaking(false);
          setOrbState('idle');
          audioRef.current = null;
        };
        audio.onerror = () => {
          setIsSpeaking(false);
          setOrbState('idle');
          audioRef.current = null;
        };
        await audio.play();
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          recordTelemetry('/api/voice/tts', 'gemini-3.8-flash-lite-tts', Math.round(performance.now() - started), 'error');
          showToast(err instanceof Error ? err.message : 'Voice playback unavailable.');
        }
        setIsSpeaking(false);
        setOrbState('idle');
      } finally {
        if (activeAbortRef.current === controller) {
          activeAbortRef.current = null;
        }
      }
    },
    [settings, stopSpeaking, recordTelemetry, showToast]
  );

  // Conversation Selection (lazy-load Firestore messages)
  const handleSelectConversation = async (convId: string) => {
    setActiveConversationId(convId);
    if (user && !messagesByConv[convId]) {
      const conv = conversations.find((c) => c.id === convId);
      if (conv && !conv.isPrivate && convId !== 'conv_welcome') {
        try {
          const loaded = await listMessages(user.uid, convId);
          setMessagesByConv((prev) => ({ ...prev, [convId]: loaded }));
        } catch (err) {
          console.error('Failed to load messages:', err);
          showToast('Could not load conversation history right now.');
        }
      }
    }
  };

  const handleNewConversation = async (isPrivate = false) => {
    const newConv: ConversationThread = {
      id: makeSafeId('conv'),
      ownerId: user?.uid || 'guest',
      title: isPrivate ? 'Private Session' : `Chat · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      mode: settings.activeMode,
      pinned: false,
      archived: false,
      isPrivate,
      lastPreview: isPrivate ? 'Not saved to cloud' : 'Ready to listen',
      updatedAtMs: Date.now(),
    };
    setConversations((prev) => [newConv, ...prev]);
    setMessagesByConv((prev) => ({ ...prev, [newConv.id]: [] }));
    setActiveConversationId(newConv.id);
    if (user && !isPrivate) {
      try {
        await createConversationDoc(user.uid, newConv);
      } catch (err) {
        console.error('Failed to save new conversation:', err);
        setSyncStatus('Sync paused');
      }
    }
  };

  const handleTogglePinConversation = async (convId: string) => {
    const target = conversations.find((c) => c.id === convId);
    if (!target) return;
    const nextPinned = !target.pinned;
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, pinned: nextPinned } : c))
    );
    if (user && !target.isPrivate && convId !== 'conv_welcome') {
      try {
        await updateConversationDoc(user.uid, convId, { pinned: nextPinned });
      } catch (err) {
        console.error('Failed to pin conversation:', err);
      }
    }
  };

  // Core Companion Chat Streaming Flow
  const handleSendMessage = async (payload: {
    text: string;
    researchMode: boolean;
    imageDataUrl?: string;
    autoSpeak?: boolean;
  }) => {
    const { text, researchMode, imageDataUrl, autoSpeak } = payload;
    setChatError(null);
    stopSpeaking();

    const activeConv = conversations.find((c) => c.id === activeConversationId);
    let convId = activeConv ? activeConv.id : conversations[0]?.id || 'conv_welcome';
    const isPrivate = Boolean(activeConv?.isPrivate);

    // If signed in while still on the local guest conversation, create a cloud conversation first
    if (user && !isPrivate && convId === 'conv_welcome') {
      const cloudConv: ConversationThread = {
        id: makeSafeId('conv'),
        ownerId: user.uid,
        title: text.slice(0, 48) || `With ${settings.companionName}`,
        mode: settings.activeMode,
        pinned: false,
        archived: false,
        lastPreview: text.slice(0, 120),
        updatedAtMs: Date.now(),
      };
      try {
        await createConversationDoc(user.uid, cloudConv);
        convId = cloudConv.id;
        setConversations((prev) => [cloudConv, ...prev.filter((c) => c.id !== 'conv_welcome')]);
        setActiveConversationId(cloudConv.id);
      } catch (err) {
        console.error('Failed to initialize cloud conversation:', err);
      }
    }

    // Check user-configured avoided topics gently
    const avoided = UserBoundaryManager.matchesAvoidedTopic(text, settings.topicsToAvoid);
    if (avoided) {
      showToast(`Note: "${avoided}" is in your avoided topics list — responding gently.`);
    }

    const userMsg: ChatMessage = {
      id: makeSafeId('msg'),
      ownerId: user?.uid || 'guest',
      conversationId: convId,
      role: 'user',
      text,
      mode: settings.activeMode,
      imagePreview: imageDataUrl,
      createdAtMs: Date.now(),
    };

    const existingMsgs = messagesByConv[convId] || [];
    const nextHistory = [...existingMsgs, userMsg];
    setMessagesByConv((prev) => ({ ...prev, [convId]: nextHistory }));

    if (user && !isPrivate && convId !== 'conv_welcome') {
      try {
        await createMessageDoc(user.uid, userMsg);
        await updateConversationDoc(user.uid, convId, {
          title: existingMsgs.length <= 1 ? text.slice(0, 48) : activeConv?.title,
          lastPreview: text.slice(0, 120),
        });
      } catch (err) {
        console.error('Cloud message sync skipped:', err);
      }
    }

    setConversations((prev) =>
      prev.map((c) =>
        c.id === convId
          ? {
              ...c,
              title: existingMsgs.length <= 1 ? text.slice(0, 48) : c.title,
              lastPreview: text.slice(0, 120),
              updatedAtMs: Date.now(),
            }
          : c
      )
    );

    // Check for phone / app / in-app voice commands before normal streaming chat
    if (!researchMode && !imageDataUrl) {
      let resolvedCmd = parseVoiceCommandFast(text, quickContacts, settings);
      if (!resolvedCmd && looksLikeDeviceCommand(text)) {
        try {
          const aiCmd = await parseVoiceCommandApi({
            text,
            contacts: quickContacts.map((c) => ({ name: c.name, phone: c.phone })),
          });
          if (
            aiCmd.kind === 'call' ||
            aiCmd.kind === 'sms' ||
            aiCmd.kind === 'whatsapp' ||
            aiCmd.kind === 'email' ||
            aiCmd.kind === 'youtube' ||
            aiCmd.kind === 'maps' ||
            aiCmd.kind === 'spotify' ||
            aiCmd.kind === 'google_search' ||
            aiCmd.kind === 'open_url'
          ) {
            resolvedCmd = buildExternalAction(
              aiCmd.kind,
              {
                target: aiCmd.target,
                phone: aiCmd.phone,
                message: aiCmd.message,
                query: aiCmd.query,
                appName: aiCmd.appName,
                url: aiCmd.url,
              },
              quickContacts,
              settings
            );
          }
        } catch {
          resolvedCmd = null;
        }
      }

      if (resolvedCmd) {
        executeVoiceAction(resolvedCmd);
        const replyMsg: ChatMessage = {
          id: makeSafeId('msg'),
          ownerId: user?.uid || 'guest',
          conversationId: convId,
          role: 'assistant',
          text: resolvedCmd.confirmation,
          mode: settings.activeMode,
          createdAtMs: Date.now(),
        };
        setMessagesByConv((prev) => ({
          ...prev,
          [convId]: [...(prev[convId] || []), replyMsg],
        }));
        if (user && !isPrivate && convId !== 'conv_welcome') {
          try {
            await createMessageDoc(user.uid, replyMsg);
            await updateConversationDoc(user.uid, convId, {
              lastPreview: resolvedCmd.confirmation.slice(0, 120),
            });
          } catch (err) {
            console.error('Command reply sync skipped:', err);
          }
        }
        if (autoSpeak) {
          await speakText(resolvedCmd.confirmation);
        }
        return;
      }
    }

    setIsStreaming(true);
    setStreamingText('');
    setOrbState(researchMode ? 'planning' : 'processing');

    const controller = new AbortController();
    activeAbortRef.current = controller;
    const started = performance.now();

    try {
      // 1. Lightweight Emotional Context Analysis (non-blocking fallback if needed)
      let emotion = null;
      if (settings.activeMode !== 'professional') {
        try {
          emotion = await analyzeEmotionApi(text, controller.signal);
        } catch {
          emotion = null;
        }
      }

      // 2. Retrieve relevant MEMORA & emotional memories
      const relevantMemories = EmotionalMemoryRepository.selectRelevantMemories(
        memories,
        text,
        settings.emotionalMemoryEnabled && !isPrivate
      );

      // 3. Stream Companion Response from Gemini
      const { fullText, citations } = await streamCompanionChatApi({
        messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        settings,
        mode: settings.activeMode,
        emotion,
        memories: relevantMemories,
        careLog,
        researchMode,
        imageDataUrl,
        signal: controller.signal,
        onChunk: (chunk) => {
          setStreamingText((prev) => prev + chunk);
        },
      });

      recordTelemetry('/api/chat/stream', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'ok');

      const assistantMsg: ChatMessage = {
        id: makeSafeId('msg'),
        ownerId: user?.uid || 'guest',
        conversationId: convId,
        role: 'assistant',
        text: fullText,
        mode: settings.activeMode,
        emotionSignal: emotion?.possibleSignal,
        emotionNote:
          emotion && emotion.possibleSignal !== 'neutral'
            ? `${emotion.possibleSignal.replace('_', ' ')} (${emotion.uncertaintyLabel})`
            : undefined,
        citations: citations.length > 0 ? citations : undefined,
        createdAtMs: Date.now(),
      };

      setMessagesByConv((prev) => ({
        ...prev,
        [convId]: [...(prev[convId] || []), assistantMsg],
      }));
      setStreamingText('');

      if (user && !isPrivate && convId !== 'conv_welcome') {
        try {
          await createMessageDoc(user.uid, assistantMsg);
          await updateConversationDoc(user.uid, convId, {
            lastPreview: fullText.slice(0, 120),
          });
        } catch (err) {
          console.error('Assistant message cloud sync skipped:', err);
        }
      }

      setOrbState(settings.activeMode === 'sleep' ? 'sleep' : 'idle');

      if (autoSpeak && fullText.trim()) {
        await speakText(fullText);
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        recordTelemetry('/api/chat/stream', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'aborted');
      } else {
        const message = err instanceof Error ? err.message : 'Unable to reach Gemini companion.';
        setChatError(message);
        recordTelemetry('/api/chat/stream', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'error');
        setOrbState('error');
      }
    } finally {
      setIsStreaming(false);
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
      }
    }
  };

  // Care Log Update
  const handleUpdateCareLog = async (next: CareLog) => {
    setCareLog(next);
    if (user) {
      try {
        await saveCareLogDoc(user.uid, next);
      } catch (err) {
        console.error('Failed to sync care log:', err);
        setSyncStatus('Sync paused');
      }
    }
  };

  // Daily Briefing
  const handleGenerateBriefing = async () => {
    setBriefingLoading(true);
    const started = performance.now();
    try {
      const res = await generateDailyBriefingApi({
        settings,
        tasks: tasks.map((t) => ({
          title: t.title,
          status: t.status,
          priority: t.priority,
          dueDate: t.dueDate,
        })),
        memories: memories.map((m) => ({
          title: m.title,
          deadline: m.deadline,
          memoryType: m.memoryType,
        })),
        careLog,
      });
      setDailyBriefing(res.briefing);
      recordTelemetry('/api/briefing/generate', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'ok');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not generate briefing.');
      recordTelemetry('/api/briefing/generate', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'error');
    } finally {
      setBriefingLoading(false);
    }
  };

  // Journal Entry + Amma Reflection
  const handleAddJournalEntry = async (draft: {
    title: string;
    content: string;
    moodCue: JournalEntry['moodCue'];
    energyLevel: number;
    gratitude: string;
  }) => {
    let ammaReflection = '';
    try {
      const res = await reflectJournalApi({
        title: draft.title,
        content: draft.content,
        moodCue: draft.moodCue,
        settings,
      });
      ammaReflection = res.reflection;
    } catch {
      ammaReflection = '';
    }

    const entry: JournalEntry = {
      id: makeSafeId('jrn'),
      ownerId: user?.uid || 'guest',
      title: draft.title,
      content: draft.content,
      moodCue: draft.moodCue,
      energyLevel: draft.energyLevel,
      gratitude: draft.gratitude,
      ammaReflection,
      createdAtMs: Date.now(),
    };
    setJournalEntries((prev) => [entry, ...prev]);
    if (user) {
      try {
        await createJournalDoc(user.uid, entry);
      } catch (err) {
        console.error('Failed to sync journal entry:', err);
        setSyncStatus('Sync paused');
      }
    }
    showToast('Journal reflection saved.');
  };

  // Memory CRUD
  const handleAddMemory = async (
    item: Omit<MemoryItem, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
  ) => {
    const now = Date.now();
    const mem: MemoryItem = {
      ...item,
      id: makeSafeId('mem'),
      ownerId: user?.uid || 'guest',
      createdAtMs: now,
      updatedAtMs: now,
    };
    setMemories((prev) => [mem, ...prev]);
    if (user) {
      try {
        await createMemoryDoc(user.uid, mem);
      } catch (err) {
        console.error('Failed to sync memory:', err);
        setSyncStatus('Sync paused');
      }
    }
    showToast(`Saved "${mem.title}" to MEMORA.`);
  };

  const handleUpdateMemory = async (item: MemoryItem) => {
    setMemories((prev) => prev.map((m) => (m.id === item.id ? { ...item, updatedAtMs: Date.now() } : m)));
    if (user) {
      try {
        await updateMemoryDoc(user.uid, item);
      } catch (err) {
        console.error('Failed to update memory:', err);
        setSyncStatus('Sync paused');
      }
    }
    showToast('Memory updated.');
  };

  const handleDeleteMemory = async (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    if (user) {
      try {
        await deleteMemoryDoc(user.uid, id);
      } catch (err) {
        console.error('Failed to delete memory:', err);
        setSyncStatus('Sync paused');
      }
    }
    showToast('Memory deleted.');
  };

  // Tasks CRUD
  const handleCreateTask = async (task: Omit<TaskItem, 'id' | 'ownerId' | 'createdAtMs'>) => {
    const item: TaskItem = {
      ...task,
      id: makeSafeId('task'),
      ownerId: user?.uid || 'guest',
      createdAtMs: Date.now(),
    };
    setTasks((prev) => [item, ...prev]);
    if (user) {
      try {
        await createTaskDoc(user.uid, item);
      } catch (err) {
        console.error('Failed to sync task:', err);
        setSyncStatus('Sync paused');
      }
    }
    showToast(`Task added: ${item.title}`);
  };

  const handleUpdateTaskStatus = async (id: string, status: TaskItem['status']) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    if (user) {
      try {
        await updateTaskStatusDoc(user.uid, id, status);
      } catch (err) {
        console.error('Failed to update task status:', err);
        setSyncStatus('Sync paused');
      }
    }
    if (status === 'done') {
      showToast(`Well done, ${settings.preferredNickname}! Task marked complete.`);
    }
  };

  const handleDeleteTask = async (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (user) {
      try {
        await deleteTaskDoc(user.uid, id);
      } catch (err) {
        console.error('Failed to delete task:', err);
      }
    }
  };

  // Custom Agents CRUD
  const handleCreateAgent = async (agent: Omit<CustomAgent, 'id' | 'ownerId'>) => {
    const item: CustomAgent = {
      ...agent,
      id: makeSafeId('agent'),
      ownerId: user?.uid || 'guest',
    };
    setCustomAgents((prev) => [item, ...prev]);
    if (user) {
      try {
        await createCustomAgentDoc(user.uid, item);
      } catch (err) {
        console.error('Failed to sync custom agent:', err);
        setSyncStatus('Sync paused');
      }
    }
    showToast(`Agent "${item.name}" created.`);
  };

  const handleDeleteAgent = async (id: string) => {
    setCustomAgents((prev) => prev.filter((a) => a.id !== id));
    if (user) {
      try {
        await deleteCustomAgentDoc(user.uid, id);
      } catch (err) {
        console.error('Failed to delete custom agent:', err);
      }
    }
  };

  // Workflows CRUD
  const handleCreateWorkflow = async (
    wf: Omit<WorkflowItem, 'id' | 'ownerId' | 'createdAtMs'>
  ) => {
    const item: WorkflowItem = {
      ...wf,
      id: makeSafeId('wf'),
      ownerId: user?.uid || 'guest',
      createdAtMs: Date.now(),
    };
    setWorkflows((prev) => [item, ...prev]);
    if (user) {
      try {
        await createWorkflowDoc(user.uid, item);
      } catch (err) {
        console.error('Failed to sync workflow:', err);
        setSyncStatus('Sync paused');
      }
    }
    showToast(`Workflow "${item.name}" built.`);
  };

  const handleUpdateWorkflowState = async (
    id: string,
    enabled: boolean,
    lastRunStatus: WorkflowItem['lastRunStatus']
  ) => {
    setWorkflows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, enabled, lastRunStatus } : w))
    );
    if (user) {
      try {
        await updateWorkflowStateDoc(user.uid, id, { enabled, lastRunStatus });
      } catch (err) {
        console.error('Failed to update workflow state:', err);
      }
    }
  };

  const handleDeleteWorkflow = async (id: string) => {
    setWorkflows((prev) => prev.filter((w) => w.id !== id));
    if (user) {
      try {
        await deleteWorkflowDoc(user.uid, id);
      } catch (err) {
        console.error('Failed to delete workflow:', err);
      }
    }
  };

  // Study Decks
  const handleSaveStudyDeck = async (deck: StudyDeck, isNew: boolean) => {
    const item: StudyDeck = { ...deck, ownerId: user?.uid || 'guest' };
    setStudyDecks((prev) =>
      isNew ? [item, ...prev] : prev.map((d) => (d.id === item.id ? item : d))
    );
    if (user) {
      try {
        await saveStudyDeckDoc(user.uid, item, isNew);
      } catch (err) {
        console.error('Failed to sync study deck:', err);
        setSyncStatus('Sync paused');
      }
    }
  };

  // Audit Log
  const handleLogAudit = async (entry: {
    actionType: string;
    agentName: string;
    summary: string;
    riskLevel: 'low' | 'medium' | 'high' | 'restricted';
    status: 'approved' | 'completed' | 'blocked' | 'canceled' | 'error';
  }) => {
    const log: AuditLog = {
      ...entry,
      id: makeSafeId('audit'),
      ownerId: user?.uid || 'guest',
      createdAtMs: Date.now(),
    };
    setAuditLogs((prev) => [log, ...prev.slice(0, 39)]);
    if (user) {
      try {
        await createAuditLogDoc(user.uid, log);
      } catch (err) {
        console.error('Failed to sync audit log:', err);
      }
    }
  };

  const triggerAnchorLink = useCallback((href: string, external?: boolean) => {
    const a = document.createElement('a');
    a.href = href;
    if (external) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, []);

  const executeVoiceAction = useCallback(
    (cmd: VoiceActionCommand) => {
      if (cmd.kind === 'switch_mode' && cmd.mode) {
        handleSettingsChange({ ...settings, activeMode: cmd.mode });
        showToast(cmd.label);
        setPendingAction(null);
        return;
      }
      if (cmd.kind === 'switch_theme' && cmd.theme) {
        handleSettingsChange({ ...settings, theme: cmd.theme });
        showToast(cmd.label);
        setPendingAction(null);
        return;
      }
      if (cmd.kind === 'navigate_tab' && cmd.tab) {
        setActiveTab(cmd.tab);
        setVoiceSanctuaryOpen(false);
        showToast(cmd.label);
        setPendingAction(null);
        return;
      }
      if (cmd.kind === 'log_care' && cmd.careType === 'water') {
        void handleUpdateCareLog({ ...careLog, waterGlasses: careLog.waterGlasses + 1 });
        showToast(cmd.label);
        setPendingAction(null);
        return;
      }
      if (cmd.kind === 'add_task' && cmd.taskTitle) {
        void handleCreateTask({
          title: cmd.taskTitle,
          description: 'Added via voice command',
          status: 'todo',
          priority: 'medium',
          project: 'Voice Command',
          dueDate: '',
          estimateMins: 20,
        });
        setPendingAction(null);
        return;
      }
      if (cmd.kind === 'set_timer' && cmd.timerMinutes) {
        if (activeTimerRef.current) window.clearTimeout(activeTimerRef.current);
        const mins = cmd.timerMinutes;
        showToast(`Timer started for ${mins} min.`);
        activeTimerRef.current = window.setTimeout(() => {
          showToast(`Your ${mins}-minute timer is complete, ${settings.preferredNickname}!`);
          void speakText(`Your ${mins}-minute timer is done, ${settings.preferredNickname}!`);
        }, mins * 60 * 1000);
        setPendingAction(cmd);
        return;
      }

      // External phone / WhatsApp / SMS / YouTube / Maps / Spotify / App launch
      setPendingAction(cmd);
      if (cmd.href && !cmd.needsPhone) {
        triggerAnchorLink(cmd.href, cmd.external);
      }
      void handleLogAudit({
        actionType: `voice_command_${cmd.kind}`,
        agentName: 'Voice Command Router',
        summary: `${cmd.label} (${cmd.subtitle})`,
        riskLevel: cmd.kind === 'call' || cmd.kind === 'sms' || cmd.kind === 'whatsapp' ? 'medium' : 'low',
        status: 'completed',
      });
    },
    [settings, careLog, handleSettingsChange, showToast, speakText, triggerAnchorLink]
  );

  const handleAddQuickContact = (name: string, phone: string) => {
    const next: QuickContact[] = [
      { id: makeSafeId('ct'), name, phone },
      ...quickContacts.filter((c) => c.name.toLowerCase() !== name.toLowerCase()),
    ];
    setQuickContacts(next);
    saveQuickContacts(next);
    showToast(`Saved ${name} to Quick Contacts.`);
  };

  const handleDeleteQuickContact = (id: string) => {
    const next = quickContacts.filter((c) => c.id !== id);
    setQuickContacts(next);
    saveQuickContacts(next);
  };

  const handleSaveContactAndResolve = (
    contactName: string,
    phone: string,
    action: VoiceActionCommand
  ) => {
    const updatedContacts: QuickContact[] = [
      { id: makeSafeId('ct'), name: contactName, phone },
      ...quickContacts.filter((c) => c.name.toLowerCase() !== contactName.toLowerCase()),
    ];
    setQuickContacts(updatedContacts);
    saveQuickContacts(updatedContacts);

    const kind =
      action.kind === 'whatsapp' || action.kind === 'sms' ? action.kind : 'call';
    const resolved = buildExternalAction(
      kind,
      { target: contactName, phone, message: action.message },
      updatedContacts,
      settings
    );
    setPendingAction(resolved);
    if (resolved.href) {
      triggerAnchorLink(resolved.href, resolved.external);
    }
    showToast(`Saved ${contactName} and launched ${resolved.label}.`);
  };

  // Auth Actions
  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithGooglePopup();
      showToast('Signed in — cloud sync active.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-in canceled or failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setSettings(DEFAULT_MATERNAL_SETTINGS);
      setConversations([
        {
          id: 'conv_welcome',
          ownerId: 'guest',
          title: 'With Amma',
          mode: 'amma',
          pinned: true,
          archived: false,
          lastPreview: 'Good morning, bangaram!',
          updatedAtMs: Date.now(),
        },
      ]);
      setActiveConversationId('conv_welcome');
      setMessagesByConv({
        conv_welcome: [
          {
            id: 'msg_init_1',
            ownerId: 'guest',
            conversationId: 'conv_welcome',
            role: 'assistant',
            text: 'Namaste, bangaram! I am Amma inside NEXUS AI — here to help with your work, studies, and everyday life with warmth. Remember I am an AI companion, so you are always in control of what you share. Tell me how your day is going, or tap Voice Mode if you feel like talking.',
            mode: 'amma',
            createdAtMs: Date.now(),
          },
        ],
      });
      setMemories(guestStarter.memories);
      setJournalEntries([]);
      setTasks(guestStarter.tasks);
      setCustomAgents([]);
      setWorkflows(guestStarter.workflows);
      setStudyDecks(guestStarter.studyDecks);
      setAuditLogs([]);
      showToast('Signed out — switched back to local preview.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not sign out.');
    }
  };

  const handleLoadStarterPack = async () => {
    if (!user) return;
    const starter = createStarterGuestData(user.uid);
    for (const m of starter.memories) {
      await handleAddMemory({
        title: m.title,
        summary: m.summary,
        content: m.content,
        memoryType: m.memoryType,
        sourceType: m.sourceType,
        entityKind: m.entityKind,
        tags: m.tags,
        relatedIds: [],
        deadline: m.deadline,
        importance: m.importance,
      });
    }
    for (const t of starter.tasks) {
      await handleCreateTask({
        title: t.title,
        description: t.description,
        status: t.status,
        priority: t.priority,
        project: t.project,
        dueDate: t.dueDate,
        estimateMins: t.estimateMins,
      });
    }
    showToast('Starter memories and tasks added to your cloud vault.');
  };

  const handleExportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings,
      memories,
      journalEntries,
      careLog,
      tasks,
      workflows,
      studyDecks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-mother-export-${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported your NEXUS data backup.');
  };

  const navItems: Array<{ id: MainTab; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
    { id: 'memory', label: 'Memory', icon: <Brain className="w-5 h-5" /> },
    { id: 'assistant', label: 'Assistant', icon: <MessageCircle className="w-5 h-5" /> },
    { id: 'agents', label: 'Agents', icon: <Bot className="w-5 h-5" /> },
    { id: 'profile', label: 'Profile', icon: <UserIcon className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar Rail */}
      <aside className="hidden lg:flex lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-5 justify-between z-30">
        <div className="space-y-6">
          <div className="px-2 flex items-center gap-2.5">
            <img
              src="/pwa-192x192.png"
              alt="NEXUS MOTHER icon"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-xl shadow-xs shrink-0"
            />
            <span className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
              NEXUS MOTHER
            </span>
          </div>

          <nav className="space-y-1" aria-label="Primary Navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <span className={active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}>
                    {item.icon}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="w-full min-h-[40px] flex items-center justify-between px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Command className="w-3.5 h-3.5" />
                Command Palette
              </span>
              <span className="font-mono-tabular text-[10px] text-[var(--text-muted)]">⌘K</span>
            </button>

            <PWAInstallButton />

            <button
              type="button"
              onClick={handleEmergencyStop}
              className="w-full min-h-[40px] flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--status-danger)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              <OctagonX className="w-4 h-4" />
              Emergency Stop
            </button>
          </div>
        </div>

        {/* Cloud Sync / Sign-in Footer */}
        <div className="pt-4 border-t border-[var(--border-hairline)]">
          {user ? (
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {user.displayName || settings.displayName}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                Cloud {syncStatus}
              </p>
            </button>
          ) : (
            <button
              type="button"
              disabled={!authReady || authLoading}
              onClick={() => void handleSignIn()}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              Sign in to Cloud Sync
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact Top Bar (Mobile + Desktop 3-Zone Contract) */}
        <header className="sticky top-0 z-30 h-[52px] lg:h-16 px-4 sm:px-6 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md flex items-center justify-between gap-8">
          <div className="flex items-center gap-2 shrink-0 lg:hidden">
            <img
              src="/pwa-192x192.png"
              alt="NEXUS MOTHER icon"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-lg shrink-0"
            />
            <span className="font-display text-base font-semibold text-[var(--text-primary)] whitespace-nowrap">
              NEXUS MOTHER
            </span>
          </div>
          <span className="hidden lg:inline text-sm font-medium text-[var(--text-secondary)] whitespace-nowrap shrink-0 capitalize">
            {activeTab === 'home'
              ? 'Home Command Center'
              : activeTab === 'assistant'
                ? 'Companion & Voice'
                : activeTab === 'memory'
                  ? 'MEMORA Universe'
                  : activeTab === 'agents'
                    ? 'Agents & Workspaces'
                    : 'Profile & Settings'}
          </span>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="lg:hidden">
              <PWAInstallButton compact />
            </div>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command palette"
              className="lg:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <Command className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('assistant');
                setVoiceSanctuaryOpen(true);
              }}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium hover:bg-[var(--accent-primary-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Talk to {settings.companionName}
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 pb-20 lg:pb-8">
          {activeTab === 'home' && (
            <HomeView
              settings={settings}
              orbState={orbState}
              careLog={careLog}
              memories={memories}
              tasks={tasks}
              journalEntries={journalEntries}
              dismissedSuggestionIds={dismissedSuggestions}
              dailyBriefing={dailyBriefing}
              briefingLoading={briefingLoading}
              onModeChange={(mode: CompanionMode) =>
                handleSettingsChange({ ...settings, activeMode: mode })
              }
              onUpdateCareLog={(next) => void handleUpdateCareLog(next)}
              onStartVoice={() => {
                setActiveTab('assistant');
                setVoiceSanctuaryOpen(true);
              }}
              onQuickPrompt={(promptText) => {
                setActiveTab('assistant');
                void handleSendMessage({ text: promptText, researchMode: false });
              }}
              onGenerateBriefing={() => void handleGenerateBriefing()}
              onDismissSuggestion={(id) => setDismissedSuggestions((prev) => [...prev, id])}
              onAddJournalEntry={handleAddJournalEntry}
              onOpenTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'assistant' && (
            <AssistantView
              settings={settings}
              orbState={orbState}
              conversations={conversations}
              activeConversationId={activeConversationId}
              messages={messagesByConv[activeConversationId] || []}
              streamingText={streamingText}
              isStreaming={isStreaming}
              isSpeaking={isSpeaking}
              voiceSanctuaryOpen={voiceSanctuaryOpen}
              chatError={chatError}
              onSelectConversation={(id) => void handleSelectConversation(id)}
              onNewConversation={(isPrivate) => void handleNewConversation(isPrivate)}
              onTogglePinConversation={(id) => void handleTogglePinConversation(id)}
              onSendMessage={handleSendMessage}
              onStopStreaming={handleEmergencyStop}
              onSpeakText={speakText}
              onStopSpeaking={stopSpeaking}
              onSaveToMemory={(text) =>
                void handleAddMemory({
                  title: text.slice(0, 60),
                  summary: text.slice(0, 240),
                  content: text.slice(0, 4000),
                  memoryType: 'emotional',
                  sourceType: 'conversation',
                  entityKind: 'note',
                  tags: ['conversation', settings.activeMode],
                  relatedIds: [],
                  deadline: '',
                  importance: 7,
                })
              }
              onToggleVoiceSanctuary={setVoiceSanctuaryOpen}
              onVoiceProfileChange={(vp: VoiceProfileName) =>
                handleSettingsChange({ ...settings, voiceProfile: vp })
              }
              onModeChange={(mode: CompanionMode) =>
                handleSettingsChange({ ...settings, activeMode: mode })
              }
              onTranscribeBlob={async (audioBase64, mimeType) => {
                const res = await transcribeAudioApi(audioBase64, mimeType);
                return res.transcript;
              }}
              pendingAction={pendingAction}
              contacts={quickContacts}
              onDismissAction={() => setPendingAction(null)}
              onAddContact={handleAddQuickContact}
              onDeleteContact={handleDeleteQuickContact}
              onSaveContactAndResolve={handleSaveContactAndResolve}
            />
          )}

          {activeTab === 'memory' && (
            <MemoryView
              memories={memories}
              emotionalMemoryEnabled={settings.emotionalMemoryEnabled}
              onAddMemory={handleAddMemory}
              onUpdateMemory={handleUpdateMemory}
              onDeleteMemory={handleDeleteMemory}
              onAddTaskFromVision={(title) =>
                handleCreateTask({
                  title,
                  description: 'Extracted from Vision OCR',
                  status: 'todo',
                  priority: 'medium',
                  project: 'Vision Capture',
                  dueDate: '',
                  estimateMins: 20,
                })
              }
              onRecordTelemetry={(ep, model, dur, status) => recordTelemetry(ep, model, dur, status)}
            />
          )}

          {activeTab === 'agents' && (
            <AgentsWorkspaceView
              settings={settings}
              agents={allAgents}
              memories={memories}
              tasks={tasks}
              workflows={workflows}
              studyDecks={studyDecks}
              activeAbortController={activeAbortRef}
              onCreateAgent={handleCreateAgent}
              onDeleteAgent={handleDeleteAgent}
              onCreateWorkflow={handleCreateWorkflow}
              onUpdateWorkflowState={handleUpdateWorkflowState}
              onDeleteWorkflow={handleDeleteWorkflow}
              onCreateTask={handleCreateTask}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onDeleteTask={handleDeleteTask}
              onSaveMemory={handleAddMemory}
              onSaveStudyDeck={handleSaveStudyDeck}
              onLogFocusMinutes={(mins) => {
                void handleUpdateCareLog({
                  ...careLog,
                  focusMinutes: careLog.focusMinutes + mins,
                });
                showToast(`Logged +${mins} focus minutes to Daily Care!`);
              }}
              onLogAudit={handleLogAudit}
              onRecordTelemetry={recordTelemetry}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileSettingsView
              settings={settings}
              userEmail={user?.email || null}
              userDisplayName={user?.displayName || null}
              isAuthenticated={Boolean(user)}
              authLoading={authLoading}
              syncStatus={syncStatus}
              auditLogs={auditLogs}
              telemetry={telemetry}
              onChangeSettings={handleSettingsChange}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onExportData={handleExportData}
              onLoadStarterPack={handleLoadStarterPack}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed 5-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md grid grid-cols-5 items-center"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {item.icon}
              <span className="text-[10px] font-medium tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Optional Expandable Floating Companion Orb */}
      {activeTab !== 'assistant' && (
        <FloatingCompanionOrb
          mode={settings.activeMode}
          orbState={orbState}
          companionName={settings.companionName}
          onQuickNote={(text) =>
            void handleAddMemory({
              title: text.slice(0, 60),
              summary: text.slice(0, 220),
              content: text,
              memoryType: 'working',
              sourceType: 'note',
              entityKind: 'note',
              tags: ['quick-capture'],
              relatedIds: [],
              deadline: '',
              importance: 6,
            })
          }
          onQuickTask={(title) =>
            void handleCreateTask({
              title,
              description: '',
              status: 'todo',
              priority: 'medium',
              project: 'Quick Capture',
              dueDate: '',
              estimateMins: 20,
            })
          }
          onOpenVoice={() => {
            setActiveTab('assistant');
            setVoiceSanctuaryOpen(true);
          }}
          onOpenChat={() => setActiveTab('assistant')}
        />
      )}

      {/* Command Palette */}
      <CommandPalette
        open={commandOpen}
        memories={memories}
        onClose={() => setCommandOpen(false)}
        onSelectTab={setActiveTab}
        onSelectMode={(mode: CompanionMode) =>
          handleSettingsChange({ ...settings, activeMode: mode })
        }
        onSelectTheme={(theme: ThemeName) => handleSettingsChange({ ...settings, theme })}
        onOpenVoice={() => {
          setActiveTab('assistant');
          setVoiceSanctuaryOpen(true);
        }}
      />

      {/* Non-Intrusive Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed top-16 right-4 z-50 max-w-sm px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] shadow-lg"
        >
          {toast}
        </div>
      )}

      {/* Offline Connectivity Banner */}
      <OfflineIndicator />
    </div>
  );
}

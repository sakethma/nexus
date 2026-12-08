import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Lock,
  Mic,
  MicOff,
  Phone,
  Pin,
  Plus,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { COMPANION_MODES, VOICE_PROFILES } from '../engine/maternalIntelligence.ts';
import type { QuickContact, VoiceActionCommand } from '../engine/voiceCommands.ts';
import type {
  ChatMessage,
  CompanionMode,
  ConversationThread,
  MaternalSettings,
  OrbState,
  VoiceProfileName,
} from '../types/nexus.ts';
import { MaternalOrb } from './MaternalOrb.tsx';
import { QuickContactsModal, VoiceActionCard } from './VoiceActionCard.tsx';

interface AssistantViewProps {
  settings: MaternalSettings;
  orbState: OrbState;
  conversations: ConversationThread[];
  activeConversationId: string;
  messages: ChatMessage[];
  streamingText: string;
  isStreaming: boolean;
  isSpeaking: boolean;
  voiceSanctuaryOpen: boolean;
  chatError: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: (isPrivate?: boolean) => void;
  onTogglePinConversation: (id: string) => void;
  onSendMessage: (payload: {
    text: string;
    researchMode: boolean;
    imageDataUrl?: string;
    autoSpeak?: boolean;
  }) => Promise<void>;
  onStopStreaming: () => void;
  onSpeakText: (text: string) => Promise<void>;
  onStopSpeaking: () => void;
  onSaveToMemory: (text: string) => void;
  onToggleVoiceSanctuary: (open: boolean) => void;
  onVoiceProfileChange: (profile: VoiceProfileName) => void;
  onModeChange: (mode: CompanionMode) => void;
  onTranscribeBlob: (audioBase64: string, mimeType: string) => Promise<string>;
  pendingAction: VoiceActionCommand | null;
  contacts: QuickContact[];
  onDismissAction: () => void;
  onAddContact: (name: string, phone: string) => void;
  onDeleteContact: (id: string) => void;
  onSaveContactAndResolve: (contactName: string, phone: string, action: VoiceActionCommand) => void;
}

export const AssistantView: React.FC<AssistantViewProps> = ({
  settings,
  orbState,
  conversations,
  activeConversationId,
  messages,
  streamingText,
  isStreaming,
  isSpeaking,
  voiceSanctuaryOpen,
  chatError,
  onSelectConversation,
  onNewConversation,
  onTogglePinConversation,
  onSendMessage,
  onStopStreaming,
  onSpeakText,
  onStopSpeaking,
  onSaveToMemory,
  onToggleVoiceSanctuary,
  onVoiceProfileChange,
  onModeChange,
  onTranscribeBlob,
  pendingAction,
  contacts,
  onDismissAction,
  onAddContact,
  onDeleteContact,
  onSaveContactAndResolve,
}) => {
  const [input, setInput] = useState('');
  const [researchMode, setResearchMode] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [searchConv, setSearchConv] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [contactsOpen, setContactsOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const analyserIntervalRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streamingText]);

  useEffect(() => {
    return () => {
      if (analyserIntervalRef.current) window.clearInterval(analyserIntervalRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if ((!trimmed && !imagePreview) || isStreaming) return;
    const textToSend = trimmed || 'Please analyze this image and tell me what stands out.';
    const attached = imagePreview || undefined;
    setInput('');
    setImagePreview(null);
    await onSendMessage({
      text: textToSend,
      researchMode,
      imageDataUrl: attached,
    });
  };

  const stopRecordingAndTranscribe = async (autoSendVoice: boolean) => {
    setIsRecording(false);
    setAudioLevel(0);
    if (analyserIntervalRef.current) {
      window.clearInterval(analyserIntervalRef.current);
      analyserIntervalRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;

    await new Promise<void>((resolve) => {
      recorder.onstop = async () => {
        try {
          const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          streamRef.current?.getTracks().forEach((t) => t.stop());
          streamRef.current = null;

          const reader = new FileReader();
          reader.onloadend = async () => {
            try {
              const dataUrl = String(reader.result || '');
              const base64 = dataUrl.split(',')[1];
              if (!base64) {
                resolve();
                return;
              }
              setVoiceTranscript('Transcribing your voice...');
              const transcript = await onTranscribeBlob(base64, blob.type || 'audio/webm');
              setVoiceTranscript(transcript);
              if (transcript.trim()) {
                if (autoSendVoice) {
                  await onSendMessage({
                    text: transcript.trim(),
                    researchMode: false,
                    autoSpeak: true,
                  });
                } else {
                  setInput((prev) => (prev ? `${prev} ${transcript.trim()}` : transcript.trim()));
                }
              }
            } catch (err) {
              setVoiceError(err instanceof Error ? err.message : 'Transcription failed');
            } finally {
              resolve();
            }
          };
          reader.readAsDataURL(blob);
        } catch {
          resolve();
        }
      };
      recorder.stop();
    });
  };

  const startRecording = async () => {
    setVoiceError(null);
    if (isSpeaking) onStopSpeaking();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Live audio level meter for reactive Orb & waveform
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      analyserIntervalRef.current = window.setInterval(() => {
        analyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        setAudioLevel(Math.min(1, avg / 90));
      }, 90);

      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setVoiceTranscript('Listening... tap again when finished.');
    } catch {
      setVoiceError('Microphone permission was not granted. Please allow microphone access in your browser.');
    }
  };

  const activeConv = conversations.find((c) => c.id === activeConversationId);
  const filteredConvs = conversations.filter((c) =>
    c.title.toLowerCase().includes(searchConv.toLowerCase())
  );

  const lastAssistantMessage = [...messages].reverse().find((m) => m.role === 'assistant');

  return (
    <div className="h-[calc(100dvh-116px)] lg:h-[calc(100dvh-64px)] max-w-7xl mx-auto flex flex-col lg:flex-row">
      {/* Left Conversation History Rail (Desktop) */}
      <aside className="hidden lg:flex lg:w-72 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNewConversation(false)}
            className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </button>
          <button
            type="button"
            onClick={() => onNewConversation(true)}
            title="Start Temporary Private Chat"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>

        <input
          type="search"
          value={searchConv}
          onChange={(e) => setSearchConv(e.target.value)}
          placeholder="Search conversations..."
          className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
        />

        <div className="flex-1 overflow-y-auto space-y-1">
          {filteredConvs.map((c) => {
            const active = c.id === activeConversationId;
            return (
              <div
                key={c.id}
                className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl transition-colors ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectConversation(c.id)}
                  className="flex-1 text-left min-w-0 cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    {c.isPrivate && <Lock className="w-3 h-3 text-[var(--text-muted)] shrink-0" />}
                    <span className="text-xs font-medium truncate block">{c.title}</span>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)] truncate block mt-0.5">
                    {c.lastPreview || 'Ready to listen'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onTogglePinConversation(c.id)}
                  aria-label="Pin conversation"
                  className={`p-1 rounded-md cursor-pointer ${
                    c.pinned
                      ? 'text-[var(--accent-primary)]'
                      : 'opacity-0 group-hover:opacity-100 text-[var(--text-muted)]'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Main Conversation Stream */}
      <section className="flex-1 flex flex-col min-w-0 bg-[var(--bg-canvas)]">
        {/* Sub-Toolbar */}
        <div className="px-4 sm:px-6 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate">
              {activeConv?.title || `${settings.companionName} Conversation`}
            </h2>
            <span className="text-xs text-[var(--text-muted)] hidden sm:inline">
              · {COMPANION_MODES.find((m) => m.id === settings.activeMode)?.label}
            </span>
            {activeConv?.isPrivate && (
              <span className="text-xs text-[var(--status-warn)]">· Temporary Private</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Mode segmented toggle */}
            <div className="flex items-center p-0.5 rounded-xl bg-[var(--bg-elevated)]">
              <button
                type="button"
                onClick={() => setResearchMode(false)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  !researchMode
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Companion
              </button>
              <button
                type="button"
                onClick={() => setResearchMode(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  researchMode
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Web Search
              </button>
            </div>

            <button
              type="button"
              onClick={() => setContactsOpen(true)}
              title="Manage Quick Contacts for Voice Calling"
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <Phone className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="hidden sm:inline">Contacts</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleVoiceSanctuary(true)}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium hover:bg-[var(--accent-primary-hover)] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              Voice Mode
            </button>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6">
          {messages.length === 0 && !streamingText && (
            <div className="max-w-lg mx-auto text-center py-10 space-y-5">
              <MaternalOrb
                state={orbState}
                mode={settings.activeMode}
                size="md"
                onClick={() => onToggleVoiceSanctuary(true)}
              />
              <div className="space-y-2">
                <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  I am listening, {settings.preferredNickname}.
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  Share how your day is going, paste an error or code snippet, upload a screenshot, or switch to Web Search for cited answers.
                </p>
              </div>
            </div>
          )}

          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} max-w-3xl ${
                  isUser ? 'ml-auto' : 'mr-auto'
                } w-full`}
              >
                <div
                  className={`rounded-2xl px-5 py-3.5 max-w-[92%] sm:max-w-[85%] ${
                    isUser
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                      : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]'
                  }`}
                >
                  {msg.imagePreview && (
                    <img
                      src={msg.imagePreview}
                      alt="Attached preview"
                      className="rounded-xl max-h-56 object-contain mb-3 border border-black/10"
                    />
                  )}
                  <div
                    className={`prose prose-sm max-w-none leading-relaxed ${
                      isUser ? 'prose-invert text-[var(--accent-text)]' : 'text-[var(--text-primary)]'
                    }`}
                  >
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.text}</ReactMarkdown>
                  </div>

                  {/* Real Grounded Citations */}
                  {!isUser && msg.citations && msg.citations.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-[var(--border-hairline)] space-y-1.5">
                      <p className="text-[11px] font-medium text-[var(--text-muted)]">Sources</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        {msg.citations.map((c, i) => (
                          <a
                            key={`${c.uri}-${i}`}
                            href={c.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-[var(--accent-primary)] hover:underline"
                          >
                            <span className="truncate max-w-[220px]">{c.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Clean Unboxed Metadata & Actions */}
                <div className="flex flex-wrap items-center gap-3 mt-1.5 px-1 text-[11px] text-[var(--text-muted)]">
                  <span>
                    {isUser ? 'You' : settings.companionName} ·{' '}
                    {new Date(msg.createdAtMs).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>

                  {msg.emotionNote && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Possible tone: {msg.emotionNote}</span>
                    </>
                  )}

                  {!isUser && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => (isSpeaking ? onStopSpeaking() : onSpeakText(msg.text))}
                        className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-primary)] cursor-pointer"
                      >
                        {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        {isSpeaking ? 'Stop' : 'Speak'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSaveToMemory(msg.text)}
                        className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-primary)] cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        Save to MEMORA
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}

          {streamingText && (
            <div className="max-w-3xl mr-auto w-full">
              <div className="rounded-2xl px-5 py-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                <div className="prose prose-sm max-w-none leading-relaxed text-[var(--text-primary)]">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{streamingText}</ReactMarkdown>
                </div>
              </div>
            </div>
          )}

          {pendingAction && (
            <VoiceActionCard
              action={pendingAction}
              onDismiss={onDismissAction}
              onSaveContactAndResolve={onSaveContactAndResolve}
            />
          )}

          {chatError && (
            <div className="max-w-3xl mx-auto p-4 rounded-xl border border-[var(--status-danger)] bg-[var(--bg-surface)] text-xs text-[var(--status-danger)]">
              {chatError}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-3 sm:p-4 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]"
        >
          {imagePreview && (
            <div className="mb-2.5 inline-flex items-center gap-2 p-2 rounded-xl bg-[var(--bg-elevated)]">
              <img
                src={imagePreview}
                alt="Upload preview"
                className="h-12 w-12 rounded-lg object-cover"
              />
              <span className="text-xs text-[var(--text-secondary)]">Image ready for Vision analysis</span>
              <button
                type="button"
                onClick={() => setImagePreview(null)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="max-w-4xl mx-auto flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImagePick}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach screenshot or photo"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
            >
              <ImageIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => (isRecording ? void stopRecordingAndTranscribe(false) : void startRecording())}
              title={isRecording ? 'Stop voice dictation' : 'Dictate voice message'}
              className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border cursor-pointer shrink-0 transition-colors ${
                isRecording
                  ? 'border-[var(--status-danger)] bg-[var(--status-danger)] text-white'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit(e);
                }
              }}
              placeholder={
                researchMode
                  ? 'Ask a research question (uses live Google Search citations)...'
                  : `Talk to ${settings.companionName}, ${settings.preferredNickname}...`
              }
              className="flex-1 min-h-[44px] max-h-36 px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--accent-primary)]"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-[var(--status-danger)] text-white cursor-pointer shrink-0"
                title="Stop generating"
              >
                <Square className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() && !imagePreview}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                title="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Full-Screen Voice Sanctuary Modal */}
      {voiceSanctuaryOpen && (
        <div className="fixed inset-0 z-50 bg-[var(--bg-canvas)]/95 backdrop-blur-md flex flex-col items-center justify-between p-6">
          <div className="w-full max-w-2xl flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                {settings.companionName} Voice Sanctuary
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Interruptible maternal speech · Telugu, Hindi &amp; Indian English
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setContactsOpen(true)}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                Contacts
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isSpeaking) onStopSpeaking();
                  if (isRecording) void stopRecordingAndTranscribe(false);
                  onToggleVoiceSanctuary(false);
                }}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
                aria-label="Close voice mode"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center gap-6 max-w-xl w-full text-center my-auto">
            <MaternalOrb
              state={isRecording ? 'listening' : isSpeaking ? 'speaking' : isStreaming ? 'processing' : orbState}
              mode={settings.activeMode}
              size="lg"
              audioLevel={isRecording ? audioLevel : isSpeaking ? 0.55 : 0}
              onClick={() => {
                if (isSpeaking) {
                  onStopSpeaking();
                } else if (isRecording) {
                  void stopRecordingAndTranscribe(true);
                } else {
                  void startRecording();
                }
              }}
            />

            {/* Expressive Voice Waveform Bars */}
            <div className="h-10 flex items-center justify-center gap-1.5" aria-hidden="true">
              {[0.4, 0.75, 1, 0.65, 0.9, 0.55, 0.85, 0.5].map((mult, i) => {
                const active = isRecording || isSpeaking;
                const h = active ? Math.max(8, Math.round(36 * mult * (isRecording ? Math.max(0.25, audioLevel) : 0.7))) : 6;
                return (
                  <span
                    key={i}
                    className="w-1.5 rounded-full bg-[var(--accent-primary)] transition-transform duration-150"
                    style={{ height: `${h}px`, opacity: active ? 0.95 : 0.3 }}
                  />
                );
              })}
            </div>

            <div className="space-y-2 min-h-[72px]">
              {voiceTranscript && (
                <p className="text-sm text-[var(--text-secondary)] italic">
                  &ldquo;{voiceTranscript}&rdquo;
                </p>
              )}
              {lastAssistantMessage && (
                <p className="text-base text-[var(--text-primary)] leading-relaxed line-clamp-4">
                  {lastAssistantMessage.text}
                </p>
              )}
              {voiceError && (
                <p className="text-xs text-[var(--status-danger)]">{voiceError}</p>
              )}
              {!voiceTranscript && !pendingAction && (
                <p className="text-xs text-[var(--text-muted)]">
                  Try saying: &ldquo;Call Mom&rdquo;, &ldquo;Open YouTube&rdquo;, &ldquo;Play Telugu songs on YouTube&rdquo;, or &ldquo;WhatsApp Dad&rdquo;
                </p>
              )}
            </div>

            {pendingAction && (
              <VoiceActionCard
                action={pendingAction}
                onDismiss={onDismissAction}
                onSaveContactAndResolve={onSaveContactAndResolve}
              />
            )}

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (isRecording) {
                    void stopRecordingAndTranscribe(true);
                  } else {
                    void startRecording();
                  }
                }}
                className={`min-h-[48px] inline-flex items-center gap-2.5 px-6 py-3 rounded-2xl text-sm font-medium transition-colors cursor-pointer ${
                  isRecording
                    ? 'bg-[var(--status-danger)] text-white'
                    : 'bg-[var(--accent-primary)] text-[var(--accent-text)] hover:bg-[var(--accent-primary-hover)]'
                }`}
              >
                {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {isRecording ? 'Send Voice Now' : 'Tap to Speak'}
              </button>

              {isSpeaking && (
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="min-h-[48px] inline-flex items-center gap-2 px-5 py-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  <VolumeX className="w-4 h-4" />
                  Interrupt
                </button>
              )}
            </div>
          </div>

          {/* Voice Profile & Mode Footer */}
          <div className="w-full max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {VOICE_PROFILES.map((vp) => (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => onVoiceProfileChange(vp.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                    settings.voiceProfile === vp.id
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                      : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
                >
                  {vp.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {(['amma', 'comfort', 'study_amma', 'sleep', 'professional'] as CompanionMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onModeChange(m)}
                  className={`text-xs px-2.5 py-1 rounded-lg cursor-pointer ${
                    settings.activeMode === m
                      ? 'text-[var(--accent-primary)] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {COMPANION_MODES.find((cm) => cm.id === m)?.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <QuickContactsModal
        open={contactsOpen}
        contacts={contacts}
        onClose={() => setContactsOpen(false)}
        onAddContact={onAddContact}
        onDeleteContact={onDeleteContact}
      />
    </div>
  );
};

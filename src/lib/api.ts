import { Capacitor } from '@capacitor/core';
import { GoogleGenAI, Type } from '@google/genai';
import type {
  AgentExecutionStep,
  CareLog,
  CitationItem,
  CompanionMode,
  EmotionAnalysisResult,
  MaternalSettings,
  MemoryItem,
  WorkflowStepNode,
} from '../types/nexus.ts';

function getApiBase(): string {
  return (
    (typeof localStorage !== 'undefined' && localStorage.getItem('nexus_api_base_url')) ||
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL ||
    ''
  );
}

function getGeminiApiKey(): string {
  return (
    (typeof localStorage !== 'undefined' && localStorage.getItem('nexus_gemini_api_key')) ||
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GEMINI_API_KEY ||
    ''
  );
}

function apiUrl(path: string): string {
  const base = getApiBase();
  return base ? `${base.replace(/\/+$/, '')}${path}` : path;
}

async function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(apiUrl(url), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export async function analyzeEmotionApi(
  message: string,
  signal?: AbortSignal
): Promise<EmotionAnalysisResult> {
  if (!getApiBase()) {
    return {
      primaryEmotion: 'calm',
      intensity: 0.5,
      sentiment: 'neutral',
      needsSupport: false,
      suggestedTone: 'warm',
    } as EmotionAnalysisResult;
  }
  return postJson<EmotionAnalysisResult>('/api/emotion/analyze', { message }, signal);
}

export async function streamCompanionChatApi(params: {
  messages: Array<{ role: 'user' | 'assistant'; text: string }>;
  settings: MaternalSettings;
  mode: CompanionMode;
  emotion?: EmotionAnalysisResult | null;
  memories: MemoryItem[];
  careLog?: CareLog | null;
  researchMode?: boolean;
  imageDataUrl?: string;
  customSystemInstruction?: string;
  signal?: AbortSignal;
  onChunk: (text: string) => void;
}): Promise<{ fullText: string; citations: CitationItem[] }> {
  if (!getApiBase()) {
    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured.');
    }
    const ai = new GoogleGenAI({ apiKey });
    const personaName = params.settings?.personaName || 'Amma';
    const userNickname = params.settings?.userNickname || 'Bangaram';
    const systemInstruction =
      params.customSystemInstruction ||
      `You are ${personaName}, a warm, caring, intelligent maternal AI companion. Address the user affectionately as ${userNickname} when natural. Be helpful, concise, and emotionally supportive.`;

    const contents = params.messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }],
    }));

    const deviceControlTools = [
      {
        functionDeclarations: [
          { name: 'makeCall', description: 'Dial a phone number', parameters: { type: Type.OBJECT, properties: { phone: { type: Type.STRING } }, required: ['phone'] } },
          { name: 'setAlarm', description: 'Set a system alarm', parameters: { type: Type.OBJECT, properties: { hour: { type: Type.INTEGER }, minute: { type: Type.INTEGER }, message: { type: Type.STRING } }, required: ['hour', 'minute'] } },
          { name: 'setTimer', description: 'Set a countdown timer in seconds', parameters: { type: Type.OBJECT, properties: { seconds: { type: Type.INTEGER }, message: { type: Type.STRING } }, required: ['seconds'] } },
          { name: 'sendSms', description: 'Open SMS compose', parameters: { type: Type.OBJECT, properties: { phone: { type: Type.STRING }, message: { type: Type.STRING } }, required: ['phone', 'message'] } },
          { name: 'sendEmail', description: 'Open email compose', parameters: { type: Type.OBJECT, properties: { to: { type: Type.STRING }, subject: { type: Type.STRING }, body: { type: Type.STRING } }, required: ['to'] } },
          { name: 'openMaps', description: 'Search a location in Maps', parameters: { type: Type.OBJECT, properties: { query: { type: Type.STRING } }, required: ['query'] } },
          { name: 'openCalendarEvent', description: 'Create a calendar event', parameters: { type: Type.OBJECT, properties: { title: { type: Type.STRING } }, required: ['title'] } },
          { name: 'openApp', description: 'Launch an installed Android app by package name', parameters: { type: Type.OBJECT, properties: { packageName: { type: Type.STRING } }, required: ['packageName'] } },
          { name: 'openSystemPage', description: 'Open Android settings page (wifi, bluetooth, display, sound, battery, storage, apps, location, security, accessibility, date, language, nfc, about)', parameters: { type: Type.OBJECT, properties: { page: { type: Type.STRING } }, required: ['page'] } },
          { name: 'searchWeb', description: 'Search the web', parameters: { type: Type.OBJECT, properties: { query: { type: Type.STRING } }, required: ['query'] } },
          { name: 'openUrl', description: 'Open a URL in browser', parameters: { type: Type.OBJECT, properties: { url: { type: Type.STRING } }, required: ['url'] } },
          { name: 'openCamera', description: 'Open the camera', parameters: { type: Type.OBJECT, properties: {} } },
          { name: 'mediaControl', description: 'Control media playback (play, pause, next, previous, stop)', parameters: { type: Type.OBJECT, properties: { action: { type: Type.STRING } }, required: ['action'] } },
          { name: 'vibrate', description: 'Vibrate the phone', parameters: { type: Type.OBJECT, properties: { durationMs: { type: Type.INTEGER } } } },
          { name: 'getBatteryStatus', description: 'Get current battery percentage', parameters: { type: Type.OBJECT, properties: {} } },
          { name: 'getDeviceInfo', description: 'Get device model and Android version', parameters: { type: Type.OBJECT, properties: {} } },
        ],
      },
    ];

    const response = await ai.models.generateContentStream({
      model: 'gemini-2.5-flash',
      contents,
      config: { systemInstruction, tools: deviceControlTools },
    });

    let fullText = '';
    const plugin = (Capacitor.Plugins as Record<string, Record<string, (args: unknown) => Promise<unknown>>>)?.DeviceControl;
    for await (const chunk of response) {
      if (params.signal?.aborted) break;
      if (chunk.functionCalls && chunk.functionCalls.length > 0 && plugin) {
        for (const fc of chunk.functionCalls) {
          if (fc.name && typeof plugin[fc.name] === 'function') {
            try {
              const res = await plugin[fc.name](fc.args || {});
              const note = `\n[Executed ${fc.name}${res ? `: ${JSON.stringify(res)}` : ''}]`;
              fullText += note;
              params.onChunk(note);
            } catch (e) {
              const errNote = `\n[Could not execute ${fc.name}: ${e instanceof Error ? e.message : String(e)}]`;
              fullText += errNote;
              params.onChunk(errNote);
            }
          }
        }
      }
      const text = chunk.text || '';
      if (text) {
        fullText += text;
        params.onChunk(text);
      }
    }
    return { fullText, citations: [] };
  }

  const res = await fetch(apiUrl('/api/chat/stream'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: params.messages,
      settings: params.settings,
      mode: params.mode,
      emotion: params.emotion,
      memories: params.memories,
      careLog: params.careLog,
      researchMode: params.researchMode,
      imageDataUrl: params.imageDataUrl,
      customSystemInstruction: params.customSystemInstruction,
    }),
    signal: params.signal,
  });

  if (!res.ok || !res.body) {
    const errText = await res.text();
    throw new Error(errText || `Streaming failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let citations: CitationItem[] = [];

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      const lines = part.split('\n');
      let eventType = 'message';
      let dataLine = '';
      for (const line of lines) {
        if (line.startsWith('event:')) eventType = line.slice(6).trim();
        if (line.startsWith('data:')) dataLine += line.slice(5).trim();
      }
      if (!dataLine) continue;
      const parsed = JSON.parse(dataLine);
      if (eventType === 'chunk' && typeof parsed.text === 'string') {
        fullText += parsed.text;
        params.onChunk(parsed.text);
      } else if (eventType === 'done') {
        fullText = parsed.fullText ?? fullText;
        citations = Array.isArray(parsed.citations) ? parsed.citations : [];
      } else if (eventType === 'error') {
        throw new Error(parsed.error || 'Stream error');
      }
    }
  }

  return { fullText, citations };
}

export async function synthesizeVoiceApi(params: {
  text: string;
  settings: MaternalSettings;
  emotion?: EmotionAnalysisResult | null;
  signal?: AbortSignal;
}): Promise<{ audioBase64: string; mimeType: string; voiceName: string; playbackRate: number }> {
  if (!getApiBase()) {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(params.text);
      utterance.rate = params.settings?.speakingSpeed || 1.0;
      window.speechSynthesis.speak(utterance);
    }
    // Return a minimal 1-sample silent WAV so Audio() completes cleanly
    return {
      audioBase64: 'UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=',
      mimeType: 'audio/wav',
      voiceName: 'Android System TTS',
      playbackRate: params.settings?.speakingSpeed || 1.0,
    };
  }
  return postJson('/api/voice/tts', params, params.signal);
}

export async function transcribeAudioApi(
  audioBase64: string,
  mimeType: string,
  signal?: AbortSignal
): Promise<{ transcript: string }> {
  if (!getApiBase()) {
    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured.');
    }
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { data: audioBase64, mimeType } },
            { text: 'Transcribe this audio accurately. Return only the spoken text.' },
          ],
        },
      ],
    });
    return { transcript: (response.text || '').trim() };
  }
  return postJson('/api/voice/transcribe', { audioBase64, mimeType }, signal);
}
  return postJson('/api/voice/transcribe', { audioBase64, mimeType }, signal);
}

export async function parseVoiceCommandApi(params: {
  text: string;
  contacts: Array<{ name: string; phone: string }>;
  signal?: AbortSignal;
}): Promise<{
  kind: string;
  target?: string;
  phone?: string;
  message?: string;
  query?: string;
  appName?: string;
  url?: string;
}> {
  return postJson(
    '/api/voice/command',
    { text: params.text, contacts: params.contacts },
    params.signal
  );
}

export async function runOrchestratorApi(params: {
  goal: string;
  selectedAgents: Array<{ name: string; role: string; systemPrompt: string; riskLevel: string }>;
  settings: MaternalSettings;
  memories: MemoryItem[];
  approvedHighRisk?: boolean;
  signal?: AbortSignal;
}): Promise<{
  riskLevel: 'low' | 'medium' | 'high' | 'restricted';
  requiresApproval: boolean;
  approvalPreview?: string;
  blockedReason?: string;
  steps: AgentExecutionStep[];
  consolidatedOutput: string;
  suggestedTasks?: Array<{ title: string; priority: 'low' | 'medium' | 'high'; project: string }>;
  suggestedMemory?: { title: string; summary: string; tags: string[] };
}> {
  return postJson('/api/agents/run', params, params.signal);
}

export async function analyzeVisionApi(params: {
  imageDataUrl: string;
  prompt?: string;
  signal?: AbortSignal;
}): Promise<{
  title: string;
  summary: string;
  extractedText: string;
  sourceType: MemoryItem['sourceType'];
  entityKind: MemoryItem['entityKind'];
  deadline: string;
  tags: string[];
  actionItems?: string[];
}> {
  return postJson('/api/vision/analyze', params, params.signal);
}

export async function runResearchApi(params: {
  query: string;
  depth: 'quick' | 'standard' | 'deep';
  settings: MaternalSettings;
  signal?: AbortSignal;
}): Promise<{ reportMarkdown: string; citations: CitationItem[] }> {
  return postJson('/api/research/run', params, params.signal);
}

export async function compileWorkflowApi(
  instruction: string,
  signal?: AbortSignal
): Promise<{
  name: string;
  description: string;
  triggerType: string;
  triggerDetail: string;
  approvalRequired: boolean;
  steps: WorkflowStepNode[];
}> {
  return postJson('/api/workflow/compile', { instruction }, signal);
}

export async function generateStudyDeckApi(params: {
  subject: string;
  sourceText: string;
  language: string;
  signal?: AbortSignal;
}): Promise<{
  title: string;
  subject: string;
  encouragement: string;
  revisionPlan: string[];
  cards: Array<{ id: string; front: string; back: string }>;
}> {
  return postJson('/api/learning/generate', params, params.signal);
}

export async function reflectJournalApi(params: {
  title: string;
  content: string;
  moodCue: string;
  settings: MaternalSettings;
}): Promise<{ reflection: string }> {
  return postJson('/api/memory/reflect', params);
}

export async function generateDailyBriefingApi(params: {
  settings: MaternalSettings;
  tasks: Array<{ title: string; status: string; priority: string; dueDate?: string }>;
  memories: Array<{ title: string; deadline?: string; memoryType: string }>;
  careLog: CareLog;
  signal?: AbortSignal;
}): Promise<{ briefing: string }> {
  return postJson('/api/briefing/generate', params, params.signal);
}

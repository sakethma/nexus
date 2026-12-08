import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  EmotionalContextAnalyzer,
  EmotionalSafetyValidator,
  MaternalPersonalityEngine,
  VoiceExpressionEngine,
} from './src/engine/maternalIntelligence.ts';
import type {
  CareLog,
  CompanionMode,
  EmotionAnalysisResult,
  MaternalSettings,
  MemoryItem,
} from './src/types/nexus.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Dedicated module-scope v1beta client for Gemini 3.8 TTS (speechMetadata / speechConfig)
let cachedTtsAi: GoogleGenAI | null = null;
function getTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  if (!cachedTtsAi) {
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsAi;
}

function isTransientError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes('503') ||
    raw.includes('UNAVAILABLE') ||
    raw.includes('high demand') ||
    raw.includes('429') ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('ECONNRESET') ||
    raw.includes('ETIMEDOUT')
  );
}

function formatFriendlyApiError(err: unknown, fallbackMessage: string): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY')) {
    return 'Gemini API key is missing. Please check Settings > Secrets.';
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return 'Gemini API key was rejected. Please verify your key in Settings > Secrets.';
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return 'Gemini is momentarily busy due to high demand. Please try sending your message again in a few seconds.';
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return 'Gemini rate limit reached temporarily. Please wait a moment and try again.';
  }
  try {
    const outer = JSON.parse(raw);
    const innerMsg = outer?.error?.message;
    if (typeof innerMsg === 'string') {
      try {
        const inner = JSON.parse(innerMsg);
        if (inner?.error?.message) return inner.error.message;
      } catch {
        return innerMsg;
      }
    }
  } catch {
    // plain string
  }
  return raw.length > 260 ? fallbackMessage : raw || fallbackMessage;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withGeminiRetry<T>(
  primaryFn: () => Promise<T>,
  fallbackFn?: () => Promise<T>,
  maxRetries = 2
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await primaryFn();
    } catch (err) {
      lastErr = err;
      if (!isTransientError(err) || attempt === maxRetries) {
        break;
      }
      await sleep(500 * Math.pow(2, attempt));
    }
  }
  if (fallbackFn && isTransientError(lastErr)) {
    return fallbackFn();
  }
  throw lastErr;
}

function safeParseJson<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

const app = express();
app.use(express.json({ limit: '15mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'NEXUS MOTHER & NEXUS AI Core',
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
});

// 1. Emotional Context Analyzer (gemini-3.1-flash-lite)
app.post('/api/emotion/analyze', async (req, res) => {
  try {
    const { message } = req.body as { message?: string };
    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'message is required' });
      return;
    }

    const safetyCheck = EmotionalSafetyValidator.checkCrisisSignals(message);
    const ai = getAiClient();

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: EmotionalContextAnalyzer.buildAnalysisPrompt(message),
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              possibleSignal: { type: Type.STRING },
              uncertaintyLabel: { type: Type.STRING },
              shouldAskGentleQuestion: { type: Type.BOOLEAN },
              suggestedTone: { type: Type.STRING },
              suggestedSpeakingSpeed: { type: Type.NUMBER },
              suggestedResponseLength: { type: Type.STRING },
              suggestPlayfulScolding: { type: Type.BOOLEAN },
              scoldingReason: { type: Type.STRING },
            },
            required: [
              'possibleSignal',
              'uncertaintyLabel',
              'shouldAskGentleQuestion',
              'suggestedTone',
              'suggestedSpeakingSpeed',
              'suggestedResponseLength',
              'suggestPlayfulScolding',
            ],
          },
        },
      })
    );

    const parsed = safeParseJson<Partial<EmotionAnalysisResult>>(response.text, {});
    const result: EmotionAnalysisResult = {
      possibleSignal: (parsed.possibleSignal as EmotionAnalysisResult['possibleSignal']) || 'neutral',
      uncertaintyLabel: parsed.uncertaintyLabel || 'Uncertain — reading gently',
      shouldAskGentleQuestion: Boolean(parsed.shouldAskGentleQuestion),
      suggestedTone: parsed.suggestedTone || 'warm and attentive',
      suggestedSpeakingSpeed:
        typeof parsed.suggestedSpeakingSpeed === 'number'
          ? Math.min(1.3, Math.max(0.8, parsed.suggestedSpeakingSpeed))
          : 1.0,
      suggestedResponseLength:
        parsed.suggestedResponseLength === 'brief' || parsed.suggestedResponseLength === 'unhurried'
          ? parsed.suggestedResponseLength
          : 'balanced',
      suggestPlayfulScolding: Boolean(parsed.suggestPlayfulScolding),
      scoldingReason: parsed.scoldingReason || undefined,
      safetyFlag: safetyCheck.isSensitive,
      safetyGuidance: safetyCheck.guidance,
    };

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: formatFriendlyApiError(err, 'Emotion analysis failed') });
  }
});

// 2. Streaming Multimodal Companion Chat (SSE with retry + fallback on transient 503)
app.post('/api/chat/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const sendEvent = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const {
      messages,
      settings,
      mode,
      emotion,
      memories = [],
      careLog = null,
      researchMode = false,
      imageDataUrl,
      customSystemInstruction,
    } = req.body as {
      messages: Array<{ role: 'user' | 'assistant'; text: string }>;
      settings: MaternalSettings;
      mode: CompanionMode;
      emotion?: EmotionAnalysisResult | null;
      memories?: MemoryItem[];
      careLog?: CareLog | null;
      researchMode?: boolean;
      imageDataUrl?: string;
      customSystemInstruction?: string;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      sendEvent('error', { error: 'messages array is required' });
      res.end();
      return;
    }

    const ai = getAiClient();
    const compiledSystem = MaternalPersonalityEngine.compileSystemInstruction({
      settings,
      mode: mode || settings.activeMode,
      emotion,
      memories,
      careLog,
      researchMode,
    });
    const systemInstruction = customSystemInstruction
      ? `${compiledSystem}\n\nAdditional user session instructions:\n${customSystemInstruction}`
      : compiledSystem;

    const contents = messages.slice(-16).map((m, idx, arr) => {
      const isLastUser = idx === arr.length - 1 && m.role === 'user';
      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];

      if (isLastUser && imageDataUrl && imageDataUrl.startsWith('data:')) {
        const match = imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          parts.push({
            inlineData: {
              mimeType: match[1],
              data: match[2],
            },
          });
        }
      }
      parts.push({ text: m.text });
      return {
        role: m.role === 'assistant' ? 'model' : 'user',
        parts,
      };
    });

    const primaryConfig: Record<string, unknown> = {
      systemInstruction,
      thinkingConfig: {
        thinkingLevel: researchMode ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW,
      },
    };
    if (researchMode) {
      primaryConfig.tools = [{ googleSearch: {} }];
    }

    const fallbackConfig: Record<string, unknown> = {
      systemInstruction,
    };
    if (researchMode) {
      fallbackConfig.tools = [{ googleSearch: {} }];
    }

    const citationsMap = new Map<string, string>();
    let fullText = '';

    const consumeStream = async (
      streamIterable: AsyncIterable<{
        text?: string;
        candidates?: Array<{
          groundingMetadata?: {
            groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
          };
        }>;
      }>
    ) => {
      for await (const chunk of streamIterable) {
        if (chunk.text) {
          fullText += chunk.text;
          sendEvent('chunk', { text: chunk.text });
        }
        const groundingChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
        if (Array.isArray(groundingChunks)) {
          for (const gc of groundingChunks) {
            if (gc.web?.uri) {
              citationsMap.set(gc.web.uri, gc.web.title || gc.web.uri);
            }
          }
        }
      }
    };

    try {
      const primaryStream = await withGeminiRetry(() =>
        ai.models.generateContentStream({
          model: 'gemini-4-hydrogen',
          contents,
          config: primaryConfig,
        })
      );
      await consumeStream(primaryStream);
    } catch (streamErr) {
      if (fullText === '' && isTransientError(streamErr)) {
        const fallbackStream = await ai.models.generateContentStream({
          model: 'gemini-3.1-flash-lite',
          contents,
          config: fallbackConfig,
        });
        await consumeStream(fallbackStream);
      } else {
        throw streamErr;
      }
    }

    const citations = Array.from(citationsMap.entries()).map(([uri, title]) => ({ title, uri }));
    sendEvent('done', { fullText, citations });
    res.end();
  } catch (err) {
    sendEvent('error', {
      error: formatFriendlyApiError(err, 'Streaming response failed. Please try again.'),
    });
    res.end();
  }
});

// 3. Expressive Maternal Voice Engine (Gemini 3.8 TTS -> complete WAV)
app.post('/api/voice/tts', async (req, res) => {
  try {
    const { text, settings, emotion } = req.body as {
      text?: string;
      settings: MaternalSettings;
      emotion?: EmotionAnalysisResult | null;
    };

    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: 'text is required' });
      return;
    }

    const cleanedText = text
      .replace(/```[\s\S]*?```/g, ' (code snippet shown on screen) ')
      .replace(/[#*_`~]/g, '')
      .trim()
      .slice(0, 1200);

    if (!cleanedText) {
      res.status(400).json({ error: 'No speakable text provided' });
      return;
    }

    const voiceResolved = VoiceExpressionEngine.resolveVoiceConfig(settings, emotion);
    const ttsAi = getTtsClient();

    const response = await withGeminiRetry(() =>
      ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanedText,
                speechMetadata: {
                  style: voiceResolved.stylePrompt,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: voiceResolved.voiceName,
              },
            },
          },
        },
      })
    );

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(502).json({ error: 'Voice synthesis returned no audio payload.' });
      return;
    }

    res.json({
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
      voiceName: voiceResolved.voiceName,
      playbackRate: voiceResolved.speed,
    });
  } catch (err) {
    res.status(500).json({ error: formatFriendlyApiError(err, 'Voice synthesis failed') });
  }
});

// 4. Audio Transcription (gemini-3.5-transcribe)
app.post('/api/voice/transcribe', async (req, res) => {
  try {
    const { audioBase64, mimeType = 'audio/webm' } = req.body as {
      audioBase64?: string;
      mimeType?: string;
    };
    if (!audioBase64) {
      res.status(400).json({ error: 'audioBase64 is required' });
      return;
    }

    const ai = getAiClient();
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: 'Transcribe this speech accurately, preserving English, Telugu, Hindi, or mixed Telugu-English phrasing naturally.',
            },
          ],
        },
      })
    );

    res.json({ transcript: (response.text ?? '').trim() });
  } catch (err) {
    res.status(500).json({ error: formatFriendlyApiError(err, 'Audio transcription failed') });
  }
});

// 4b. Voice Command Intent Classifier (English, Telugu, Hindi, Tenglish)
app.post('/api/voice/command', async (req, res) => {
  try {
    const { text, contacts = [] } = req.body as {
      text?: string;
      contacts?: Array<{ name: string; phone: string }>;
    };
    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: 'text is required' });
      return;
    }

    const ai = getAiClient();
    const contactNames = contacts.slice(0, 30).map((c) => c.name).join(', ');
    const prompt = `Classify whether this user utterance is an explicit phone/app/device action command or normal conversation.
Utterance: """${text.slice(0, 400)}"""
Saved contact names: ${contactNames || 'None'}

Supported action kinds:
- "call" (phone call to a person or phone number; set target to person name or phone number)
- "whatsapp" (WhatsApp message or open WhatsApp; set target and optional message)
- "sms" (text/SMS message; set target and optional message)
- "email" (email someone; set target email and optional message)
- "youtube" (open YouTube or search/play a video/song on YouTube; set query if specified)
- "maps" (open Google Maps or navigate/search a place; set query if specified)
- "spotify" (open Spotify or play/search music on Spotify; set query if specified)
- "google_search" (explicitly search Google/the web for something; set query)
- "open_url" (open a specific website or app like Instagram, Gmail, GitHub, Netflix, Calendar, Amazon, Swiggy, Zomato, Telegram, etc.; set appName and https url)
- "none" (normal chat, emotional sharing, advice, questions — NOT an app launch or phone call)

Understand English, Telugu, Hindi, and mixed Telugu-English (e.g. "Nanna ki call chey" -> call target "Nanna", "YouTube lo Telugu songs pettu" -> youtube query "Telugu songs").
Be conservative: if the user is just asking a question or talking emotionally, return kind="none".`;

    const commandConfig = {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          kind: { type: Type.STRING },
          target: { type: Type.STRING },
          phone: { type: Type.STRING },
          message: { type: Type.STRING },
          query: { type: Type.STRING },
          appName: { type: Type.STRING },
          url: { type: Type.STRING },
        },
        required: ['kind'],
      },
    };

    const response = await withGeminiRetry(
      () =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: prompt,
          config: commandConfig,
        }),
      () =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: commandConfig,
        }),
      1
    );

    const parsed = safeParseJson<{
      kind: string;
      target?: string;
      phone?: string;
      message?: string;
      query?: string;
      appName?: string;
      url?: string;
    }>(response.text, { kind: 'none' });

    res.json(parsed);
  } catch (err) {
    res.status(500).json({ error: formatFriendlyApiError(err, 'Voice command parsing failed') });
  }
});

// 5. Multi-Agent Master Orchestrator
app.post('/api/agents/run', async (req, res) => {
  try {
    const {
      goal,
      selectedAgents = [],
      settings,
      memories = [],
      approvedHighRisk = false,
    } = req.body as {
      goal: string;
      selectedAgents?: Array<{ name: string; role: string; systemPrompt: string; riskLevel: string }>;
      settings: MaternalSettings;
      memories?: MemoryItem[];
      approvedHighRisk?: boolean;
    };

    if (!goal || typeof goal !== 'string') {
      res.status(400).json({ error: 'goal is required' });
      return;
    }

    const ai = getAiClient();
    const agentRoster =
      selectedAgents.length > 0
        ? selectedAgents.map((a) => `- ${a.name} (${a.role}, risk: ${a.riskLevel}): ${a.systemPrompt}`).join('\n')
        : '- Research Agent\n- Productivity Agent\n- Developer Agent\n- Learning Agent\n- Privacy Guardian Agent\n- Supervisor Agent';

    const memoryContext = memories
      .slice(0, 6)
      .map((m) => `[${m.memoryType}] ${m.title}: ${m.summary || m.content.slice(0, 140)}`)
      .join('\n');

    const prompt = `You are the NEXUS Master Orchestrator working alongside ${settings.companionName} (Mode: ${settings.activeMode}, Language: ${settings.primaryLanguage}, Nickname: ${settings.preferredNickname}).

Goal: """${goal}"""
Available specialized agents:
${agentRoster}

Relevant MEMORA context:
${memoryContext || 'None'}

User has already granted high-risk approval: ${approvedHighRisk ? 'YES' : 'NO'}.

Execute a real, transparent multi-agent orchestration plan:
1. Determine riskLevel ('low' | 'medium' | 'high' | 'restricted').
   - Restricted actions (covert surveillance, credential harvesting, bypassing OS security, unauthorized financial transactions) MUST be blocked with status='blocked'.
   - High-risk actions (sending external emails/messages, deleting data, modifying external systems) require approval: if approvedHighRisk is NO, set requiresApproval=true and pause before execution!
2. Produce concrete, honest execution steps covering Observe, Understand, Plan, Validate, Execute, Verify, and Report — naming which specialized agent handled each step.
3. Produce a genuinely useful consolidatedOutput fulfilling the goal (in ${settings.activeMode === 'professional' ? 'direct professional style' : `warm ${settings.companionName} style for ${settings.preferredNickname}`}).
4. Optionally suggest 0-3 extracted tasks and 0-1 memory note worth saving.`;

    const schemaConfig = {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          riskLevel: { type: Type.STRING },
          requiresApproval: { type: Type.BOOLEAN },
          approvalPreview: { type: Type.STRING },
          blockedReason: { type: Type.STRING },
          steps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                phase: { type: Type.STRING },
                agentName: { type: Type.STRING },
                detail: { type: Type.STRING },
                status: { type: Type.STRING },
                riskLevel: { type: Type.STRING },
              },
              required: ['phase', 'agentName', 'detail', 'status'],
            },
          },
          consolidatedOutput: { type: Type.STRING },
          suggestedTasks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                priority: { type: Type.STRING },
                project: { type: Type.STRING },
              },
              required: ['title', 'priority', 'project'],
            },
          },
          suggestedMemory: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
        required: ['riskLevel', 'requiresApproval', 'steps', 'consolidatedOutput'],
      },
    };

    const response = await withGeminiRetry(
      () => ai.models.generateContent({ model: 'gemini-4-hydrogen', contents: prompt, config: schemaConfig }),
      () => ai.models.generateContent({ model: 'gemini-3.1-flash-lite', contents: prompt, config: schemaConfig })
    );

    const parsed = safeParseJson<Record<string, unknown>>(response.text, {
      riskLevel: 'low',
      requiresApproval: false,
      steps: [],
      consolidatedOutput: (response.text ?? '').trim() || 'Orchestration completed.',
    });
    res.json(parsed);
  } catch (err) {
    res.status(500).json({ error: formatFriendlyApiError(err, 'Agent orchestration failed') });
  }
});

// 6. Vision & Screenshot Intelligence
app.post('/api/vision/analyze', async (req, res) => {
  try {
    const { imageDataUrl, prompt = 'Analyze this image thoroughly.' } = req.body as {
      imageDataUrl?: string;
      prompt?: string;
    };

    if (!imageDataUrl || !imageDataUrl.startsWith('data:')) {
      res.status(400).json({ error: 'Valid base64 image data URL is required' });
      return;
    }

    const match = imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      res.status(400).json({ error: 'Invalid image data format' });
      return;
    }

    const ai = getAiClient();
    const contents = {
      parts: [
        {
          inlineData: {
            mimeType: match[1],
            data: match[2],
          },
        },
        {
          text: `You are the NEXUS Vision & MEMORA OCR Agent. Analyze this user-provided image/screenshot/document.
User instruction: ${prompt}
Extract visible text accurately, summarize key meaning, detect any deadline or date, classify sourceType ('screenshot' | 'document' | 'receipt' | 'study' | 'code' | 'note'), entityKind ('document' | 'note' | 'event' | 'project' | 'task' | 'topic'), generate 2-6 concise tags, and list actionable items if present.`,
        },
      ],
    };

    const config = {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          extractedText: { type: Type.STRING },
          sourceType: { type: Type.STRING },
          entityKind: { type: Type.STRING },
          deadline: { type: Type.STRING },
          tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          actionItems: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['title', 'summary', 'extractedText', 'sourceType', 'entityKind', 'tags'],
      },
    };

    const response = await withGeminiRetry(
      () => ai.models.generateContent({ model: 'gemini-4-hydrogen', contents, config }),
      () => ai.models.generateContent({ model: 'gemini-3.1-flash-lite', contents, config })
    );

    res.json(
      safeParseJson(response.text, {
        title: 'Captured Image',
        summary: 'Image analyzed.',
        extractedText: '',
        sourceType: 'screenshot',
        entityKind: 'note',
        tags: ['vision'],
        actionItems: [],
      })
    );
  } catch (err) {
    res.status(500).json({ error: formatFriendlyApiError(err, 'Vision analysis failed') });
  }
});

// 7. Grounded Autonomous Research Mode
app.post('/api/research/run', async (req, res) => {
  try {
    const { query, depth = 'standard', settings } = req.body as {
      query?: string;
      depth?: 'quick' | 'standard' | 'deep';
      settings?: MaternalSettings;
    };

    if (!query || typeof query !== 'string') {
      res.status(400).json({ error: 'query is required' });
      return;
    }

    const ai = getAiClient();
    const toneNote =
      settings && settings.activeMode !== 'professional'
        ? `Open with a brief warm one-sentence note from ${settings.companionName} to ${settings.preferredNickname}, then present a crisp, authoritative research report.`
        : 'Present a direct, structured, senior-researcher report.';

    const prompt = `Conduct grounded research on: "${query}"
Research depth: ${depth}.
${toneNote}

Structure the Markdown report with:
1. Executive Summary
2. Sub-Questions Investigated
3. Key Findings & Evidence (distinguish verified facts from uncertain or conflicting claims)
4. Comparison Table (where applicable)
5. Information Gaps & Recommended Next Steps

Never fabricate URLs or citations.`;

    const response = await withGeminiRetry(
      () =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: {
              thinkingLevel: depth === 'deep' ? ThinkingLevel.HIGH : ThinkingLevel.MEDIUM,
            },
          },
        }),
      () =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: prompt,
          config: {
            tools: [{ googleSearch: {} }],
          },
        })
    );

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const citationsMap = new Map<string, string>();
    for (const gc of groundingChunks) {
      if (gc.web?.uri) {
        citationsMap.set(gc.web.uri, gc.web.title || gc.web.uri);
      }
    }

    res.json({
      reportMarkdown: response.text ?? '',
      citations: Array.from(citationsMap.entries()).map(([uri, title]) => ({ title, uri })),
    });
  } catch (err) {
    res.status(500).json({ error: formatFriendlyApiError(err, 'Research failed') });
  }
});

// 8. Automation Natural-Language-to-Workflow Compiler
app.post('/api/workflow/compile', async (req, res) => {
  try {
    const { instruction } = req.body as { instruction?: string };
    if (!instruction || typeof instruction !== 'string') {
      res.status(400).json({ error: 'instruction is required' });
      return;
    }

    const ai = getAiClient();
    const prompt = `Convert this user automation request into a safe, structured NEXUS workflow:
"""${instruction}"""

Each step must have id, kind ('trigger' | 'condition' | 'ai_reason' | 'approval' | 'action' | 'delay'), label, detail, and riskLevel ('low' | 'medium' | 'high').
If any step involves external communication, deleting data, or high-impact changes, include an 'approval' node and set approvalRequired=true.`;

    const config = {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          triggerType: { type: Type.STRING },
          triggerDetail: { type: Type.STRING },
          approvalRequired: { type: Type.BOOLEAN },
          steps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                kind: { type: Type.STRING },
                label: { type: Type.STRING },
                detail: { type: Type.STRING },
                riskLevel: { type: Type.STRING },
              },
              required: ['id', 'kind', 'label', 'detail', 'riskLevel'],
            },
          },
        },
        required: ['name', 'description', 'triggerType', 'triggerDetail', 'approvalRequired', 'steps'],
      },
    };

    const response = await withGeminiRetry(
      () => ai.models.generateContent({ model: 'gemini-4-hydrogen', contents: prompt, config }),
      () => ai.models.generateContent({ model: 'gemini-3.1-flash-lite', contents: prompt, config })
    );

    res.json(
      safeParseJson(response.text, {
        name: 'Custom Workflow',
        description: instruction,
        triggerType: 'manual',
        triggerDetail: 'Run on demand',
        approvalRequired: true,
        steps: [],
      })
    );
  } catch (err) {
    res.status(500).json({ error: formatFriendlyApiError(err, 'Workflow compilation failed') });
  }
});

// 9. AI Learning Studio Generator
app.post('/api/learning/generate', async (req, res) => {
  try {
    const { subject, sourceText, language = 'tenglish' } = req.body as {
      subject?: string;
      sourceText?: string;
      language?: string;
    };
    if (!subject && !sourceText) {
      res.status(400).json({ error: 'subject or sourceText is required' });
      return;
    }

    const ai = getAiClient();
    const prompt = `Create a high-clarity NEXUS Study Amma learning deck for subject: "${subject || 'Study Topic'}".
Source notes / focus areas: """${(sourceText || subject || '').slice(0, 4000)}"""
Language preference: ${language}.
Generate 6 crisp flashcards (front question + concise accurate back answer), a short 3-step revision plan, and one encouraging Study Amma tip.`;

    const config = {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          subject: { type: Type.STRING },
          encouragement: { type: Type.STRING },
          revisionPlan: { type: Type.ARRAY, items: { type: Type.STRING } },
          cards: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                front: { type: Type.STRING },
                back: { type: Type.STRING },
              },
              required: ['id', 'front', 'back'],
            },
          },
        },
        required: ['title', 'subject', 'encouragement', 'revisionPlan', 'cards'],
      },
    };

    const response = await withGeminiRetry(
      () => ai.models.generateContent({ model: 'gemini-4-hydrogen', contents: prompt, config }),
      () => ai.models.generateContent({ model: 'gemini-3.1-flash-lite', contents: prompt, config })
    );

    res.json(
      safeParseJson(response.text, {
        title: subject || 'Study Deck',
        subject: subject || 'General',
        encouragement: 'Take it one calm card at a time.',
        revisionPlan: [],
        cards: [],
      })
    );
  } catch (err) {
    res.status(500).json({ error: formatFriendlyApiError(err, 'Learning generation failed') });
  }
});

// 10. Memory Auto-Extraction & Journal Amma Reflection
app.post('/api/memory/reflect', async (req, res) => {
  try {
    const { title, content, moodCue, settings } = req.body as {
      title: string;
      content: string;
      moodCue: string;
      settings: MaternalSettings;
    };
    const ai = getAiClient();
    const langDirective =
      settings.primaryLanguage === 'tenglish'
        ? `Respond in warm Telugu-English using "${settings.preferredNickname}" once naturally.`
        : `Respond warmly in ${settings.primaryLanguage} using "${settings.preferredNickname}" once naturally.`;

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Read this emotional journal entry and offer a short, comforting 2-3 sentence maternal reflection from ${settings.companionName}.
${langDirective}
Never diagnose, never claim to be the user's real biological mother, and treat emotions gently.
Title: ${title}
Self-tagged mood: ${moodCue}
Entry: """${content.slice(0, 2000)}"""`,
      })
    );

    res.json({ reflection: (response.text ?? '').trim() });
  } catch (err) {
    res.status(500).json({ error: formatFriendlyApiError(err, 'Reflection failed') });
  }
});

// 11. Daily Briefing Synthesizer
app.post('/api/briefing/generate', async (req, res) => {
  try {
    const { settings, tasks, memories, careLog } = req.body as {
      settings: MaternalSettings;
      tasks: Array<{ title: string; status: string; priority: string; dueDate?: string }>;
      memories: Array<{ title: string; deadline?: string; memoryType: string }>;
      careLog: CareLog;
    };
    const ai = getAiClient();
    const prompt = `Generate a warm, grounded NEXUS Daily Briefing from ${settings.companionName} to ${settings.preferredNickname} (Mode: ${settings.activeMode}, Language: ${settings.primaryLanguage}).
Active tasks: ${JSON.stringify(tasks.slice(0, 12))}
Recent memories/deadlines: ${JSON.stringify(memories.slice(0, 8))}
User-logged care today: water=${careLog.waterGlasses} glasses, breakfast=${careLog.breakfastDone}, lunch=${careLog.lunchDone}, dinner=${careLog.dinnerDone}, focus=${careLog.focusMinutes}m.

Rules:
- Never claim the user ate or slept unless logged above.
- Keep it concise (under 180 words), practical, prioritized, and comforting.`;

    const response = await withGeminiRetry(
      () => ai.models.generateContent({ model: 'gemini-4-hydrogen', contents: prompt }),
      () => ai.models.generateContent({ model: 'gemini-3.1-flash-lite', contents: prompt })
    );

    res.json({ briefing: (response.text ?? '').trim() });
  } catch (err) {
    res.status(500).json({ error: formatFriendlyApiError(err, 'Briefing generation failed') });
  }
});

// Mount Vite in development or static dist/ in production
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    // Prevent Vite 8's client script from opening a failing HMR WebSocket when HMR is disabled
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay {}
`);
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          }
          if (filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js') || filePath.endsWith('pwabuilder-sw.js')) {
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Service-Worker-Allowed', '/');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXUS MOTHER server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

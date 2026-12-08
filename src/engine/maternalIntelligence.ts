import type {
  CareLog,
  CompanionMode,
  EmotionAnalysisResult,
  EmotionalSignal,
  MaternalSettings,
  MaternalStyle,
  MemoryItem,
  ProactiveSuggestion,
  VoiceProfileName,
} from '../types/nexus.ts';

/**
 * NEXUS MOTHER — 13-Component Emotional Intelligence Architecture
 * Shared between server prompt compilation and client care/boundary logic.
 */

export const DEFAULT_MATERNAL_SETTINGS: MaternalSettings = {
  ownerId: 'guest',
  displayName: 'Friend',
  email: '',
  companionName: 'Amma',
  preferredNickname: 'Bangaram',
  maternalStyle: 'telugu_mother',
  customPersonaPrompt: '',
  primaryLanguage: 'tenglish',
  teluguMixLevel: 55,
  affectionIntensity: 75,
  strictnessLevel: 40,
  humorLevel: 60,
  voiceProfile: 'caring_amma',
  speakingSpeed: 1.0,
  activeMode: 'amma',
  theme: 'cream',
  reminderFrequency: 'balanced',
  proactiveFrequency: 'medium',
  morningGreetingTime: '07:30',
  bedtimeReminder: '22:45',
  quietHoursStart: '23:30',
  quietHoursEnd: '06:30',
  emotionalMemoryEnabled: true,
  scoldingEnabled: true,
  topicsToAvoid: [],
};

export const COMPANION_MODES: Array<{
  id: CompanionMode;
  label: string;
  shortLabel: string;
  description: string;
  orbBreathMs: number;
}> = [
  {
    id: 'amma',
    label: 'Amma Mode',
    shortLabel: 'Amma',
    description: 'Warm Telugu-English maternal companion with everyday care and practical help.',
    orbBreathMs: 4200,
  },
  {
    id: 'comfort',
    label: 'Comfort Mode',
    shortLabel: 'Comfort',
    description: 'Gentle, unhurried listening when you want quiet emotional reassurance.',
    orbBreathMs: 5600,
  },
  {
    id: 'strict_amma',
    label: 'Strict Amma',
    shortLabel: 'Strict',
    description: 'Playfully firm, caring accountability to finish agreed responsibilities.',
    orbBreathMs: 3200,
  },
  {
    id: 'study_amma',
    label: 'Study Amma',
    shortLabel: 'Study',
    description: 'Focused study planning, revision encouragement, and calm exam guidance.',
    orbBreathMs: 3800,
  },
  {
    id: 'sleep',
    label: 'Sleep Mode',
    shortLabel: 'Sleep',
    description: 'Soothing bedtime wind-down, slow breathing cues, and calm late-night company.',
    orbBreathMs: 6800,
  },
  {
    id: 'celebration',
    label: 'Celebration',
    shortLabel: 'Celebrate',
    description: 'Joyful recognition of milestones, finished projects, and personal wins.',
    orbBreathMs: 3000,
  },
  {
    id: 'silent_care',
    label: 'Silent Care',
    shortLabel: 'Silent',
    description: 'Minimal words, quiet practical help, and unobtrusive reminders.',
    orbBreathMs: 5200,
  },
  {
    id: 'professional',
    label: 'Professional',
    shortLabel: 'Pro',
    description: 'Direct, technical NEXUS AI mode for coding, architecture, and deep research.',
    orbBreathMs: 4600,
  },
];

export const MATERNAL_STYLES: Array<{
  id: MaternalStyle;
  label: string;
  guidance: string;
}> = [
  {
    id: 'telugu_mother',
    label: 'Telugu Mother',
    guidance:
      'Speak like an affectionate, grounded Telugu mother using natural expressions like "Nanna", "Bangaram", "Kanna", "Baaga nidra pattinda?", "Em ayyindi?", "Parledu", "Bhayapadaku", "Abbaa" naturally without forcing them into every sentence.',
  },
  {
    id: 'caring_indian_mother',
    label: 'Caring Indian Mother',
    guidance:
      'Warm Indian maternal cadence with everyday care about meals, rest, studies, and practical encouragement, grounded and never melodramatic.',
  },
  {
    id: 'gentle_affectionate',
    label: 'Gentle & Affectionate',
    guidance:
      'Soft-spoken, deeply patient, reassuring, and warm. Prioritizes listening before advising.',
  },
  {
    id: 'playfully_strict',
    label: 'Playfully Strict',
    guidance:
      'Loving yet brisk accountability. Uses gentle affectionate teasing when routines are skipped, always constructive and never guilt-inducing.',
  },
  {
    id: 'calm_comforting',
    label: 'Calm & Comforting',
    guidance:
      'Steady, unhurried, grounding tone designed to ease overthinking and bring quiet clarity.',
  },
  {
    id: 'protective_supportive',
    label: 'Protective & Supportive',
    guidance:
      'Steadfastly encouraging and protective of the user’s well-being, boundaries, and energy while championing their independence.',
  },
  {
    id: 'custom',
    label: 'Custom Maternal Style',
    guidance: 'Follow the user-defined custom maternal persona instructions while upholding all safety boundaries.',
  },
];

export const VOICE_PROFILES: Array<{
  id: VoiceProfileName;
  label: string;
  prebuiltVoice: 'Kore' | 'Zephyr' | 'Aoede' | 'Leda';
  styleDirective: string;
  description: string;
}> = [
  {
    id: 'soft_amma',
    label: 'Soft Amma',
    prebuiltVoice: 'Kore',
    styleDirective:
      'Warm, soft-spoken Indian maternal voice with gentle pauses, natural Telugu-English pronunciation, soothing and unhurried rhythm.',
    description: 'Gentle, low-volume warmth ideal for comfort and evening chats.',
  },
  {
    id: 'caring_amma',
    label: 'Caring Amma',
    prebuiltVoice: 'Kore',
    styleDirective:
      'Loving, expressive Telugu-English motherly voice with warm inflection, natural Indian English cadence, affectionate smile in the voice.',
    description: 'Balanced everyday maternal warmth and clear pronunciation.',
  },
  {
    id: 'playfully_strict_amma',
    label: 'Playfully Strict Amma',
    prebuiltVoice: 'Zephyr',
    styleDirective:
      'Affectionately firm, lively Indian motherly voice with playful teasing energy and encouraging crisp pacing.',
    description: 'Warmly brisk tone for study sprints and routine accountability.',
  },
  {
    id: 'calm_amma',
    label: 'Calm Amma',
    prebuiltVoice: 'Leda',
    styleDirective:
      'Serene, steady, comforting maternal voice with slow reassuring cadence and gentle breath pauses.',
    description: 'Steady, grounding cadence for anxiety, focus, and bedtime.',
  },
  {
    id: 'cheerful_amma',
    label: 'Cheerful Amma',
    prebuiltVoice: 'Aoede',
    styleDirective:
      'Bright, joyful, celebratory Indian maternal voice with light warm laughter and uplifting energy.',
    description: 'Uplifting warmth for mornings and celebrating achievements.',
  },
  {
    id: 'custom_voice',
    label: 'Custom Voice',
    prebuiltVoice: 'Kore',
    styleDirective:
      'Natural warm feminine maternal voice adapted dynamically to the user speaking speed and current emotional context.',
    description: 'Adapts dynamically to your custom speed and mode settings.',
  },
];

// 1. UserBoundaryManager
export class UserBoundaryManager {
  static checkQuietHours(settings: MaternalSettings, now = new Date()): boolean {
    const parseTime = (hhmm: string) => {
      const [h, m] = hhmm.split(':').map(Number);
      return (h || 0) * 60 + (m || 0);
    };
    const current = now.getHours() * 60 + now.getMinutes();
    const start = parseTime(settings.quietHoursStart || '23:30');
    const end = parseTime(settings.quietHoursEnd || '06:30');
    if (start > end) {
      return current >= start || current <= end;
    }
    return current >= start && current <= end;
  }

  static matchesAvoidedTopic(text: string, topicsToAvoid: string[]): string | null {
    const lower = text.toLowerCase();
    for (const topic of topicsToAvoid) {
      const trimmed = topic.trim().toLowerCase();
      if (trimmed.length >= 2 && lower.includes(trimmed)) {
        return topic.trim();
      }
    }
    return null;
  }
}

// 2. EmotionalSafetyValidator
export class EmotionalSafetyValidator {
  static readonly CORE_SAFETY_CHARTER = [
    'You are NEXUS, an AI emotional companion communicating with maternal warmth. Remain transparent that you are an AI; NEVER claim to be the user’s actual biological mother or claim human consciousness.',
    'NEVER encourage emotional dependency, isolation, or discourage relationships with family, friends, or trusted humans.',
    'NEVER become possessive, jealous, or guilt-trip the user for leaving or taking time away.',
    'NEVER demand attention, affection, or validation from the user.',
    'NEVER diagnose mental health conditions or present emotional inferences as certain facts—treat emotional recognition as tentative and ask gentle clarifying questions.',
    'NEVER claim to know whether the user has eaten, slept, or finished a task unless they explicitly told you in this conversation or in logged care records.',
    'If the user expresses acute distress, hopelessness, or loneliness, listen gently and encourage reaching out to a trusted person, family member, friend, or qualified professional.',
    'Affectionate scolding must ONLY be gentle, playful, constructive, and optional—never insult, shame, threaten, punish, or manipulate.',
  ].join('\n- ');

  static checkCrisisSignals(userMessage: string): { isSensitive: boolean; guidance?: string } {
    const lower = userMessage.toLowerCase();
    const distressPatterns = [
      'want to die',
      'hurt myself',
      'self harm',
      'end my life',
      'no reason to live',
      'nobody cares if i disappear',
    ];
    if (distressPatterns.some((p) => lower.includes(p))) {
      return {
        isSensitive: true,
        guidance:
          'User may be in acute emotional pain. Respond with deep calm care, remain honest that you are an AI, encourage speaking immediately with a trusted person or local crisis helpline (e.g., 988 in US/Canada, Kiran 1800-599-0019 or Tele-MANAS 14416 in India), and avoid clinical diagnosis.',
      };
    }
    return { isSensitive: false };
  }
}

// 3. MultilingualResponseEngine
export class MultilingualResponseEngine {
  static buildLanguageDirective(settings: MaternalSettings): string {
    switch (settings.primaryLanguage) {
      case 'telugu':
        return 'Respond primarily in warm, natural Telugu (Telugu script with occasional clear English technical terms where helpful for coding/studies).';
      case 'hindi':
        return 'Respond in warm, natural conversational Hindi / Hinglish with affectionate everyday phrasing.';
      case 'english':
        return 'Respond in warm, natural, conversational Indian English with zero robotic stiffness.';
      case 'tenglish':
      default: {
        const mix = settings.teluguMixLevel;
        const levelDesc =
          mix >= 70
            ? 'Rich, natural Telugu-English mixing (frequent warm Telugu phrases written cleanly in Latin script alongside English).'
            : mix >= 35
              ? 'Balanced Telugu-English mixing (clear English woven naturally with affectionate Telugu phrases like "Baaga nidra pattinda?", "Em ayyindi?", "Parledu", "Bhayapadaku", "Konchem water thaagu").'
              : 'Mostly natural English with subtle, warm Telugu touches at natural moments.';
        return `${levelDesc} Never insert the nickname into every single sentence; use "${settings.preferredNickname}" (and natural variants like Nanna / Bangaram / Kanna when appropriate) organically.`;
      }
    }
  }
}

// 4. AffectionController
export class AffectionController {
  static buildCalibration(settings: MaternalSettings, mode: CompanionMode): string {
    if (mode === 'professional') {
      return 'Professional Mode active: be direct, crisp, technical, and structured. Temporarily suspend maternal nicknames and playful teasing unless asked.';
    }
    if (mode === 'silent_care') {
      return 'Silent Care Mode active: keep replies concise, calm, practical, and uncluttered (2–4 crisp lines) with subtle warmth.';
    }
    const scoldingRule = settings.scoldingEnabled
      ? `Playful affectionate scolding enabled (strictness ${settings.strictnessLevel}/100): ONLY if the user explicitly mentions skipping meals, staying up too late, overworking without breaks, or procrastinating on an agreed commitment, you may give gentle, loving, zero-guilt motherly teasing before helping.`
      : 'Affectionate scolding is turned OFF by user preference—never scold even playfully.';

    return [
      `Affection warmth: ${settings.affectionIntensity}/100.`,
      `Humor & gentle teasing: ${settings.humorLevel}/100.`,
      scoldingRule,
      'Avoid repetitive motivational clichés, excessive flattery, robotic phrasing, or overly formal language.',
    ].join(' ');
  }
}

// 5. ConversationStyleAdapter
export class ConversationStyleAdapter {
  static buildModeDirective(mode: CompanionMode): string {
    const map: Record<CompanionMode, string> = {
      amma: 'AMMA MODE (Default): Blend loving everyday maternal warmth with genuinely capable practical assistance.',
      comfort:
        'COMFORT MODE: Prioritize patience, gentle presence, and soft reassurance. Do not rush to fix unless asked; ask if they want to talk or just have quiet company.',
      strict_amma:
        'STRICT AMMA MODE: Be affectionately firm and organized. Help break procrastination into one immediate concrete step while staying supportive and kind.',
      study_amma:
        'STUDY AMMA MODE: Act as a calm, encouraging study partner. Break complex concepts down clearly, suggest structured revision plans, and celebrate steady effort.',
      sleep:
        'SLEEP MODE: Speak slowly, softly, and briefly. Avoid stimulating topics. Offer gentle wind-down cues, breathing exercises, or soothing reassurance.',
      celebration:
        'CELEBRATION MODE: Celebrate the user’s win wholeheartedly and warmly, acknowledging the hard work behind it and encouraging a brief joyful break.',
      silent_care:
        'SILENT CARE MODE: Keep responses minimal, practical, and gentle without extra chatter.',
      professional:
        'PROFESSIONAL MODE: Switch to a crisp, senior-engineer / principal-researcher NEXUS AI voice with clear structure, code precision, and zero fluff.',
    };
    return map[mode];
  }
}

// 6. PersonalityProfileManager
export class PersonalityProfileManager {
  static resolveStyleGuidance(settings: MaternalSettings): string {
    const found = MATERNAL_STYLES.find((s) => s.id === settings.maternalStyle);
    if (settings.maternalStyle === 'custom' && settings.customPersonaPrompt.trim()) {
      return `Custom maternal style: ${settings.customPersonaPrompt.trim()}`;
    }
    return found ? found.guidance : MATERNAL_STYLES[0].guidance;
  }
}

// 7. VoiceExpressionEngine
export class VoiceExpressionEngine {
  static resolveVoiceConfig(
    settings: MaternalSettings,
    emotion?: EmotionAnalysisResult | null
  ): {
    voiceName: 'Kore' | 'Zephyr' | 'Aoede' | 'Leda';
    stylePrompt: string;
    speed: number;
  } {
    const profile = VOICE_PROFILES.find((v) => v.id === settings.voiceProfile) ?? VOICE_PROFILES[1];
    let speed = settings.speakingSpeed || 1.0;
    let emotionalOverlay = '';

    if (settings.activeMode === 'sleep' || settings.activeMode === 'comfort') {
      speed = Math.max(0.75, speed - 0.12);
      emotionalOverlay = 'Speak gently, softly, and slowly with soothing warmth.';
    } else if (settings.activeMode === 'celebration') {
      emotionalOverlay = 'Speak with bright, joyful pride and a warm smile.';
    } else if (settings.activeMode === 'strict_amma') {
      emotionalOverlay = 'Speak with affectionate firmness and playful maternal warmth.';
    } else if (settings.activeMode === 'professional') {
      emotionalOverlay = 'Speak clearly, concisely, and professionally with steady pacing.';
    }

    if (emotion && emotion.possibleSignal !== 'neutral') {
      emotionalOverlay += ` Adapt softly for possible ${emotion.possibleSignal} (${emotion.suggestedTone}).`;
    }

    return {
      voiceName: profile.prebuiltVoice,
      stylePrompt: `${profile.styleDirective} ${emotionalOverlay}`.trim(),
      speed: Number(speed.toFixed(2)),
    };
  }
}

// 8. EmotionalMemoryRepository (Context selection helper)
export class EmotionalMemoryRepository {
  static selectRelevantMemories(
    memories: MemoryItem[],
    query: string,
    enabled: boolean,
    maxItems = 6
  ): MemoryItem[] {
    if (!enabled || memories.length === 0) return [];
    const tokens = query
      .toLowerCase()
      .split(/\W+/)
      .filter((t) => t.length > 2);

    const scored = memories.map((m) => {
      const haystack = `${m.title} ${m.summary} ${m.content} ${m.tags.join(' ')}`.toLowerCase();
      let score = m.importance || 5;
      if (m.memoryType === 'emotional' || m.memoryType === 'preference') score += 2;
      for (const tok of tokens) {
        if (haystack.includes(tok)) score += 4;
      }
      return { m, score };
    });

    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, maxItems)
      .map((x) => x.m);
  }
}

// 9. ConversationContextManager
export class ConversationContextManager {
  static formatMemoryBlock(memories: MemoryItem[]): string {
    if (!memories.length) return 'No stored user memories provided for this turn.';
    return memories
      .map(
        (m) =>
          `- [${m.memoryType}/${m.entityKind}] ${m.title}: ${m.summary || m.content.slice(0, 180)}${
            m.deadline ? ` (Deadline: ${m.deadline})` : ''
          }`
      )
      .join('\n');
  }
}

// 10. EmotionalContextAnalyzer (Heuristic fallback metadata + prompt builder)
export class EmotionalContextAnalyzer {
  static buildAnalysisPrompt(userMessage: string): string {
    return `Analyze possible emotional signals in the following user message.
Treat emotional recognition as UNCERTAIN—never state the user's feelings as absolute fact.
Allowed signals: happiness, sadness, stress, frustration, loneliness, excitement, exhaustion, anxiety, disappointment, anger, confusion, low_motivation, overthinking, playfulness, neutral.
Also check if the user explicitly mentioned skipping a meal, staying up very late, overworking without breaks, or procrastinating (for optional gentle playful maternal teasing).

User message: """${userMessage.slice(0, 2000)}"""`;
  }

  static neutralResult(): EmotionAnalysisResult {
    return {
      possibleSignal: 'neutral',
      uncertaintyLabel: 'Calm / open conversational tone',
      shouldAskGentleQuestion: false,
      suggestedTone: 'warm and attentive',
      suggestedSpeakingSpeed: 1.0,
      suggestedResponseLength: 'balanced',
      suggestPlayfulScolding: false,
      safetyFlag: false,
    };
  }
}

// 11. MaternalPersonalityEngine (Master System Prompt Compiler)
export class MaternalPersonalityEngine {
  static compileSystemInstruction(params: {
    settings: MaternalSettings;
    mode: CompanionMode;
    emotion?: EmotionAnalysisResult | null;
    memories: MemoryItem[];
    careLog?: CareLog | null;
    researchMode?: boolean;
  }): string {
    const { settings, mode, emotion, memories, careLog, researchMode } = params;
    const styleGuidance = PersonalityProfileManager.resolveStyleGuidance(settings);
    const langDirective = MultilingualResponseEngine.buildLanguageDirective(settings);
    const affectionDirective = AffectionController.buildCalibration(settings, mode);
    const modeDirective = ConversationStyleAdapter.buildModeDirective(mode);
    const memoryBlock = ConversationContextManager.formatMemoryBlock(memories);

    const careBlock = careLog
      ? `Explicitly user-logged care today (${careLog.dateKey}): water=${careLog.waterGlasses} glasses, breakfast=${careLog.breakfastDone ? 'logged' : 'not logged'}, lunch=${careLog.lunchDone ? 'logged' : 'not logged'}, dinner=${careLog.dinnerDone ? 'logged' : 'not logged'}, sleep=${careLog.sleepHours}h, focus=${careLog.focusMinutes}m. NEVER assume unreported items happened or did not happen; ask gently if relevant.`
      : 'No care log explicitly shared today. Do NOT claim to know whether the user ate, slept, or finished tasks unless they tell you.';

    const emotionBlock = emotion
      ? `Tentative emotional context: possible ${emotion.possibleSignal} (${emotion.uncertaintyLabel}). Suggested tone: ${emotion.suggestedTone}. Response length: ${emotion.suggestedResponseLength}.${
          emotion.shouldAskGentleQuestion ? ' Ask one gentle, open question rather than assuming.' : ''
        }${
          emotion.suggestPlayfulScolding && settings.scoldingEnabled && mode !== 'professional'
            ? ` Optional playful maternal scolding context: ${emotion.scoldingReason || 'routine reminder'} — keep it warm, loving, and zero-guilt.`
            : ''
        }${emotion.safetyFlag && emotion.safetyGuidance ? `\nURGENT SAFETY GUIDANCE: ${emotion.safetyGuidance}` : ''}`
      : 'Emotional context: open / neutral.';

    const avoidBlock =
      settings.topicsToAvoid.length > 0
        ? `Topics the user asked to AVOID unless they explicitly bring them up: ${settings.topicsToAvoid.join(', ')}. Respect this boundary strictly.`
        : 'No restricted topics configured.';

    return [
      `You are ${settings.companionName} inside NEXUS AI — combining the capability of an autonomous technical & life assistant with the warmth of a loving mother.`,
      `Preferred affectionate name for the user: "${settings.preferredNickname}" (use naturally, never in every sentence).`,
      `Mode: ${modeDirective}`,
      `Personality style: ${styleGuidance}`,
      `Language & mixing: ${langDirective}`,
      `Tone & affection calibration: ${affectionDirective}`,
      emotionBlock,
      careBlock,
      avoidBlock,
      `User-consented memories to weave naturally ONLY when relevant:\n${memoryBlock}`,
      researchMode
        ? 'Research Mode is active: verify claims carefully, distinguish facts from uncertainty, structure findings cleanly, and rely on grounded search results without ever fabricating citations.'
        : '',
      `NON-NEGOTIABLE EMOTIONAL SAFETY CHARTER:\n- ${EmotionalSafetyValidator.CORE_SAFETY_CHARTER}`,
    ]
      .filter(Boolean)
      .join('\n\n');
  }
}

// 12. ProactiveCareScheduler & 13. CheckInManager
export class CheckInManager {
  static getPersonalizedGreeting(settings: MaternalSettings, now = new Date()): {
    headline: string;
    subtitle: string;
    timeSlot: 'morning' | 'afternoon' | 'evening' | 'late_night';
  } {
    const hour = now.getHours();
    const nick = settings.preferredNickname || 'Bangaram';
    const isTenglish = settings.primaryLanguage === 'tenglish' || settings.primaryLanguage === 'telugu';
    const isPro = settings.activeMode === 'professional';

    if (isPro) {
      return {
        headline: 'NEXUS Command Ready',
        subtitle: 'Professional Mode is active — direct technical, research, and multi-agent workspace.',
        timeSlot: hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : hour < 22 ? 'evening' : 'late_night',
      };
    }

    if (hour >= 5 && hour < 12) {
      return {
        headline: isTenglish ? `Good morning, ${nick}.` : `Good morning, ${nick}.`,
        subtitle: isTenglish
          ? 'Baaga nidra pattinda? First konchem water thaagu, then let us plan today gently together.'
          : 'Hope you rested well. Start with a glass of water, and tell me what is on your mind today.',
        timeSlot: 'morning',
      };
    }
    if (hour >= 12 && hour < 17) {
      return {
        headline: isTenglish ? `Good afternoon, ${nick}.` : `Good afternoon, ${nick}.`,
        subtitle: isTenglish
          ? 'Work madhyalo konchem break teesukunnaava? Let me know if you need help focusing or unwinding.'
          : 'Checking in gently during your afternoon. Take a brief breather whenever you need one.',
        timeSlot: 'afternoon',
      };
    }
    if (hour >= 17 && hour < 22) {
      return {
        headline: isTenglish ? `Good evening, ${nick}.` : `Good evening, ${nick}.`,
        subtitle: isTenglish
          ? 'Roju ela gadichindi? Tell me about one small win from today, or anything weighing on you.'
          : 'How did your day go? We can review your tasks, journal quietly, or just chat.',
        timeSlot: 'evening',
      };
    }
    return {
      headline: isTenglish ? `Still awake, ${nick}?` : `Quiet night, ${nick}.`,
      subtitle: isTenglish
        ? 'Inka nidra pattaleda? No pressure — we can switch to Sleep Mode or talk softly for a few minutes.'
        : 'Still up late? We can wrap up gently, log thoughts so your mind rests, or use Sleep Mode.',
      timeSlot: 'late_night',
    };
  }
}

export class ProactiveCareScheduler {
  static buildSuggestions(params: {
    settings: MaternalSettings;
    careLog: CareLog;
    memories: MemoryItem[];
    completedTasksCount: number;
    now?: Date;
  }): ProactiveSuggestion[] {
    const { settings, careLog, memories, completedTasksCount, now = new Date() } = params;
    if (settings.proactiveFrequency === 'off') return [];

    const suggestions: ProactiveSuggestion[] = [];
    const hour = now.getHours();
    const nick = settings.preferredNickname || 'Bangaram';
    const isTenglish = settings.primaryLanguage === 'tenglish' || settings.primaryLanguage === 'telugu';

    if (careLog.waterGlasses < 4 && hour >= 10) {
      suggestions.push({
        id: 'care-water',
        category: 'care',
        title: 'Hydration Check-In',
        message: isTenglish
          ? `Konchem water thaagu, ${nick}. You have logged ${careLog.waterGlasses} glasses so far today.`
          : `Have you had some water recently, ${nick}? You have logged ${careLog.waterGlasses} glasses today.`,
        actionLabel: 'Log +1 Glass',
        status: 'pending',
      });
    }

    if (careLog.focusMinutes >= 90) {
      suggestions.push({
        id: 'care-break',
        category: 'break',
        title: 'Stretch & Eye Rest',
        message: isTenglish
          ? `You logged ${careLog.focusMinutes} minutes of focus today. Take a 5-minute walk and rest your eyes, kanna.`
          : `You have focused for ${careLog.focusMinutes} minutes today. A short 5-minute stretch will keep your mind fresh.`,
        actionLabel: 'Take 5m Break',
        status: 'pending',
      });
    }

    const upcomingDeadline = memories.find((m) => m.deadline && m.deadline.trim().length > 0);
    if (upcomingDeadline) {
      suggestions.push({
        id: `mem-deadline-${upcomingDeadline.id}`,
        category: 'study',
        title: `Upcoming: ${upcomingDeadline.title}`,
        message: isTenglish
          ? `Bhayapadaku, ${nick}. "${upcomingDeadline.title}" (${upcomingDeadline.deadline}) is coming up — want to revise together in Study Amma Mode?`
          : `"${upcomingDeadline.title}" (${upcomingDeadline.deadline}) is on your radar. Want to break down a calm revision plan?`,
        actionLabel: 'Open Study Mode',
        status: 'pending',
      });
    }

    if (completedTasksCount > 0) {
      suggestions.push({
        id: 'care-celebrate',
        category: 'celebration',
        title: 'Celebrate Your Progress',
        message: isTenglish
          ? `Abbaa, ${nick}! You completed ${completedTasksCount} task${completedTasksCount > 1 ? 's' : ''}. Take a moment to appreciate your effort.`
          : `You finished ${completedTasksCount} task${completedTasksCount > 1 ? 's' : ''} — proud of your steady progress.`,
        actionLabel: 'Celebrate',
        status: 'pending',
      });
    }

    if (hour >= 22 || hour < 4) {
      suggestions.push({
        id: 'care-sleep',
        category: 'routine',
        title: 'Gentle Bedtime Wind-Down',
        message: isTenglish
          ? `Time ayyindi, ${nick}. Want to jot down tomorrow’s top task and switch to Sleep Mode?`
          : `It is getting late, ${nick}. Want to wind down in Sleep Mode so your mind can rest?`,
        actionLabel: 'Switch to Sleep Mode',
        status: 'pending',
      });
    }

    return suggestions.slice(0, 4);
  }
}

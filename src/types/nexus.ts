export type ThemeName = 'cream' | 'lavender' | 'peach' | 'rose' | 'amoled';

export type CompanionMode =
  | 'amma'
  | 'comfort'
  | 'strict_amma'
  | 'study_amma'
  | 'sleep'
  | 'celebration'
  | 'silent_care'
  | 'professional';

export type MaternalStyle =
  | 'telugu_mother'
  | 'caring_indian_mother'
  | 'gentle_affectionate'
  | 'playfully_strict'
  | 'calm_comforting'
  | 'protective_supportive'
  | 'custom';

export type PrimaryLanguage = 'english' | 'telugu' | 'hindi' | 'tenglish';

export type VoiceProfileName =
  | 'soft_amma'
  | 'caring_amma'
  | 'playfully_strict_amma'
  | 'calm_amma'
  | 'cheerful_amma'
  | 'custom_voice';

export type EmotionalSignal =
  | 'happiness'
  | 'sadness'
  | 'stress'
  | 'frustration'
  | 'loneliness'
  | 'excitement'
  | 'exhaustion'
  | 'anxiety'
  | 'disappointment'
  | 'anger'
  | 'confusion'
  | 'low_motivation'
  | 'overthinking'
  | 'playfulness'
  | 'neutral';

export type OrbState =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'planning'
  | 'executing'
  | 'speaking'
  | 'awaiting_approval'
  | 'comforting'
  | 'sleep'
  | 'error'
  | 'offline';

export type MainTab = 'home' | 'assistant' | 'memory' | 'agents' | 'profile';

export type AgentWorkspaceSubTab =
  | 'orchestrator'
  | 'studio'
  | 'automation'
  | 'research'
  | 'learning'
  | 'productivity'
  | 'vision';

export interface MaternalSettings {
  ownerId: string;
  displayName: string;
  email: string;
  companionName: string;
  preferredNickname: string;
  maternalStyle: MaternalStyle;
  customPersonaPrompt: string;
  primaryLanguage: PrimaryLanguage;
  teluguMixLevel: number; // 0-100
  affectionIntensity: number; // 0-100
  strictnessLevel: number; // 0-100
  humorLevel: number; // 0-100
  voiceProfile: VoiceProfileName;
  speakingSpeed: number; // 0.75 - 1.5
  activeMode: CompanionMode;
  theme: ThemeName;
  reminderFrequency: 'gentle' | 'balanced' | 'frequent' | 'off';
  proactiveFrequency: 'low' | 'medium' | 'high' | 'off';
  morningGreetingTime: string;
  bedtimeReminder: string;
  quietHoursStart: string;
  quietHoursEnd: string;
  emotionalMemoryEnabled: boolean;
  scoldingEnabled: boolean;
  topicsToAvoid: string[];
}

export interface EmotionAnalysisResult {
  possibleSignal: EmotionalSignal;
  uncertaintyLabel: string;
  shouldAskGentleQuestion: boolean;
  suggestedTone: string;
  suggestedSpeakingSpeed: number;
  suggestedResponseLength: 'brief' | 'balanced' | 'unhurried';
  suggestPlayfulScolding: boolean;
  scoldingReason?: string;
  safetyFlag: boolean;
  safetyGuidance?: string;
}

export interface CitationItem {
  title: string;
  uri: string;
}

export interface AgentExecutionStep {
  phase:
    | 'Observe'
    | 'Understand'
    | 'Retrieve Context'
    | 'Plan'
    | 'Validate'
    | 'Approval'
    | 'Execute'
    | 'Verify'
    | 'Update Memory'
    | 'Report';
  agentName: string;
  detail: string;
  status: 'pending' | 'running' | 'completed' | 'awaiting_approval' | 'blocked' | 'canceled';
  riskLevel?: 'low' | 'medium' | 'high' | 'restricted';
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  text: string;
  mode: CompanionMode;
  emotionSignal?: EmotionalSignal;
  emotionNote?: string;
  citations?: CitationItem[];
  agentSteps?: AgentExecutionStep[];
  imagePreview?: string;
  createdAtMs: number;
}

export interface ConversationThread {
  id: string;
  ownerId: string;
  title: string;
  mode: CompanionMode;
  pinned: boolean;
  archived: boolean;
  isPrivate?: boolean;
  lastPreview: string;
  updatedAtMs: number;
}

export interface MemoryItem {
  id: string;
  ownerId: string;
  title: string;
  summary: string;
  content: string;
  memoryType: 'emotional' | 'episodic' | 'semantic' | 'preference' | 'project' | 'procedural' | 'working';
  sourceType: 'conversation' | 'note' | 'screenshot' | 'document' | 'receipt' | 'link' | 'code' | 'study';
  entityKind: 'person' | 'project' | 'document' | 'note' | 'event' | 'idea' | 'task' | 'topic' | 'preference';
  tags: string[];
  relatedIds: string[];
  deadline: string;
  importance: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface JournalEntry {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  moodCue: EmotionalSignal;
  energyLevel: number;
  gratitude: string;
  ammaReflection: string;
  createdAtMs: number;
}

export interface CareLog {
  id: string;
  ownerId: string;
  dateKey: string;
  waterGlasses: number;
  breakfastDone: boolean;
  lunchDone: boolean;
  dinnerDone: boolean;
  sleepHours: number;
  focusMinutes: number;
  notes: string;
}

export interface ProactiveSuggestion {
  id: string;
  category: 'care' | 'study' | 'celebration' | 'memory' | 'break' | 'routine';
  title: string;
  message: string;
  actionLabel: string;
  status: 'pending' | 'approved' | 'snoozed' | 'dismissed';
}

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  status: 'todo' | 'in_progress' | 'done';
  priority: 'low' | 'medium' | 'high';
  project: string;
  dueDate: string;
  estimateMins: number;
  createdAtMs: number;
}

export interface CustomAgent {
  id: string;
  ownerId: string;
  name: string;
  role: string;
  description: string;
  systemPrompt: string;
  riskLevel: 'low' | 'medium' | 'high';
  tools: string[];
  enabled: boolean;
  isBuiltin?: boolean;
}

export interface WorkflowStepNode {
  id: string;
  kind: 'trigger' | 'condition' | 'ai_reason' | 'approval' | 'action' | 'delay';
  label: string;
  detail: string;
  riskLevel: 'low' | 'medium' | 'high';
}

export interface WorkflowItem {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  triggerType: string;
  triggerDetail: string;
  approvalRequired: boolean;
  enabled: boolean;
  lastRunStatus: 'idle' | 'awaiting_approval' | 'completed' | 'failed' | 'canceled';
  steps: WorkflowStepNode[];
  createdAtMs: number;
}

export interface StudyCard {
  id: string;
  front: string;
  back: string;
  known: boolean;
}

export interface StudyDeck {
  id: string;
  ownerId: string;
  subject: string;
  title: string;
  masteryPct: number;
  cards: StudyCard[];
  createdAtMs: number;
}

export interface AuditLog {
  id: string;
  ownerId: string;
  actionType: string;
  agentName: string;
  summary: string;
  riskLevel: 'low' | 'medium' | 'high' | 'restricted';
  status: 'approved' | 'completed' | 'blocked' | 'canceled' | 'error';
  createdAtMs: number;
}

export interface DevTelemetryEntry {
  id: string;
  endpoint: string;
  model: string;
  durationMs: number;
  status: 'ok' | 'error' | 'aborted';
  timestampMs: number;
  note?: string;
}

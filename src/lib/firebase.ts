import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AuditLog,
  CareLog,
  ChatMessage,
  ConversationThread,
  CustomAgent,
  JournalEntry,
  MaternalSettings,
  MemoryItem,
  StudyDeck,
  TaskItem,
  WorkflowItem,
} from '../types/nexus.ts';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connection check required by Firebase integration guidelines
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export { onAuthStateChanged, signOut, type User };

export async function signInWithGooglePopup(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function tsToMs(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

function clip(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function pickEnum<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === 'string' && (allowed as readonly string[]).includes(val)
    ? (val as T)
    : fallback;
}

const MEMORY_TYPES = [
  'emotional',
  'episodic',
  'semantic',
  'preference',
  'project',
  'procedural',
  'working',
] as const;
const SOURCE_TYPES = [
  'conversation',
  'note',
  'screenshot',
  'document',
  'receipt',
  'link',
  'code',
  'study',
] as const;
const ENTITY_KINDS = [
  'person',
  'project',
  'document',
  'note',
  'event',
  'idea',
  'task',
  'topic',
  'preference',
] as const;
const TASK_STATUSES = ['todo', 'in_progress', 'done'] as const;
const RISK_LEVELS_3 = ['low', 'medium', 'high'] as const;
const RISK_LEVELS_4 = ['low', 'medium', 'high', 'restricted'] as const;
const WORKFLOW_STATUSES = ['idle', 'awaiting_approval', 'completed', 'failed', 'canceled'] as const;
const AUDIT_STATUSES = ['approved', 'completed', 'blocked', 'canceled', 'error'] as const;

// --- User Profile & Maternal Settings ---

export async function loadOrInitUserProfile(
  user: User,
  defaults: MaternalSettings
): Promise<MaternalSettings> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Partial<MaternalSettings>;
      return {
        ...defaults,
        ...data,
        ownerId: user.uid,
        displayName: data.displayName || user.displayName || defaults.displayName,
        email: data.email || user.email || '',
        topicsToAvoid: Array.isArray(data.topicsToAvoid) ? data.topicsToAvoid : [],
      };
    }

    const payload = {
      ownerId: user.uid,
      displayName: clip(user.displayName || defaults.displayName, 120),
      email: clip(user.email || '', 200),
      companionName: clip(defaults.companionName, 60) || 'Amma',
      preferredNickname: clip(defaults.preferredNickname, 40) || 'Bangaram',
      maternalStyle: clip(defaults.maternalStyle, 60),
      customPersonaPrompt: clip(defaults.customPersonaPrompt, 600),
      primaryLanguage: defaults.primaryLanguage,
      teluguMixLevel: defaults.teluguMixLevel,
      affectionIntensity: defaults.affectionIntensity,
      strictnessLevel: defaults.strictnessLevel,
      humorLevel: defaults.humorLevel,
      voiceProfile: clip(defaults.voiceProfile, 60),
      speakingSpeed: defaults.speakingSpeed,
      activeMode: clip(defaults.activeMode, 40),
      theme: defaults.theme,
      reminderFrequency: defaults.reminderFrequency,
      proactiveFrequency: defaults.proactiveFrequency,
      morningGreetingTime: clip(defaults.morningGreetingTime, 16),
      bedtimeReminder: clip(defaults.bedtimeReminder, 16),
      quietHoursStart: clip(defaults.quietHoursStart, 16),
      quietHoursEnd: clip(defaults.quietHoursEnd, 16),
      emotionalMemoryEnabled: defaults.emotionalMemoryEnabled,
      scoldingEnabled: defaults.scoldingEnabled,
      topicsToAvoid: defaults.topicsToAvoid.slice(0, 20),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload);
    return {
      ...defaults,
      ownerId: user.uid,
      displayName: payload.displayName,
      email: payload.email,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveUserSettings(uid: string, settings: MaternalSettings): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clip(settings.displayName, 120),
      companionName: clip(settings.companionName, 60) || 'Amma',
      preferredNickname: clip(settings.preferredNickname, 40) || 'Bangaram',
      maternalStyle: clip(settings.maternalStyle, 60),
      customPersonaPrompt: clip(settings.customPersonaPrompt, 600),
      primaryLanguage: settings.primaryLanguage,
      teluguMixLevel: Math.min(100, Math.max(0, Number(settings.teluguMixLevel) || 0)),
      affectionIntensity: Math.min(100, Math.max(0, Number(settings.affectionIntensity) || 0)),
      strictnessLevel: Math.min(100, Math.max(0, Number(settings.strictnessLevel) || 0)),
      humorLevel: Math.min(100, Math.max(0, Number(settings.humorLevel) || 0)),
      voiceProfile: clip(settings.voiceProfile, 60),
      speakingSpeed: Math.min(2.0, Math.max(0.5, Number(settings.speakingSpeed) || 1.0)),
      activeMode: clip(settings.activeMode, 40),
      theme: settings.theme,
      reminderFrequency: settings.reminderFrequency,
      proactiveFrequency: settings.proactiveFrequency,
      morningGreetingTime: clip(settings.morningGreetingTime, 16),
      bedtimeReminder: clip(settings.bedtimeReminder, 16),
      quietHoursStart: clip(settings.quietHoursStart, 16),
      quietHoursEnd: clip(settings.quietHoursEnd, 16),
      emotionalMemoryEnabled: Boolean(settings.emotionalMemoryEnabled),
      scoldingEnabled: Boolean(settings.scoldingEnabled),
      topicsToAvoid: settings.topicsToAvoid.map((t) => clip(t, 60)).filter(Boolean).slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Conversations & Messages ---

export async function listConversations(uid: string): Promise<ConversationThread[]> {
  const path = `users/${uid}/conversations`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          title: data.title,
          mode: data.mode,
          pinned: Boolean(data.pinned),
          archived: Boolean(data.archived),
          lastPreview: data.lastPreview || '',
          updatedAtMs: tsToMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createConversationDoc(
  uid: string,
  conv: ConversationThread
): Promise<void> {
  const path = `users/${uid}/conversations/${conv.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/conversations`, conv.id), {
      ownerId: uid,
      title: clip(conv.title, 160) || 'New Conversation',
      mode: clip(conv.mode, 40) || 'amma',
      pinned: Boolean(conv.pinned),
      archived: Boolean(conv.archived),
      lastPreview: clip(conv.lastPreview, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateConversationDoc(
  uid: string,
  convId: string,
  patch: Partial<Pick<ConversationThread, 'title' | 'mode' | 'lastPreview' | 'pinned' | 'archived'>>
): Promise<void> {
  const path = `users/${uid}/conversations/${convId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.title !== undefined) payload.title = clip(patch.title, 160) || 'Conversation';
    if (patch.mode !== undefined) payload.mode = clip(patch.mode, 40);
    if (patch.lastPreview !== undefined) payload.lastPreview = clip(patch.lastPreview, 300);
    if (patch.pinned !== undefined) payload.pinned = Boolean(patch.pinned);
    if (patch.archived !== undefined) payload.archived = Boolean(patch.archived);
    await updateDoc(doc(db, `users/${uid}/conversations`, convId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listMessages(uid: string, convId: string): Promise<ChatMessage[]> {
  const path = `users/${uid}/conversations/${convId}/messages`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          conversationId: data.conversationId,
          role: data.role,
          text: data.text,
          mode: data.mode,
          emotionSignal: data.emotionSignal,
          emotionNote: data.emotionNote,
          citations: Array.isArray(data.citations) ? data.citations : undefined,
          createdAtMs: tsToMs(data.createdAt),
        };
      })
      .sort((a, b) => a.createdAtMs - b.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createMessageDoc(uid: string, msg: ChatMessage): Promise<void> {
  const path = `users/${uid}/conversations/${msg.conversationId}/messages/${msg.id}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      conversationId: msg.conversationId,
      role: msg.role,
      text: clip(msg.text, 16000) || ' ',
      mode: clip(msg.mode, 40) || 'amma',
      createdAt: serverTimestamp(),
    };
    if (msg.emotionSignal) payload.emotionSignal = clip(msg.emotionSignal, 60);
    if (msg.emotionNote) payload.emotionNote = clip(msg.emotionNote, 240);
    if (msg.citations && msg.citations.length > 0) {
      payload.citations = msg.citations.slice(0, 12).map((c) => ({
        title: clip(c.title, 160),
        uri: clip(c.uri, 500),
      }));
    }
    await setDoc(doc(db, `users/${uid}/conversations/${msg.conversationId}/messages`, msg.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// --- MEMORA & Emotional Memories ---

export async function listMemories(uid: string): Promise<MemoryItem[]> {
  const path = `users/${uid}/memories`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(80));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          title: data.title,
          summary: data.summary || '',
          content: data.content,
          memoryType: data.memoryType,
          sourceType: data.sourceType,
          entityKind: data.entityKind,
          tags: Array.isArray(data.tags) ? data.tags : [],
          relatedIds: Array.isArray(data.relatedIds) ? data.relatedIds : [],
          deadline: data.deadline || '',
          importance: Number(data.importance) || 5,
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createMemoryDoc(uid: string, item: MemoryItem): Promise<void> {
  const path = `users/${uid}/memories/${item.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/memories`, item.id), {
      ownerId: uid,
      title: clip(item.title, 160) || 'Untitled Memory',
      summary: clip(item.summary, 600),
      content: clip(item.content, 8000) || clip(item.title, 160),
      memoryType: pickEnum(item.memoryType, MEMORY_TYPES, 'semantic'),
      sourceType: pickEnum(item.sourceType, SOURCE_TYPES, 'note'),
      entityKind: pickEnum(item.entityKind, ENTITY_KINDS, 'note'),
      tags: item.tags.map((t) => clip(t, 40)).filter(Boolean).slice(0, 15),
      relatedIds: item.relatedIds.filter(Boolean).slice(0, 20),
      deadline: clip(item.deadline, 40),
      importance: Math.min(10, Math.max(1, Number(item.importance) || 5)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateMemoryDoc(uid: string, item: MemoryItem): Promise<void> {
  const path = `users/${uid}/memories/${item.id}`;
  try {
    await updateDoc(doc(db, `users/${uid}/memories`, item.id), {
      title: clip(item.title, 160) || 'Untitled Memory',
      summary: clip(item.summary, 600),
      content: clip(item.content, 8000) || clip(item.title, 160),
      memoryType: pickEnum(item.memoryType, MEMORY_TYPES, 'semantic'),
      entityKind: pickEnum(item.entityKind, ENTITY_KINDS, 'note'),
      tags: item.tags.map((t) => clip(t, 40)).filter(Boolean).slice(0, 15),
      relatedIds: item.relatedIds.filter(Boolean).slice(0, 20),
      deadline: clip(item.deadline, 40),
      importance: Math.min(10, Math.max(1, Number(item.importance) || 5)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMemoryDoc(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/memories/${id}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/memories`, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Journal ---

export async function listJournalEntries(uid: string): Promise<JournalEntry[]> {
  const path = `users/${uid}/journal`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          title: data.title,
          content: data.content,
          moodCue: data.moodCue,
          energyLevel: Number(data.energyLevel) || 5,
          gratitude: data.gratitude || '',
          ammaReflection: data.ammaReflection || '',
          createdAtMs: tsToMs(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createJournalDoc(uid: string, entry: JournalEntry): Promise<void> {
  const path = `users/${uid}/journal/${entry.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/journal`, entry.id), {
      ownerId: uid,
      title: clip(entry.title, 160) || 'Reflection',
      content: clip(entry.content, 6000) || ' ',
      moodCue: clip(entry.moodCue, 60) || 'neutral',
      energyLevel: Math.min(10, Math.max(1, Number(entry.energyLevel) || 5)),
      gratitude: clip(entry.gratitude, 400),
      ammaReflection: clip(entry.ammaReflection, 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteJournalDoc(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/journal/${id}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/journal`, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Care Logs ---

export async function loadTodayCareLog(uid: string, dateKey: string): Promise<CareLog | null> {
  const docId = `care_${dateKey}`;
  const path = `users/${uid}/careLogs/${docId}`;
  try {
    const snap = await getDoc(doc(db, `users/${uid}/careLogs`, docId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      ownerId: data.ownerId,
      dateKey: data.dateKey,
      waterGlasses: Number(data.waterGlasses) || 0,
      breakfastDone: Boolean(data.breakfastDone),
      lunchDone: Boolean(data.lunchDone),
      dinnerDone: Boolean(data.dinnerDone),
      sleepHours: Number(data.sleepHours) || 0,
      focusMinutes: Number(data.focusMinutes) || 0,
      notes: data.notes || '',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCareLogDoc(uid: string, log: CareLog): Promise<void> {
  const docId = `care_${log.dateKey}`;
  const path = `users/${uid}/careLogs/${docId}`;
  const ref = doc(db, `users/${uid}/careLogs`, docId);
  try {
    const existing = await getDoc(ref);
    const fields = {
      waterGlasses: Math.min(30, Math.max(0, Number(log.waterGlasses) || 0)),
      breakfastDone: Boolean(log.breakfastDone),
      lunchDone: Boolean(log.lunchDone),
      dinnerDone: Boolean(log.dinnerDone),
      sleepHours: Math.min(24, Math.max(0, Number(log.sleepHours) || 0)),
      focusMinutes: Math.min(1440, Math.max(0, Number(log.focusMinutes) || 0)),
      notes: clip(log.notes, 500),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        dateKey: log.dateKey,
        ...fields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// --- Tasks ---

export async function listTasks(uid: string): Promise<TaskItem[]> {
  const path = `users/${uid}/tasks`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          title: data.title,
          description: data.description || '',
          status: data.status,
          priority: data.priority,
          project: data.project,
          dueDate: data.dueDate || '',
          estimateMins: Number(data.estimateMins) || 25,
          createdAtMs: tsToMs(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createTaskDoc(uid: string, task: TaskItem): Promise<void> {
  const path = `users/${uid}/tasks/${task.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/tasks`, task.id), {
      ownerId: uid,
      title: clip(task.title, 200) || 'Untitled Task',
      description: clip(task.description, 1000),
      status: pickEnum(task.status, TASK_STATUSES, 'todo'),
      priority: pickEnum(task.priority, RISK_LEVELS_3, 'medium'),
      project: clip(task.project, 80) || 'Personal',
      dueDate: clip(task.dueDate, 40),
      estimateMins: Math.min(2400, Math.max(0, Number(task.estimateMins) || 25)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateTaskStatusDoc(
  uid: string,
  taskId: string,
  status: TaskItem['status']
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, `users/${uid}/tasks`, taskId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTaskDoc(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/tasks`, taskId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Custom Agents ---

export async function listCustomAgents(uid: string): Promise<CustomAgent[]> {
  const path = `users/${uid}/agents`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        name: data.name,
        role: data.role,
        description: data.description || '',
        systemPrompt: data.systemPrompt,
        riskLevel: data.riskLevel,
        tools: Array.isArray(data.tools) ? data.tools : [],
        enabled: Boolean(data.enabled),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createCustomAgentDoc(uid: string, agent: CustomAgent): Promise<void> {
  const path = `users/${uid}/agents/${agent.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/agents`, agent.id), {
      ownerId: uid,
      name: clip(agent.name, 80) || 'Custom Agent',
      role: clip(agent.role, 120) || 'Specialist',
      description: clip(agent.description, 500),
      systemPrompt: clip(agent.systemPrompt, 4000) || 'Assist clearly and safely.',
      riskLevel: pickEnum(agent.riskLevel, RISK_LEVELS_3, 'low'),
      tools: agent.tools.map((t) => clip(t, 40)).slice(0, 12),
      enabled: Boolean(agent.enabled),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCustomAgentDoc(uid: string, agentId: string): Promise<void> {
  const path = `users/${uid}/agents/${agentId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/agents`, agentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Workflows ---

export async function listWorkflows(uid: string): Promise<WorkflowItem[]> {
  const path = `users/${uid}/workflows`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        name: data.name,
        description: data.description || '',
        triggerType: data.triggerType,
        triggerDetail: data.triggerDetail || '',
        approvalRequired: Boolean(data.approvalRequired),
        enabled: Boolean(data.enabled),
        lastRunStatus: data.lastRunStatus,
        steps: Array.isArray(data.steps) ? data.steps : [],
        createdAtMs: tsToMs(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createWorkflowDoc(uid: string, wf: WorkflowItem): Promise<void> {
  const path = `users/${uid}/workflows/${wf.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/workflows`, wf.id), {
      ownerId: uid,
      name: clip(wf.name, 120) || 'Automation',
      description: clip(wf.description, 500),
      triggerType: clip(wf.triggerType, 60) || 'manual',
      triggerDetail: clip(wf.triggerDetail, 200),
      approvalRequired: Boolean(wf.approvalRequired),
      enabled: Boolean(wf.enabled),
      lastRunStatus: pickEnum(wf.lastRunStatus, WORKFLOW_STATUSES, 'idle'),
      steps: wf.steps.slice(0, 20),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateWorkflowStateDoc(
  uid: string,
  wfId: string,
  patch: Pick<WorkflowItem, 'enabled' | 'lastRunStatus'>
): Promise<void> {
  const path = `users/${uid}/workflows/${wfId}`;
  try {
    await updateDoc(doc(db, `users/${uid}/workflows`, wfId), {
      enabled: Boolean(patch.enabled),
      lastRunStatus: pickEnum(patch.lastRunStatus, WORKFLOW_STATUSES, 'idle'),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteWorkflowDoc(uid: string, wfId: string): Promise<void> {
  const path = `users/${uid}/workflows/${wfId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/workflows`, wfId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Study Decks ---

export async function listStudyDecks(uid: string): Promise<StudyDeck[]> {
  const path = `users/${uid}/studyDecks`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        subject: data.subject,
        title: data.title,
        masteryPct: Number(data.masteryPct) || 0,
        cards: Array.isArray(data.cards) ? data.cards : [],
        createdAtMs: tsToMs(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveStudyDeckDoc(uid: string, deck: StudyDeck, isNew: boolean): Promise<void> {
  const path = `users/${uid}/studyDecks/${deck.id}`;
  try {
    const base = {
      subject: clip(deck.subject, 100) || 'General',
      title: clip(deck.title, 160) || 'Study Deck',
      masteryPct: Math.min(100, Math.max(0, Number(deck.masteryPct) || 0)),
      cards: deck.cards.slice(0, 50),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(doc(db, `users/${uid}/studyDecks`, deck.id), {
        ownerId: uid,
        ...base,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, `users/${uid}/studyDecks`, deck.id), base);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// --- Audit Logs ---

export async function listAuditLogs(uid: string): Promise<AuditLog[]> {
  const path = `users/${uid}/auditLogs`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          actionType: data.actionType,
          agentName: data.agentName,
          summary: data.summary,
          riskLevel: data.riskLevel,
          status: data.status,
          createdAtMs: tsToMs(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createAuditLogDoc(uid: string, entry: AuditLog): Promise<void> {
  const path = `users/${uid}/auditLogs/${entry.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/auditLogs`, entry.id), {
      ownerId: uid,
      actionType: clip(entry.actionType, 80) || 'agent_run',
      agentName: clip(entry.agentName, 80) || 'Master Orchestrator',
      summary: clip(entry.summary, 600) || 'Action executed',
      riskLevel: pickEnum(entry.riskLevel, RISK_LEVELS_4, 'low'),
      status: pickEnum(entry.status, AUDIT_STATUSES, 'completed'),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

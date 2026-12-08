/**
 * Security Rule Verification Suite — Dirty Dozen Invariant Checks
 * Documents the 12 adversarial security test cases against firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actorUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated profile read',
    operation: 'get',
    path: '/users/user_a',
    actorUid: null,
    emailVerified: false,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-tenant PII read',
    operation: 'get',
    path: '/users/user_b',
    actorUid: 'user_a',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified email write',
    operation: 'create',
    path: '/users/user_a/tasks/task_1',
    actorUid: 'user_a',
    emailVerified: false,
    payload: { ownerId: 'user_a', title: 'Study', status: 'todo', priority: 'high', project: 'Exams' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Owner ID spoofing on create',
    operation: 'create',
    path: '/users/user_a/memories/mem_1',
    actorUid: 'user_a',
    emailVerified: true,
    payload: { ownerId: 'user_b', title: 'Spoofed', content: 'Data' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow / ghost field injection on profile',
    operation: 'create',
    path: '/users/user_a',
    actorUid: 'user_a',
    emailVerified: true,
    payload: { ownerId: 'user_a', companionName: 'Amma', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Path variable ID poisoning',
    operation: 'create',
    path: '/users/user_a/tasks/invalid$id!bad',
    actorUid: 'user_a',
    emailVerified: true,
    payload: { ownerId: 'user_a', title: 'Bad ID' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Oversized string denial-of-wallet payload',
    operation: 'create',
    path: '/users/user_a/tasks/task_big',
    actorUid: 'user_a',
    emailVerified: true,
    payload: { ownerId: 'user_a', title: 'A'.repeat(25000), status: 'todo', priority: 'low', project: 'General' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Unbounded tags list injection',
    operation: 'create',
    path: '/users/user_a/memories/mem_tags',
    actorUid: 'user_a',
    emailVerified: true,
    payload: { ownerId: 'user_a', title: 'Overflow', tags: Array.from({ length: 40 }, (_, i) => `tag_${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client-forged createdAt timestamp',
    operation: 'create',
    path: '/users/user_a/journal/j_forged',
    actorUid: 'user_a',
    emailVerified: true,
    payload: { ownerId: 'user_a', title: 'Entry', content: 'Text', moodCue: 'calm', energyLevel: 5, createdAt: '2020-01-01' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable ownerId / createdAt mutation on update',
    operation: 'update',
    path: '/users/user_a/tasks/task_1',
    actorUid: 'user_a',
    emailVerified: true,
    payload: { ownerId: 'user_b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Audit log tampering update',
    operation: 'update',
    path: '/users/user_a/auditLogs/log_1',
    actorUid: 'user_a',
    emailVerified: true,
    payload: { status: 'approved' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Orphaned message creation without parent conversation',
    operation: 'create',
    path: '/users/user_a/conversations/nonexistent_conv/messages/msg_1',
    actorUid: 'user_a',
    emailVerified: true,
    payload: { ownerId: 'user_a', conversationId: 'nonexistent_conv', role: 'user', text: 'Hi', mode: 'amma' },
    expected: 'PERMISSION_DENIED',
  },
];

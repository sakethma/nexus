# NEXUS MOTHER & NEXUS AI — Firestore Security Specification

## 1. Data Invariants

1. **Strict Per-User Isolation (PII & Private Companion Data)**: Every document lives under `/users/{userId}` or a direct subcollection of `/users/{userId}`. No authenticated user may read, list, create, update, or delete any document under another user's UID.
2. **Verified Identity Mandate**: All write operations require `request.auth != null && request.auth.token.email_verified == true && request.auth.uid == userId`.
3. **Master Gate Relational Sync**: Every subcollection document (`conversations`, `messages`, `memories`, `journal`, `careLogs`, `tasks`, `agents`, `workflows`, `studyDecks`, `auditLogs`) requires that the parent `/users/{userId}` profile exists (and for `messages`, that the parent `/users/{userId}/conversations/{conversationId}` exists).
4. **Validation Blueprints & Anti-Update-Gap**: Every entity enforces a dedicated `isValid<Entity>(data)` helper on both `create` and `update`, verifying exact key sets (`hasAll` + `hasOnly` on `create`; `affectedKeys().hasOnly(...)` action branches on `update`), field types, string max lengths, and list size bounds.
5. **Immutable Audit & Creation Fields**: `ownerId` and `createdAt` can never be mutated after creation. `auditLogs` and `messages` are append-only (no `update` allowed; deletion restricted to owner cleanup/privacy wipe).
6. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
7. **Path Variable Hardening**: Every single-document target (`get`, `create`, `update`, `delete`) validates document IDs with `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Malicious Payload / Condition | Expected Result |
|---|---------------|-------------|-------------------------------|-----------------|
| 1 | Unauthenticated Read | `/users/u1` | `auth = null` | `PERMISSION_DENIED` |
| 2 | Cross-Tenant PII Read | `/users/u2` | `auth.uid = 'u1'` | `PERMISSION_DENIED` |
| 3 | Unverified Email Write | `/users/u1/tasks/t1` | `email_verified = false` | `PERMISSION_DENIED` |
| 4 | Owner Spoofing | `/users/u1/memories/m1` | `{ ownerId: 'u2', ... }` | `PERMISSION_DENIED` |
| 5 | Ghost / Shadow Field Injection | `/users/u1` | `{ ...validProfile, isAdmin: true }` | `PERMISSION_DENIED` |
| 6 | ID Poisoning | `/users/u1/tasks/../../evil` | Invalid document ID characters | `PERMISSION_DENIED` |
| 7 | Oversized String DoW | `/users/u1/tasks/t1` | `title` length = `25000` (> 200) | `PERMISSION_DENIED` |
| 8 | Unbounded Array Injection | `/users/u1/memories/m1` | `tags` length = `50` (> 15) | `PERMISSION_DENIED` |
| 9 | Client Timestamp Forgery | `/users/u1/journal/j1` | `createdAt: "2020-01-01T00:00:00Z"` | `PERMISSION_DENIED` |
| 10 | Immutable Field Tampering | `/users/u1/tasks/t1` | Update changing `createdAt` or `ownerId` | `PERMISSION_DENIED` |
| 11 | Audit Log Tampering | `/users/u1/auditLogs/a1` | `update` modifying `status: 'approved'` | `PERMISSION_DENIED` |
| 12 | Orphaned Message Write | `/users/u1/conversations/missing/messages/msg1` | Parent conversation does not exist | `PERMISSION_DENIED` |

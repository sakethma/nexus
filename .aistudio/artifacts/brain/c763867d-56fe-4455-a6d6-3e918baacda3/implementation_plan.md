# NEXUS MOTHER & NEXUS AI — Maternal Companion & Autonomous Intelligence System

NEXUS combines the warmth, cultural familiarity, and emotional intelligence of a caring Telugu-English mother (**NEXUS MOTHER**) with a complete autonomous multi-agent personal intelligence suite (**NEXUS AI**). Built as a responsive full-stack web application backed by live Gemini intelligence, expressive voice synthesis, and Firebase cloud synchronization, every workspace adapts seamlessly between loving maternal companionship and focused professional execution.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> The following core decisions were confirmed during our alignment and govern the architecture below. When you approve this plan, I will first prompt you to complete the one-click Firebase provisioning dialog so cloud login and cross-device sync are live before building the application.

- **Confirmed Scope — Complete Unified System**: Deliver **everything** across both NEXUS MOTHER (maternal personality engine, 14-signal emotional intelligence, emotional memory, daily care, affectionate scolding, expressive voice, emotional journal, 8 companion modes, safety guardrails) and the broader NEXUS AI operating layer (multi-agent orchestration, Agent Studio, MEMORA second brain, interactive Knowledge Graph, visual Automation Builder, Vision/OCR intelligence, Grounded Research Mode, Learning Studio, Productivity workspace, Command Palette, Emergency Stop, and Developer Observability).
- **Confirmed Default Theme — Warm Cream**: Launch in **Warm Cream with soft peach warmth**, while providing instant switching across all five requested palettes (**Warm Cream**, **Soft Lavender**, **Peach**, **Rose**, and **AMOLED Black**).
- **Confirmed Default Maternal Persona — Caring Telugu-English Amma**: Default to natural Telugu-English (`Tenglish`) warmth using affectionate names like *Nanna* and *Bangaram* organically (never forced into every sentence), with full configuration for all 7 maternal styles, 4 languages (English, Telugu, Hindi, Mixed Telugu-English), custom nicknames, and strictness/humor sliders.
- **Confirmed Persistence — Firebase Cloud Sync**: Authenticate with Google Sign-In via Firebase Authentication and synchronize memories, conversations, emotional journals, care routines, tasks, custom agents, and automations across devices in Cloud Firestore, with hardened per-user security rules and an optional instant Guest Preview mode before login.
- **Web Platform Adaptation Note**: Because this environment runs as a live web application rather than a native Android APK, Android-only hardware hooks (overlay bubbles, system-wide NotificationListener, MediaProjection) are faithfully realized through browser-native equivalents—an expandable in-app floating companion orb, user-initiated clipboard/screenshot/camera capture, browser notifications & scheduled daily care check-ins, and a mobile-first responsive touch interface.

---

## 1. Overview & Core Concept

- **What It Does**: NEXUS MOTHER acts as an emotionally perceptive AI companion and full-capability personal assistant in one unified workspace. In **Amma Mode**, it greets you warmly, notices emotional cues tentatively without assuming, checks in on your meals, hydration, rest, and study goals, celebrates completed milestones, offers playful affectionate scolding when invited, and speaks in an expressive maternal voice. At the same time, it powers real autonomous productivity: orchestrating specialized agents (Research, Coding, Vision/OCR, Study, Productivity, Finance, Security), organizing everything you share into **MEMORA** (your searchable second brain and interactive knowledge graph), and turning natural language into structured visual automations.
- **Target Audience / Persona**: Students, developers, builders, and everyday users who want a high-capability personal AI operating system that feels comforting, culturally authentic, safe, and humanly warm rather than cold or transactional.
- **Key Value**: Bridges emotional well-being with practical execution—helping you debug code, prepare for exams, organize receipts and notes, and plan your day while gently reminding you to drink water, eat on time, and rest, all while remaining transparently an AI that respects your autonomy and real-world relationships.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **First Launch & Emotional Greeting**:
   - Opens directly into the **Home Command Center** bathed in Warm Cream tones, centered around the **Soft Breathing Maternal Intelligence Orb**, a time-aware personalized greeting (*"Good morning, bangaram! Baaga nidra pattinda?"*), a subtle cloud-sync sign-in action, and quick-switch **Companion Modes** (Amma, Comfort, Strict Amma, Study Amma, Sleep, Celebration, Silent Care, Professional).
   - Below the focal orb sits the **Daily Care & Routine Strip** (water, meals, study/focus timer, bedtime routine, upcoming exam/milestone awareness) and the **Proactive Suggestion Inbox** where you approve, snooze, or dismiss gentle check-ins.
2. **Multimodal Chat & Voice Companion**:
   - **Assistant View** supports streaming markdown + syntax-highlighted code, image/screenshot/document upload for instant OCR and visual analysis, conversation branching/search/pinning, mode switching (Normal, Research with live web citations, Agent Orchestration with transparent step traces, Private temporary chat), and one-tap **Speak / Voice Mode**.
   - **Full-Screen Voice Sanctuary** centers the reactive breathing orb and live Web Audio waveform, supporting push-to-talk or hands-free voice input (Web Speech + Gemini transcription), interruptible expressive maternal TTS across 6 voice profiles, and live bilingual transcript display.
3. **MEMORA Second Brain & Interactive Memory Universe**:
   - Capture notes, screenshots, receipts, links, or code snippets; Gemini automatically extracts text (OCR), summarizes, tags, detects deadlines, and links related concepts.
   - Switch between the **Memory Library & Timeline**, **Emotional Memory Vault** (inspect, edit, or delete personal details, favorite foods, important dates, and off-limit topics), and the **Interactive 2D Knowledge Graph** (drag, pan, zoom, filter by entity type, inspect node connections, and edit relationships).
4. **Multi-Agent Studio, Automation & Workspaces**:
   - **Agents & Workspaces** houses the **Master Orchestrator Execution Monitor** (live step pipeline: Observe → Understand → Retrieve Context → Plan → Validate → Approve → Execute → Verify → Update Memory), **Agent Studio** (create, configure, test custom agents + 15 specialized starter agents), **Visual Automation Builder** (natural-language-to-node workflow editor with dry-run testing & approval gates), **Grounded Research Workspace**, **Learning Studio** (flashcards, quizzes, spaced repetition, exam planner), and **Productivity Board** (Kanban tasks, Pomodoro focus timer, habits, and Emotional Journal).
5. **Maternal Personalization, Safety & Observability**:
   - **Profile & Settings** provides complete control over companion name, nickname, primary language, Telugu-English mixing ratio, affection/strictness/humor sliders, voice profile & speaking speed, morning/bedtime schedule, quiet hours, topics to avoid, theme switching (5 themes), Privacy Vault (data export, memory wipe), Emergency Stop control, and the optional **Developer Observability Console**.

### Visual Identity & Theme

- **Aesthetic Direction**: **Warm Sanctuary meets Precision Workspace** — comforting, organic, uncluttered, and quietly refined. No generic purple neon gradients, no cluttered badge clusters, no mechanical pseudo-code labels, and no nested cards-within-cards.
- **Color Palette & 5 Switchable Themes**:
  - **Warm Cream (Default)**: `--background` `#FBF7F0` (60% warm linen canvas), `--surface` `#F4ECE0` / `#FFFFFF` (30% subtle layered surfaces with 1px `#E6D9C7` hairlines), `--primary` `#C26D4A` (terracotta-peach maternal warmth, 10% action accent), `--secondary` `#D98A6C`, `--foreground` `#2B211B` (deep espresso ink for WCAG AA+ contrast), `--muted` `#756256`.
  - **Soft Lavender**: `#F7F5FB` canvas, `#EFEBF7` surfaces, `#7C5CBF` primary accent, `#261F36` ink.
  - **Peach**: `#FFF6F0` canvas, `#FCEADF` surfaces, `#D46A43` primary accent, `#332018` ink.
  - **Rose**: `#FDF5F7` canvas, `#F7E8EC` surfaces, `#BE5672` primary accent, `#311D24` ink.
  - **AMOLED Black** (Dark Mode via `@custom-variant dark` + `[data-theme="amoled"]`): `#000000` primary canvas, `#0C0C0E` / `#141418` elevated surfaces, `#26262C` borders, `#A78BFA` violet + `#F59E0B` warm amber dual accent, `#F8F8FA` optically compensated ink.
- **Typography & Hierarchy**:
  - **Display / Greetings / Companion Presence**: `Fraunces` (soft, expressive optical serif) with `text-wrap: balance` to prevent orphan headline words.
  - **UI & Body Prose**: `Plus Jakarta Sans` (clean humanist readability at 14px–16px, 1.6 line-height, Regular 400 and SemiBold 600 weights).
  - **Metrics, Timers & Code**: `JetBrains Mono` with `font-variant-numeric: tabular-nums` so counters, timestamps, and agent budgets never jitter.
- **Component Styling & Responsive Layout**:
  - **Desktop (1440px baseline)**: Persistent `256px` left navigation rail (`Home`, `Assistant`, `Memory`, `Agents`, `Profile` + quick Command Palette trigger `Cmd/Ctrl+K` and Emergency Stop) paired with a clean 3-zone top bar (single-line breadcrumb/title, contextual view tabs, and 1 primary action) and spacious multi-column content canvas.
  - **Mobile (375px–430px)**: Compact `52px` sticky header + `64px` fixed bottom 5-tab navigation bar (keeping aggregate sticky chrome strictly under 15% of viewport height) with `44px+` touch targets and bottom-sheet drawers for quick care check-ins and mode switches.
  - **Zero-Pill Metadata Discipline**: Dates, categories, confidence levels, and emotional cues appear as clean inline typographic text separated by `·` rather than boxed pill stacks.

### Interactive Feedback & Motion

- **Breathing Companion Orb**: Smooth GPU-composited (`transform`, `opacity`) breathing cycle synced to companion state (slow 4s inhale/exhale in Sleep/Comfort mode, gentle ripple when speaking, focused orbital ring when orchestrating agents). Respects `prefers-reduced-motion`.
- **Sub-200ms Micro-Interactions**: Instant optimistic state updates for daily care check-ins, task completions, and journal entries, paired with warm non-intrusive completion toasts, skeleton loading placeholders matching row geometry, clear empty states with primary actions, and React Error Boundaries for resilient error recovery.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Server-Side Gemini Engine with Task-Matched Models**:
  - *Chosen Approach*: Route all AI intelligence through Express `/api/*` endpoints using `@google/genai`: `gemini-4-hydrogen` for streaming maternal chat, multi-agent reasoning, vision/OCR, and `googleSearch`-grounded research; `gemini-3.1-flash-lite` for rapid emotional signal classification, safety validation, and memory extraction; `gemini-3.8-flash-tts` / `gemini-3.8-flash-lite-tts` (via `v1beta` `ttsAi`) for expressive maternal speech; and `gemini-3.5-transcribe` for voice/audio transcription.
  - *Why*: Keeps API credentials securely server-side, guarantees zero deprecated models, unlocks genuine live web citations and expressive vocal nuance (warm pauses, laughter, Telugu/Indian English phrasing), and works seamlessly on standard Gemini API keys without requiring paid-tier gating.
  - *Alternatives Considered*: Browser-only Web Speech Synthesis (sounds robotic and lacks maternal warmth—kept only as an optional zero-latency offline fallback if TTS audio is unavailable).

- **Decision 2 — Cloud-First Firebase Sync with Seamless Guest Preview**:
  - *Chosen Approach*: Use Firebase Auth (Google Sign-In popup) and Cloud Firestore with strict `/users/{uid}/...` document ownership rules, bounded queries (`limit`), debounced settings writes, and structured error handling. Before sign-in, users can still interact immediately in local session mode and click "Sign in with Google" to persist and sync their memories, chats, agents, and settings across devices.
  - *Why*: Eliminates login friction on first glance while delivering true cross-device cloud sync, data isolation, and quota-efficient Firestore reads/writes.
  - *Alternatives Considered*: Hard login wall on launch (creates unnecessary friction) or localStorage-only (cannot sync across devices).

- **Decision 3 — Layered Modular Architecture for Emotional Intelligence & Safety**:
  - *Chosen Approach*: Implement all 13 specified intelligence components (`MaternalPersonalityEngine`, `EmotionalContextAnalyzer`, `ConversationStyleAdapter`, `AffectionController`, `EmotionalMemoryRepository`, `VoiceExpressionEngine`, `ProactiveCareScheduler`, `CheckInManager`, `PersonalityProfileManager`, `EmotionalSafetyValidator`, `ConversationContextManager`, `MultilingualResponseEngine`, `UserBoundaryManager`) as clean, composable TypeScript modules driving prompt construction, post-generation safety verification, and UI state.
  - *Why*: Makes every maternal guardrail auditable and enforceable—ensuring NEXUS never claims to be the user's real mother, never fabricates eating/sleeping facts, treats emotional signals as uncertain, respects topics-to-avoid, and encourages real human support when needed.

- **Decision 4 — Transparent Risk-Gated Multi-Agent Execution**:
  - *Chosen Approach*: Every orchestrated agent run and workflow follows the explicit lifecycle (`Observe → Understand → Retrieve Context → Plan → Validate → Approval Gate → Execute → Verify → Update Memory → Report`) with step limits, retry caps, risk tiers (Low / Medium / High / Restricted), and a global **Emergency Stop** button that aborts active streams and cancels pending runs.
  - *Why*: Honors the strict safety and non-fake-execution mandate—no fabricated reasoning logs or silent high-risk actions.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                     NEXUS Web Client (React + Tailwind v4)                   │
│  ┌────────────────────┐  ┌────────────────────────────────────────────────┐  │
│  │ Theme & Auth Shell │  │  5 Core Navigation Hubs (Desktop Rail / Mobile │  │
│  │ • 5 Theme Palettes │  │  Bottom Tabs + Cmd+K Command Palette + E-Stop) │  │
│  │ • Firebase Auth    │  │  ┌──────────┐ ┌───────────┐ ┌───────────────┐  │  │
│  │ • ErrorBoundary    │  │  │  Home &  │ │ Assistant │ │ MEMORA Second │  │  │
│  │ • Floating Orb     │  │  │Daily Care│ │Chat+Voice │ │Brain + Graph  │  │  │
│  └────────────────────┘  │  └──────────┘ └───────────┘ └───────────────┘  │  │
│                          │  ┌────────────────────────┐ ┌───────────────┐  │  │
│  ┌────────────────────┐  │  │ Agents, Automations,   │ │ Profile, Safe │  │  │
│  │ Maternal Core Layer│  │  │ Research, Learn & Tasks│ │ Settings, Dev │  │  │
│  │ • 13 EI Modules    │  │  └────────────────────────┘ └───────────────┘  │  │
│  │ • Care Scheduler   │  └────────────────────────────────────────────────┘  │
│  └─────────┬──────────┘                           │                          │
└────────────┼──────────────────────────────────────┼──────────────────────────┘
             │ Authenticated Firestore SDK          │ REST / SSE Streams
             ▼                                      ▼
┌─────────────────────────────┐      ┌─────────────────────────────────────────┐
│  Firebase Cloud Platform    │      │    Express Backend (server.ts + Vite)   │
│  • Google Auth (Popup)      │      │  • /api/chat/stream   (SSE Streaming)   │
│  • Cloud Firestore (Rules)  │      │  • /api/emotion/analyze (14 Signals)    │
│    /users/{uid}/profile     │      │  • /api/voice/tts     (Gemini 3.8 TTS)  │
│    /users/{uid}/messages    │      │  • /api/voice/transcribe (Transcribe)   │
│    /users/{uid}/memories    │      │  • /api/agents/run    (Orchestrator)    │
│    /users/{uid}/journal     │      │  • /api/vision/analyze (OCR + Images)   │
│    /users/{uid}/tasks       │      │  • /api/research/run  (Search Grounded) │
│    /users/{uid}/agents      │      │  • /api/workflow/compile (NL → Nodes)   │
│    /users/{uid}/workflows   │      │  • /api/learning/generate (Cards/Quiz)  │
│    /users/{uid}/auditLogs   │      └────────────────────┬────────────────────┘
└─────────────────────────────┘                           │ Server-Only SDK
                                                          ▼
                                     ┌─────────────────────────────────────────┐
                                     │         Google Gemini API (@google/genai)│
                                     │  • gemini-4-hydrogen (Core, Agents,     │
                                     │    Vision, Grounded Search, Planning)   │
                                     │  • gemini-3.1-flash-lite (Emotion/Safe) │
                                     │  • gemini-3.8-flash-tts (Maternal Voice)│
                                     │  • gemini-3.5-transcribe (Speech Input) │
                                     └─────────────────────────────────────────┘
```

### Data Model & State

All user-owned records live under `/users/{userId}` in Firestore (validated by `firebase-blueprint.json` and hardened `firestore.rules`) and mirror cleanly into React state stores:

- **Maternal Profile & Settings**: Companion name, preferred nickname, maternal style (7 presets + custom), primary language, Telugu-English mix level (0–100), affection intensity, strictness level, humor level, voice profile (6 profiles), speaking speed, active companion mode (8 modes), active visual theme (5 themes), morning/bedtime times, quiet hours, reminder frequency, emotional memory permission toggle, and explicit `topicsToAvoid` list.
- **Conversations & Messages**: Conversation metadata (title, mode, pinned, archived, temporary/private flag, project link) + message stream (role, text, optional image attachment preview, detected emotional signal with uncertainty label, tool/agent execution trace, web grounding citations, and voice playback state).
- **MEMORA Memories & Knowledge Graph**: Memory records (title, summary, raw content, memory type such as Episodic/Semantic/Emotional/Preference/Project, source type like Note/Screenshot/Receipt/Link/Conversation, extracted tags, deadlines, importance score, and explicit user-editable relationship edges forming the interactive Knowledge Graph).
- **Daily Care & Emotional Journal**: Configurable check-in schedules (hydration, meals, rest, study, bedtime, exam encouragement), user-logged completion ticks (never assumed without explicit user input), proactive care suggestions (approve/snooze/dismiss), and reflective Emotional Journal entries tagged with tentative mood cues.
- **Agents, Workflows, Tasks & Learning**: Custom Agent definitions (role, instructions, model, tools, risk budget), persisted Agent Run traces (step-by-step status, approval prompt state, token/cost estimates), visual Automation Workflows (trigger, condition, AI reasoning, approval, and action nodes + run audit history), Kanban Tasks & Focus Pomodoro sessions, and Study Decks (flashcards, quizzes, mastery progress).

### Interactive Component & State Mapping

- **Companion Mode & Theme Switching**: Clicking any of the 8 Companion Modes updates `activeMode` (persisted via debounced Firestore update), immediately re-tunes the `MaternalPersonalityEngine` system prompt, adjusts the breathing orb color/tempo, and adapts proactive check-in cadence. Switching among the 5 themes updates `document.documentElement.dataset.theme` and `.dark` class synchronously.
- **Chat, Emotion & Safety Pipeline**: Sending a message (1) validates against `UserBoundaryManager` & `topicsToAvoid`, (2) calls `/api/emotion/analyze` to infer tentative emotional signals + recommended tone/speed adjustments, (3) retrieves top matching MEMORA emotional/semantic memories, (4) streams the tailored maternal or professional response via SSE from `/api/chat/stream`, (5) runs `EmotionalSafetyValidator` checks, and (6) optionally auto-speaks via `/api/voice/tts` or extracts new consented memories.
- **Voice Sanctuary & Interruptible Speech**: Pressing the mic starts Web Speech recognition (or MediaRecorder + `/api/voice/transcribe`), transitions the Orb to `Listening` with live microphone waveform bars, submits on pause/stop, streams response audio from Gemini TTS (`audio/wav`), and immediately halts playback if the user taps interrupt or starts speaking again.
- **Multi-Agent Execution & Approval Gates**: Launching a multi-agent task or workflow calls `/api/agents/run` to decompose goals and assign specialized agents; any Medium/High-risk action pauses in `Awaiting Approval` state with an explicit action preview and Approve/Reject buttons, while **Emergency Stop** immediately aborts in-flight `AbortController` requests and marks pending jobs canceled.
- **MEMORA Capture & Interactive Graph**: Uploading a screenshot/document calls `/api/vision/analyze` to extract OCR text, summary, tags, and deadlines, lets the user review & save to Firestore, and immediately renders the new node and edges in the zoomable/pannable 2D Knowledge Graph canvas.

### Key Sequences & Integrations

- **Firebase Provisioning & Rules Pipeline**: Immediately upon plan approval, trigger the Firebase setup UI, verify ToS acceptance, provision Firestore & Google Auth, generate `firebase-blueprint.json`, write and ESLint-verify `firestore.rules` against the Eight Pillars, and deploy rules via RPC.
- **Server-Side Express + Vite Integration**: Run `tsx server.ts` on port `3000`, mounting Express `/api/*` JSON/SSE routes ahead of Vite dev middleware (and serving built `dist/` static assets in production with `"start": "node server.ts"`).
- **Audio & Grounding**: Dedicated `v1beta` `ttsAi` client for Gemini 3.8 TTS vocal styles; `googleSearch` tool binding on Research Mode to surface real verified `groundingChunks` source links directly beneath research findings.

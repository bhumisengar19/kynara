# Kynara.ai — Feature-Wise Gap Analysis (Updated After Phase 1 Implementation)

> **Status Legend:** `Already implemented` | `Partially implemented` | `Not implemented` | `Needs verification`

---

## 1. Core Platform & Authentication

| Feature | Status | Evidence in Codebase | Notes / Gaps |
| --- | --- | --- | --- |
| User registration & login | Already implemented | `authController.js` (`register`, `login`), `User.js`, `Login.jsx` | Uses `bcryptjs` (`genSalt(10)` + `hash`) and JWT (`7d` expiry). Sensitive `req.body` logging removed. |
| Strong password enforcement | Already implemented | `authController.js` (`validateStrongPassword`), `User.js` (`minlength: 8`), `Login.jsx` (`passwordChecks`) | Enforced on register & password reset (8+ chars, upper, lower, digit, special char). |
| Password reset flow | Partially implemented | `authController.js` (`forgotPassword`, `resetPassword`), `Login.jsx` | `resetUrl` gated behind `NODE_ENV !== "production"`; no SMTP/email service wired; no `/reset-password/:resetToken` route in `App.jsx`. |
| Role-based access control (RBAC) | Already implemented | `User.js` (`role: ['learner', 'admin']`), `authMiddleware.js` (`authorizeRole`) | Applied on `POST /api/learner/knowledge/reindex` (verified `403` for learners). |
| Profile update & avatar upload | Already implemented | `authRoutes.js`, `authController.js` (`updateProfile`), `UserProfile.jsx` | Stores avatar in `backend/uploads/` served via `/uploads`. |

---

## 2. Chat, RAG & Citation Visibility

| Feature | Status | Evidence in Codebase | Notes / Gaps |
| --- | --- | --- | --- |
| Multi-turn chat & thread management | Already implemented | `chatController.js`, `Chat.js`, `ChatPage.jsx` | Scoped by `user: req.user._id`. Auto-generates thread title on first user message. |
| Document attachment parsing | Already implemented | `uploadController.js`, `fileExtractor.js` | Supports `.pdf`, `.docx`, `.csv`, `.txt`/`.js`/`.json`. |
| RAG knowledge base, chunking & vector search | Already implemented | `data/knowledgeBase.js`, `KnowledgeChunk.js`, `services/ragService.js` | 11 docs → 25 chunks (`420/80`), `gemini-embedding-001`, cosine similarity (`minScore: 0.65`). |
| Chat RAG citation visibility & fallback | Already implemented | `Chat.js`, `chatController.js`, `ChatPage.jsx` | Persists `citations` & `ragFallback` on messages; renders source pills or fallback badge beneath assistant replies. |
| Dedicated external vector DB / HNSW index | Not implemented | — | Currently linear scan in Node.js over MongoDB docs; sufficient up to ~10k chunks. |

---

## 3. AI Agents, Personalization & Speech

| Feature | Status | Evidence in Codebase | Notes / Gaps |
| --- | --- | --- | --- |
| Gemini function calling & bounded agent | Already implemented | `agentTools.js`, `agentService.js` | 5 validated, user-scoped tools (`MAX_TOOL_STEPS = 4`), `100%` tool-calling success in eval. |
| Server-side learner profile & adaptive quizzes | Already implemented | `LearnerProfile.js`, `learnerService.js`, `learnerController.js`, `LearningHubPage.jsx` | Tracks XP, streak, daily goal, `weakTopics`, `recentMistakes`, `processedEventIds` idempotency. |
| Unified `EnglishPracticePage` ↔ Backend sync | Already implemented | `frontend/src/pages/EnglishPracticePage.jsx` | Hydrates from `GET /api/learner/profile` on mount and syncs XP, streaks, and mistakes via `POST /api/learner/practice-event`. |
| Browser Speech-to-Text & Text-to-Speech | Partially implemented | `ChatPage.jsx`, `EnglishPracticePage.jsx` | Uses browser Web Speech API; no server-side Whisper/TTS fallback. |

---

## 4. Evaluation, Security & Operations

| Feature | Status | Evidence in Codebase | Notes / Gaps |
| --- | --- | --- | --- |
| Expanded evaluation dataset | Already implemented | `backend/src/data/evalDataset.js` | 10 cases (`eval-01`..`eval-10`) across beginner/intermediate/advanced, tool-calling, traps, injection. |
| Semantic rubric + keyword evaluation | Already implemented | `backend/src/services/evalService.js` (`gradeWithRubric`), `EvaluationRun.js`, `LearningHubPage.jsx` | Grades correctness, relevance, faithfulness, and grounding (1–5) alongside keyword checks & latency. |
| Rate limiting | Already implemented | `rateLimiter.js`, `authRoutes.js`, `chatRoutes.js`, `learnerRoutes.js`, `evalRoutes.js`, `uploadRoutes.js` | `authLimiter` (25/15m), `limiter` (100/15m), `evalLimiter` (5/15m), `uploadLimiter` (30/15m). |
| Prompt-injection & privacy controls | Already implemented | `utils/security.js`, `learnerController.js` (`exportLearnerData`, `clearLearnerHistory`) | Sanitization, `<untrusted_*>` isolation, PII exclusion, export & delete history. |
| Automated unit/integration test suite (Vitest/Jest) & Docker/CI | Not implemented | — | `verifyAndEval.js` runs CLI E2E checks; formal CI test suite & Dockerfile pending for next milestone. |

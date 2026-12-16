# Kynara.ai — Feature-Wise Gap Analysis

> **Audit Scope:** Inspected `QuickGPT/backend/src/**`, `QuickGPT/frontend/src/**`, `QuickGPT/backend/scripts/verifyAndEval.js`, and `QuickGPT/backend/package.json` / `QuickGPT/frontend/package.json` without modifying source code, installing packages, or altering the database.
>
> **Status Legend:** `Already implemented` | `Partially implemented` | `Not implemented` | `Needs verification`

---

## 1. Core Platform & Authentication

| Feature | Status | Evidence in Codebase | Notes / Gaps |
| --- | --- | --- | --- |
| User registration & login | Already implemented | `authController.js` (`register`, `login`), `User.js`, `Login.jsx` | Uses `bcryptjs` (`genSalt(10)` + `hash`) and JWT (`7d` expiry). |
| Strong password enforcement | Already implemented | `authController.js` (`validateStrongPassword`), `User.js` (`minlength: 8`), `Login.jsx` (`passwordChecks`) | Enforced on register & password reset (8+ chars, upper, lower, digit, special char). |
| Password reset flow | Partially implemented | `authController.js` (`forgotPassword`, `resetPassword`), `Login.jsx` | Returns `resetUrl` in HTTP JSON response for dev convenience; no SMTP/email service wired; no dedicated `/reset-password/:resetToken` route in `App.jsx`. |
| Role-based access control (RBAC) | Already implemented | `User.js` (`role: ['learner', 'admin']`), `authMiddleware.js` (`authorizeRole`) | Applied on `POST /api/learner/knowledge/reindex`; default role is `learner`. |
| Profile update & avatar upload | Already implemented | `authRoutes.js` (`multer` 5MB jpeg/jpg/png), `authController.js` (`updateProfile`), `UserProfile.jsx` | Stores avatar in `backend/uploads/` served via `/uploads`. |

---

## 2. Chat, File Ingestion & Gemini Integration

| Feature | Status | Evidence in Codebase | Notes / Gaps |
| --- | --- | --- | --- |
| Multi-turn chat & thread management | Already implemented | `chatController.js` (`createNewChat`, `sendMessage`, `getChatHistory`, `archiveChat`, `renameChat`, `deleteChat`), `Chat.js` | Scoped by `user: req.user._id`. Auto-generates thread title on first user message. |
| Gemini text generation & retries | Already implemented | `utils/gemini.js` (`generateGeminiResponse`, `fetchWithRetry`) | Uses `gemini-2.5-flash` with exponential backoff on `429` / `5xx`. |
| Document attachment parsing | Already implemented | `uploadController.js`, `fileExtractor.js` (`extractTextFromFile`) | Supports `.pdf` (`pdf-parse`), `.docx` (`mammoth`), `.csv` (`csv-parser`, 10k char cap), `.txt`/`.js`/`.json`. |
| Cloud file storage (ImageKit) | Needs verification | `uploadController.js` | Falls back to local `uploads/` when `IMAGEKIT_PUBLIC_KEY === "dummy"` (current `.env` state). |
| Date/time awareness in chat | Already implemented | `utils/prompts.js` (`MEMORY_CHAT`), `services/agentService.js` | Injects server local date/time/timezone into system context. |

---

## 3. RAG & Vector Search

| Feature | Status | Evidence in Codebase | Notes / Gaps |
| --- | --- | --- | --- |
| Educational knowledge base | Already implemented | `backend/src/data/knowledgeBase.js` (`KNOWLEDGE_BASE_DOCS`) | 11 curated grammar, vocabulary, business English, and fluency docs with citations. |
| Sentence-aware overlapping chunker | Already implemented | `services/ragService.js` (`chunkText`) | `chunkSize: 420`, `overlap: 80`, SHA-256 content hash deduplication. |
| Embedding generation | Already implemented | `utils/gemini.js` (`generateEmbedding`) | Uses `gemini-embedding-001` via Gemini REST API. |
| Vector storage & similarity search | Already implemented | `models/KnowledgeChunk.js`, `services/ragService.js` (`retrieveRelevantChunks`, `cosineSimilarity`) | Stored in MongoDB (`25` chunks indexed); in-process cosine similarity + lexical boost (`minScore: 0.65`). |
| Source citations & low-confidence fallback | Already implemented | `services/ragService.js` (`formatCitations`), `services/agentService.js` | Returns `citations` array; triggers `usedFallback: true` when no chunk meets `0.65`. |
| Dedicated external vector DB / HNSW index | Not implemented | — | Currently linear scan in Node.js over MongoDB docs; sufficient up to ~5k–10k chunks, needs Atlas Vector Search / Qdrant at larger scale. |
| Cross-encoder / LLM reranking | Not implemented | — | Uses cosine similarity + lightweight keyword hit boost (`<= 0.05`). |

---

## 4. AI Agents & Function Calling

| Feature | Status | Evidence in Codebase | Notes / Gaps |
| --- | --- | --- | --- |
| Gemini function declarations & dispatcher | Already implemented | `services/agentTools.js` (`AGENT_FUNCTION_DECLARATIONS`, `executeAgentTool`) | 5 whitelisted tools: `search_learning_materials`, `get_learner_profile`, `record_grammar_mistake`, `generate_practice_exercise`, `award_learning_xp`. |
| Multi-step agent orchestration loop | Already implemented | `services/agentService.js` (`runLearningAgent`) | Bounded `MAX_TOOL_STEPS = 4`, forces final text response on step limit. |
| Argument validation & DB separation | Already implemented | `services/agentTools.js` | Sanitizes inputs, clamps bounds, enforces `userId` scoping; model cannot run raw DB queries. |
| Duplicate XP / streak protection | Already implemented | `services/learnerService.js` (`awardXpForUser`) | Idempotency via `processedEventIds` array on `LearnerProfile`. |

---

## 5. Personalized & Adaptive Learning

| Feature | Status | Evidence in Codebase | Notes / Gaps |
| --- | --- | --- | --- |
| Server-side learner profile & analytics | Already implemented | `models/LearnerProfile.js`, `services/learnerService.js`, `learnerController.js` | Tracks XP, streak, daily goal, `weakTopics` map, `recentMistakes`, `sessions`, accuracy. |
| Adaptive difficulty & next-step recommendations | Already implemented | `services/learnerService.js` (`computeRecommendations`, `getAdaptiveQuizQuestions`) | Recommends weak topics and adjusts difficulty based on XP and repeated mistakes. |
| Learning Hub & Adaptive Quiz UI | Already implemented | `frontend/src/pages/LearningHubPage.jsx` (`/learning-hub`) | Displays stats, recommendations, interactive adaptive quiz, and evaluation dashboard. |
| Full migration of `EnglishPracticePage` off `localStorage` | Partially implemented | `frontend/src/pages/EnglishPracticePage.jsx` | `EnglishPracticePage` still reads/writes `kynara_coach_stats_v2` & `kynara_coach_pro_v1` in `localStorage` alongside `/api/chat`. Needs wiring to `/api/learner/practice-event` on every turn. |

---

## 6. Speech AI & Conversational Practice

| Feature | Status | Evidence in Codebase | Notes / Gaps |
| --- | --- | --- | --- |
| Browser Speech-to-Text (STT) | Partially implemented | `ChatPage.jsx` (`handleVoiceInput`), `EnglishPracticePage.jsx` (`startSpeechRecognition`) | Uses browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`); browser-dependent (Chrome/Edge), no Whisper/Cloud STT fallback. |
| Browser Text-to-Speech (TTS) | Partially implemented | `ChatPage.jsx`, `EnglishPracticePage.jsx` | Uses `window.speechSynthesis`; no server-side neural TTS fallback. |
| Automated STT/TTS reliability testing | Not implemented | — | Currently `Needs verification` in live browsers; not covered by automated evaluation script. |

---

## 7. AI Evaluation Framework

| Feature | Status | Evidence in Codebase | Notes / Gaps |
| --- | --- | --- | --- |
| Multi-level evaluation dataset | Already implemented | `backend/src/data/evalDataset.js` (`EVAL_DATASET`) | 8 cases: beginner/intermediate/advanced grammar, tool-calling, hallucination trap, prompt injection. |
| Baseline vs. RAG + Agent runner | Already implemented | `backend/src/services/evalService.js` (`runFullEvaluation`), `scripts/verifyAndEval.js` | Measures real accuracy, latency, retrieval score, citation rate, hallucination rate, tool-calling success, and request counts. |
| Evaluation persistence & dashboard | Already implemented | `models/EvaluationRun.js`, `routes/evalRoutes.js`, `LearningHubPage.jsx` | Stores runs in MongoDB and renders comparison table in UI. |
| LLM-as-a-judge / semantic rubric grading | Not implemented | — | Current evaluator uses deterministic keyword/refusal matching (`checkKeywords`, `checkHallucinated`), which caused false-negative on `eval-01`/`eval-07` phrasing variations. |

---

## 8. Responsible AI, Security & Operations

| Feature | Status | Evidence in Codebase | Notes / Gaps |
| --- | --- | --- | --- |
| Input sanitization & prompt-injection defense | Already implemented | `utils/security.js` (`sanitizeInput`, `detectPromptInjection`, `wrapUntrustedContent`) | Strips control chars, flags injection patterns, wraps untrusted text in `<untrusted_*>` tags. |
| Rate limiting | Partially implemented | `middleware/rateLimiter.js`, `chatRoutes.js`, `authRoutes.js`, `learnerRoutes.js` | Applied to `/api/chat`, `/api/auth/*`, `/api/learner/practice-event`; missing on `/api/eval/run` and `/api/upload`. |
| User data export & deletion controls | Already implemented | `learnerController.js` (`exportLearnerData`, `clearLearnerHistory`) | `GET /api/learner/export` and `DELETE /api/learner/history`. |
| Human review / escalation notice | Partially implemented | `utils/security.js` (`checkEscalationNeeded`) | Appends notice on self-harm/medical/legal triggers; no dedicated admin review queue or ticket persistence yet. |
| Production deployment config (Docker/CI/CD) | Not implemented | — | No `Dockerfile`, `docker-compose.yml`, or CI workflow in repository. |
| Automated unit/integration test suite (Jest/Vitest) | Not implemented | — | `verifyAndEval.js` exists as a CLI verification script, but no `npm test` suite. |

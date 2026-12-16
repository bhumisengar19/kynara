# Kynara.ai — AI Learning Platform Architecture & Documentation

## 1. System Overview

Kynara.ai is a full-stack AI-powered language learning platform built on **React 19 + Vite** (frontend), **Node.js + Express** (backend), **MongoDB + Mongoose** (persistence + vector store), and **Google Gemini** (`gemini-2.5-flash` for reasoning/function-calling and `gemini-embedding-001` for semantic embeddings).

### High-Level Architecture

- **Frontend (`QuickGPT/frontend/src/`)**:
  - `pages/ChatPage.jsx`: Conversational learning interface with RAG-grounded responses and automatic thread title generation.
  - `pages/EnglishPracticePage.jsx`: Voice-enabled English practice (Web Speech API `SpeechRecognition` & `speechSynthesis`, roleplay scenarios, gamification).
  - `pages/LearningHubPage.jsx`: Dedicated AI Learning & Evaluation Hub (`/learning-hub`) showing server-persisted XP, streaks, weak topics, personalized recommendations, adaptive quizzes, live baseline-vs-RAG evaluation dashboard, and user privacy controls (data export & history deletion).
  - `Login.jsx` & `context/AuthContext.jsx`: JWT authentication with strong-password enforcement.
- **Backend (`QuickGPT/backend/src/`)**:
  - `utils/gemini.js`: Unified Gemini client supporting standard generation, `generateGeminiWithTools` (function calling), and `generateEmbedding` with exponential-backoff retries and safety checks.
  - `services/ragService.js` + `data/knowledgeBase.js`: Sentence-aligned chunking, SHA-256 deduplication, embedding indexing, and cosine-similarity vector retrieval in MongoDB (`KnowledgeChunk`).
  - `services/agentService.js` + `services/agentTools.js`: Bounded multi-step Gemini Function Calling agent (`MAX_TOOL_STEPS = 4`) with validated, user-scoped tools.
  - `services/learnerService.js` + `controllers/learnerController.js`: Server-side learner profile (`LearnerProfile`), mistake tracking, adaptive difficulty adjustment, idempotent XP/streak awards, and privacy controls.
  - `services/evalService.js` + `data/evalDataset.js`: Automated live evaluation comparing Baseline Gemini against RAG + Agent Gemini.
  - `utils/security.js` + `middleware/`: Input sanitization, prompt-injection detection, untrusted-context isolation, escalation notices, rate limiting, and RBAC (`authorizeRole`).

---

## 2. RAG Pipeline & Vector Search

1. **Knowledge Base (`data/knowledgeBase.js`)**: 11 curated educational documents covering subject-verb agreement, tenses, articles, prepositions, conditionals, modals, passive voice, commonly confused vocabulary, business/interview English, and fluency/intonation—each with explicit source citations.
2. **Chunking (`chunkText` in `services/ragService.js`)**: Splits documents into sentence-aligned chunks (`chunkSize = 420` characters, `overlap = 80` characters) to preserve grammatical rules and examples intact.
3. **Embeddings & Vector Store (`models/KnowledgeChunk.js`)**: Each chunk is hashed (`SHA-256`) to skip unchanged chunks and embedded via `gemini-embedding-001`. Vectors are persisted in MongoDB.
4. **Retrieval & Grounding**: User queries are embedded (with a 10-minute in-memory TTL cache) and scored via cosine similarity + small lexical topic boost. Chunks below `minScore = 0.65` are filtered out. When no relevant chunks meet the threshold (`usedFallback: true`), the system instructs Gemini not to invent rules.

---

## 3. AI Agent Workflows & Gemini Function Calling

`services/agentService.js` orchestrates a bounded tool-calling loop (`MAX_TOOL_STEPS = 4`) using `AGENT_FUNCTION_DECLARATIONS`:

| Tool | Purpose | Safeguards |
| --- | --- | --- |
| `search_learning_materials` | Semantic RAG search over `KnowledgeChunk` | Query sanitized (`<= 400` chars), topic filter sanitized |
| `get_learner_profile` | Reads XP, streak, weak topics, recent mistakes | Scoped strictly to authenticated `req.user._id` |
| `record_grammar_mistake` | Logs mistake & updates `weakTopics` + adaptive difficulty | Validates required fields, sanitizes strings |
| `generate_practice_exercise` | Builds adaptive quiz targeting weak topics & difficulty | Count clamped (`1..5`) |
| `award_learning_xp` | Updates XP, streak, daily goal, level | Bounded (`5..50` XP) + `eventId` idempotency guard against duplicate XP/streaks |

AI reasoning is strictly separated from database mutations: the model can only invoke whitelisted function declarations, never raw database queries.

---

## 4. Responsible AI, Privacy, and Security

- **Authentication & RBAC**: JWT authentication (`protect`), `bcryptjs` password hashing, strong-password validation (8+ chars, upper, lower, digit, special char) on registration and password reset, and `authorizeRole` middleware (`learner`, `admin`).
- **Rate Limiting**: `authLimiter` (25 req / 15 min) on `/api/auth/*` and `limiter` (100 req / 15 min) on `/api/chat` and `/api/learner/practice-event`.
- **Prompt Injection & Untrusted Data**: `detectPromptInjection` flags override/exfiltration attempts; `wrapUntrustedContent` wraps history, retrieved chunks, and user messages in `<untrusted_*>` tags.
- **PII Minimization**: User email, DOB, and database IDs are never sent in Gemini prompts.
- **Escalation & Safety**: Handles Gemini `SAFETY` finish reasons and appends responsible-AI human-review notices (`checkEscalationNeeded`) on sensitive topics.
- **User Data Controls**: `GET /api/learner/export` (JSON export) and `DELETE /api/learner/history` (clears learner profile and chat threads).

---

## 5. Evaluation Methodology & Live Results

Evaluation is executed live via `POST /api/eval/run` or `node QuickGPT/backend/scripts/verifyAndEval.js` against `EVAL_DATASET` (8 cases across beginner, intermediate, advanced, personalization tool-calling, hallucination traps, and prompt-injection tests).

**Measured Live Run Results (`QuickGPT/backend/scripts/verifyAndEval.js`):**
- **Knowledge Base Indexed:** 11 documents → 25 chunks in MongoDB
- **Total Evaluation Cases:** 8 (`16 / 16` requests succeeded, `0` failed)
- **Accuracy:** Baseline `50%` → **RAG + Agent `75%`**
- **Average Latency:** Baseline `1426 ms` → RAG + Agent `2888 ms`
- **Average Retrieval Similarity Score:** `0.766` (out-of-scope queries scored `< 0.65` and triggered `usedFallback: true`)
- **Citation Rate (on knowledge cases):** `100%`
- **Tool-Calling Success Rate:** `100%` (`2 / 2` tool calls succeeded on `eval-06`)
- **Hallucination Rate:** `0%` (Baseline) / `0%` (RAG + Agent)

---

## 6. Setup & Running Locally

1. **Prerequisites:** Node.js 18+, local MongoDB running on `127.0.0.1:27017` (or a valid `MONGO_URI`), and a `GEMINI_API_KEY` in `QuickGPT/backend/.env`.
2. **Backend:**
   ```bash
   cd QuickGPT/backend
   npm install
   npm run dev
   ```
   Runs on `http://localhost:5005`.
3. **Frontend:**
   ```bash
   cd QuickGPT/frontend
   npm install
   npm run dev
   ```
   Runs on `http://localhost:5173`.
4. **Run Live Verification & Evaluation:**
   ```bash
   node QuickGPT/backend/scripts/verifyAndEval.js
   ```

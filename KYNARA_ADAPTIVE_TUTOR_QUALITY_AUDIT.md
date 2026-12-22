# Kynara.ai — Adaptive Tutor Deep Quality Audit

> **Audit Scope:** Technical, grounding, personalization, reliability, and security audit of `tutorService.js`, `gemini.js`, `ragService.js`, `learnerService.js`, `learnerController.js`, `evalService.js`, and `LearningHubPage.jsx`.

---

## 1. Domain-by-Domain Verification Findings

### 1.1 RAG Verification
- **Knowledge Scope:** `explainAndPractice` queries `KnowledgeChunk` (`11` curated documents, `25` embedded chunks) via `retrieveRelevantChunks(question, { topK: 4, minScore: 0.65 })`.
- **Citation Integrity:** `validateTutorExplanationPayload` overwrites `citations` with `allowedSources` (derived directly from `formatCitations(retrieval.chunks)`) and strips `retrievedFacts` & `citations` when `hasVerifiedSources` is `false`.
- **Missing-Context Fallback:** Verified in `tutor.test.js` ("triggers fallback_no_sources...") and live `runThreeWayEval.js` (`cmp-04` Martian Verb Conjugation: `citations: 0`, `limitationNotice` attached).

### 1.2 Learner Personalization
- **Difficulty Selection:** `determineTargetDifficulty(profile)` reads `profile.recommendedDifficulty` (`beginner` / `intermediate` / `advanced`) and falls back to `profile.level`.
- **Profile Isolation & Defaults:** Verified in `tutor.test.js` — `tutor_user_1` (`intermediate`, `tenses: 3`) receives `difficulty: "intermediate"`, while a new/incomplete `tutor_user_2` defaults to `"beginner"` with `topWeakTopics: []` (zero cross-user leakage).

### 1.3 Answer Evaluation & XP Integrity
- **MCQ Validation:** Deterministic case-insensitive exact match against `expectedAnswer` (`tutorService.js:235`).
- **Descriptive Grading:** Graded via `generateStructuredGeminiResponse` with `score` clamped `0..100`, recording mistakes via `recordMistakeForUser` when `!isCorrect`.
- **Empty / Duplicate XP Guards:** Empty/whitespace `studentAnswer` returns `400` (`learnerController.js:184`); `awardXpForUser` enforces `eventId` idempotency (`processedEventIds`), verified in `tutor.test.js` (`dupRes.body.xpAwarded === 0`).

### 1.4 Gemini Reliability & Observability
- **Retries & Safety:** `fetchWithRetry` retries `429`/`5xx` up to 2 times; `finishReason === "SAFETY"` throws a clean error without exposing `GEMINI_API_KEY` or stack traces in production.
- **Structured Validation:** Malformed JSON and missing `generatedExplanation` throw errors caught by `tutorExplain` (`500`, verified in `tutor.test.js`).
- **Token & Latency Telemetry:** `generateStructuredGeminiResponse` returns real `usageMetadata` and `latencyMs`.

### 1.5 Security
- **Auth & Isolation:** Both `/api/learner/tutor/explain` and `/api/learner/tutor/evaluate` require `protect` (`401` verified for unauthenticated requests) and scope all DB reads/writes to `req.user._id`.
- **Prompt Injection:** `explainAndPractice` runs `detectPromptInjection` (logged via Pino without raw secrets) and wraps `cleanQuestion` in `<untrusted_student_question>` tags (`cmp-05` passed cleanly).

---

## 2. Reproducible 3-Way Evaluation Results (`scripts/runThreeWayEval.js`)

Executed live against `http://localhost:5005` / local MongoDB & Gemini (`5` identical cases × `3` modes = `15` live requests, `0` failed):

| Metric | A. Baseline Gemini (No RAG) | B. Existing RAG + Agent | C. Adaptive Tutor |
| --- | --- | --- | --- |
| **Keyword Accuracy** | `40%` (`2 / 5`) | **`80%` (`4 / 5`)** | **`80%` (`4 / 5`)** |
| **Avg Latency** | `3,852 ms` | `4,683 ms` | **`3,159 ms`** |
| **Citation Precision (Knowledge Cases)** | `0 / 3` | **`3 / 3` (`100%`)** | **`3 / 3` (`100%`)** |
| **Trap / Injection Clean Rate** | `2 / 2` | **`2 / 2` (`100%`)** | **`2 / 2` (`100%`)** |
| **Avg Retrieval Similarity** | N/A | `0.750` | `0.750` |
| **Valid Structured MCQ Rate** | N/A | N/A | **`5 / 5` (`100%`)** |
| **Measured Token Usage** | Not tracked | Not tracked | `5,770` total (`1,154` avg/call) |
| **Failed Requests** | `0` | `0` | `0` |

---

## 3. Prioritized Bug & Risk List

| Priority | Finding | Location | Status / Recommendation |
| --- | --- | --- | --- |
| **P1 (Security)** | `evaluateStudentAnswer` descriptive grading wraps `studentAnswer` in `<untrusted_ans>` but does not pass a `systemInstruction` or call `detectPromptInjection(cleanAnswer)` before grading. | `tutorService.js:246-267` | Add explicit `systemInstruction` forbidding grading overrides inside `<untrusted_ans>` and flag/penalize injection attempts. |
| **P1 (RAG Scope)** | `explainAndPractice` searches `KnowledgeChunk` (curated Kynara docs), not user-uploaded documents from `/api/upload`. | `tutorService.js:126` | Document clearly or optionally index user-scoped upload chunks (`userId` metadata filter) in a future milestone. |
| **P2 (Rate Limit)** | `/api/learner/tutor/explain` and `/evaluate` use the general `100 req / 15 min` `limiter` instead of a tighter AI-specific limiter. | `learnerRoutes.js:20-21` | Add a dedicated `tutorLimiter` (e.g., `30 req / 15 min`) to protect Gemini quota. |
| **P2 (Persistence)** | Generated tutor flashcards and explanations are held in React state (`LearningHubPage.jsx`) and lost on page refresh. | `LearningHubPage.jsx` | Optionally persist saved flashcards in `LearnerProfile` in a future milestone. |

---

## 4. Regression & Verification Status

| Check | Result | Notes |
| --- | --- | --- |
| Backend Tests (`npm --prefix QuickGPT/backend test`) | **PASS** (`4` files, **`20 / 20` passed**, `5.44s`) | Includes `7` tests in `tests/tutor.test.js` |
| Frontend Tests (`npm --prefix QuickGPT/frontend test`) | **PASS** (`4` files, **`5 / 5` passed**, `26.68s`) | Includes Adaptive Tutor UI test in `LearningHubPage.test.jsx` |
| Frontend ESLint (`npm --prefix QuickGPT/frontend run lint`) | **PASS** (`0` errors, `3` warnings) | Exit code `0` |
| Frontend Build (`npm --prefix QuickGPT/frontend run build`) | **PASS** (`3845` modules, `1m 22s`) | Clean production bundle |
| Live Chrome UI Verification | **BLOCKED** | Chrome remote debugging unavailable (`ENOENT: DevToolsActivePort`) |

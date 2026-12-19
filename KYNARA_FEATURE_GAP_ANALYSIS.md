# Kynara.ai — Feature-Wise Gap Analysis (Milestone 2 Update)

> **Legend:** `Implemented & Tested` | `Implemented (Needs Live/Browser Verification)` | `Partially Implemented` | `Not Implemented`

| Feature | Status | Evidence | Notes |
| --- | --- | --- | --- |
| User registration, login, `bcryptjs` & JWT | Implemented & Tested | `authController.js`, `User.js`, `tests/auth.security.test.js` | Verified strong password rules, duplicate email rejection, JWT verification. |
| Complete password reset + Nodemailer + UI | Implemented & Tested | `authController.js`, `emailService.js`, `ResetPasswordPage.jsx`, `LoginAndReset.test.jsx` | Hashed tokens, 15m expiry, single-use invalidation, no enumeration, SMTP support. |
| RBAC (`learner` / `admin`) & rate limiting | Implemented & Tested | `authMiddleware.js`, `rateLimiter.js`, `tests/auth.security.test.js` | Applied on `/api/auth/*`, `/api/chat`, `/api/learner/practice-event`, `/api/eval/run`, `/api/upload`. |
| Pino structured logging & error middleware | Implemented & Tested | `utils/logger.js`, `middleware/errorMiddleware.js`, `app.js` | Redacts passwords/tokens/keys, adds `X-Request-Id`, hides stack traces in prod. |
| RAG pipeline, chunking, embeddings & fallback | Implemented & Tested | `ragService.js`, `knowledgeBase.js`, `tests/rag.test.js` | Tested with mocked embeddings and verified live (`25` chunks, `0.766` avg sim). |
| Chat citations & fallback UI | Implemented & Tested | `Chat.js`, `chatController.js`, `ChatPage.jsx`, `ChatPage.test.jsx` | Persisted on messages and rendered as source pills or fallback badge. |
| Gemini function-calling agent & tools | Implemented & Tested | `agentService.js`, `agentTools.js`, `tests/agent.learner.chat.test.js` | Tested argument validation, `MAX_TOOL_STEPS = 4`, user isolation, error handling. |
| Unified LearnerProfile & Adaptive Quiz | Implemented & Tested | `learnerService.js`, `LearningHubPage.jsx`, `EnglishPracticePage.jsx`, `LearningHubPage.test.jsx`, `EnglishPracticeStats.test.jsx` | Synced via `/api/learner/profile` and idempotent `/api/learner/practice-event`. |
| Evaluation framework (keyword + rubric) | Implemented (Needs Live/Browser Verification) | `evalService.js`, `evalDataset.js`, `verifyAndEval.js` | Live 10-case run passed (`80% -> 90%` keyword, `4.9 -> 5.0` rubric). |
| Dockerization (`Dockerfile`, `docker-compose.yml`) | Implemented (Needs Live/Browser Verification) | `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml` | `docker compose config --quiet` passed; runtime container test depends on Docker Desktop daemon. |
| CI/CD GitHub Actions | Implemented (Needs Live/Browser Verification) | `.github/workflows/ci.yml` | Runs backend tests, frontend tests, lint, and Vite build on push/PR. |
| Web Speech STT/TTS | Partially Implemented | `ChatPage.jsx`, `EnglishPracticePage.jsx` | Browser-dependent Web Speech API; no Whisper/Cloud TTS fallback. |
| Pre-existing ESLint cleanup in legacy 3D files | Not Implemented | `Background3D.jsx`, `AvatarPanel.jsx`, `ProjectsPage.jsx` | 90+ pre-existing lint errors in legacy components (`continue-on-error: true` in CI). |

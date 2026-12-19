# Kynara.ai — Milestone 2 Engineering Report

## 1. Summary of Changes
Upgraded Kynara.ai for production readiness and automated testability while preserving all existing AI, RAG, agent, personalization, and UI features:
- Added offline-capable Vitest automated test suites for both backend (`13` tests) and frontend (`5` tests).
- Completed the end-to-end password reset workflow (Nodemailer SMTP service, anti-enumeration `forgotPassword`, token invalidation, `/reset-password/:resetToken` UI).
- Added Pino structured JSON logging with secret redaction, `X-Request-Id` correlation, centralized Express error handling, and `/health`.
- Added Dockerfiles, `.dockerignore`, `nginx.conf`, and `docker-compose.yml` for MongoDB + backend + frontend.
- Added GitHub Actions CI workflow (`.github/workflows/ci.yml`).

## 2. Architecture Changes
- Added `utils/logger.js` and `middleware/errorMiddleware.js` (`requestIdMiddleware`, `requestLoggerMiddleware`, `errorHandler`) to `app.js`.
- Added `GET /health` returning service status, uptime, and MongoDB connection state.
- Added `utils/emailService.js` for SMTP password-reset delivery.
- Added `FRONTEND_URL` CORS support in `app.js` and `VITE_API_URL` support in `axios.js` / `Login.jsx`.
- Added unauthenticated route `/reset-password/:resetToken` in `App.jsx`.

## 3. Files Created and Modified
**Created:**
- Backend: `utils/logger.js`, `middleware/errorMiddleware.js`, `utils/emailService.js`, `.env.example`, `vitest.config.js`, `tests/auth.security.test.js`, `tests/rag.test.js`, `tests/agent.learner.chat.test.js`, `Dockerfile`, `.dockerignore`
- Frontend: `pages/ResetPasswordPage.jsx`, `.env.example`, `src/__tests__/setup.js`, `src/__tests__/LoginAndReset.test.jsx`, `src/__tests__/ChatPage.test.jsx`, `src/__tests__/LearningHubPage.test.jsx`, `src/__tests__/EnglishPracticeStats.test.jsx`, `Dockerfile`, `nginx.conf`, `.dockerignore`
- Root (`QuickGPT/`): `docker-compose.yml`, `.github/workflows/ci.yml`, `KYNARA_MILESTONE_2_REPORT.md`

**Modified:**
- `backend/package.json`, `backend/src/app.js`, `backend/src/controllers/authController.js`, `backend/src/utils/gemini.js`, `backend/src/services/ragService.js`, `backend/src/services/agentService.js`
- `frontend/package.json`, `frontend/vite.config.js`, `frontend/src/App.jsx`, `frontend/src/api/axios.js`, `frontend/src/Login.jsx`, `frontend/src/pages/LearningHubPage.jsx`
- `README.md`, `KYNARA_FEATURE_GAP_ANALYSIS.md`

## 4. New Dependencies
- **Backend prod:** `nodemailer`, `pino`
- **Backend dev:** `vitest`, `supertest`
- **Frontend dev:** `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`

## 5. New Environment Variables
- Backend: `NODE_ENV`, `FRONTEND_URL`, `LOG_LEVEL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (documented in `backend/.env.example`)
- Frontend: `VITE_API_URL` (documented in `frontend/.env.example`)

## 6. API Changes
- `GET /health`: Added health endpoint returning `{ status: "ok", uptimeSeconds, dbState }`.
- `POST /api/auth/forgotpassword`: Now returns consistent `200` regardless of whether email exists (prevents enumeration), uses 32-byte crypto token (`15m` expiry), sends email via Nodemailer, and omits `resetUrl` in `production`/`test`.
- `PUT /api/auth/resetpassword/:resetToken`: Validates token, enforces strong password, hashes via `User` pre-save hook, and invalidates token after single use.

## 7. Database Changes
- No schema changes were required. Existing `User.resetPasswordToken` (SHA-256 hash) and `User.resetPasswordExpire` fields are used.

## 8. Automated Testing Strategy
- Backend uses Vitest + Supertest with mocked Mongoose models, mocked `emailService`, and mocked `gemini.js` so tests run deterministically offline without touching MongoDB or Gemini quota.
- Frontend uses Vitest + React Testing Library + `jsdom` with mocked `axios` and Three.js `Canvas` components.

## 9. Actual Test Results
- **Backend (`npm --prefix QuickGPT/backend test`):** `3` test files passed, **`13 / 13` tests passed** (`3.05s`).
- **Frontend (`npm --prefix QuickGPT/frontend test`):** `4` test files passed, **`5 / 5` tests passed** (`6.24s`).
- **Frontend Build (`npm --prefix QuickGPT/frontend run build`):** Succeeded (`3848` modules transformed, `17.33s`).
- **Backend Health (`GET http://localhost:5005/health`):** `200 OK` (`{ status: 'ok', uptimeSeconds: 241, dbState: 'connected' }`).

## 10. Docker Verification
- `docker compose -f QuickGPT/docker-compose.yml config --quiet` exited with code `0` (valid syntax).
- Live container startup (`docker compose up`) was not executed because Docker Desktop daemon is not currently running on the host (`//./pipe/dockerDesktopLinuxEngine` not found).

## 11. CI/CD Verification
- Created `.github/workflows/ci.yml` for GitHub Actions (`backend-test` and `frontend-test-and-build`). Lint step uses `continue-on-error: true` due to 90+ pre-existing lint errors in legacy 3D/page files.

## 12. Security Improvements
- Eliminated account enumeration in `forgotPassword`, upgraded reset token to 32 random bytes (SHA-256 stored), enforced single-use invalidation, added Pino redaction for passwords/tokens/API keys, and hid stack traces in production error responses.

## 13. Known Limitations & Remaining Work
- `npm --prefix QuickGPT/frontend run lint` reports pre-existing errors in legacy files (`Background3D.jsx`, `AvatarPanel.jsx`, `ProjectsPage.jsx`, `EnglishPracticePage.jsx`, `ChatPage.jsx`).
- Docker containers need to be started locally with Docker Desktop running (`docker compose up --build -d`).
- Web Speech API STT/TTS remains browser-dependent.

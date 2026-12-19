# Kynara.ai

Kynara.ai is a full-stack AI-powered language learning platform built with **React 19 + Vite**, **Node.js + Express**, **MongoDB + Mongoose**, and **Google Gemini** (`gemini-2.5-flash` + `gemini-embedding-001`).

## Architecture & Main Features

- **RAG & Vector Search (`backend/src/services/ragService.js`)**: Sentence-aligned chunking (`420` chars, `80` overlap), SHA-256 deduplication, `gemini-embedding-001` embeddings stored in MongoDB (`KnowledgeChunk`), cosine similarity retrieval (`minScore: 0.65`), source citations, and low-confidence fallback.
- **Gemini Function Calling Agent (`backend/src/services/agentService.js`, `agentTools.js`)**: Bounded multi-step tool loop (`MAX_TOOL_STEPS = 4`) with validated, user-scoped tools (`search_learning_materials`, `get_learner_profile`, `record_grammar_mistake`, `generate_practice_exercise`, `award_learning_xp`).
- **Personalized Learning (`backend/src/services/learnerService.js`, `frontend/src/pages/LearningHubPage.jsx`, `EnglishPracticePage.jsx`)**: Tracks XP, streaks, daily goals, weak topics, repeated mistakes, adaptive difficulty, and adaptive quizzes with `eventId` idempotency.
- **Speech & Conversational Practice (`ChatPage.jsx`, `EnglishPracticePage.jsx`)**: Web Speech STT/TTS, roleplay scenarios, 3D avatar, and persisted RAG citation pills.
- **Security & Observability (`utils/security.js`, `utils/logger.js`, `middleware/errorMiddleware.js`, `utils/emailService.js`)**: `bcryptjs` + JWT, strong-password validation, RBAC (`authorizeRole`), rate limiting, prompt-injection detection, Pino structured JSON logging with redaction + `X-Request-Id`, centralized error handling, and Nodemailer password reset.
- **AI Evaluation (`evalService.js`, `evalDataset.js`)**: Live Baseline vs. RAG + Agent comparison with keyword accuracy, 1–5 semantic rubric grading, latency, citation rate, and tool-calling success rate.

## Local Setup

1. **Environment variables:**
   - Copy `QuickGPT/backend/.env.example` to `QuickGPT/backend/.env` and fill in `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `FRONTEND_URL`, and optional `SMTP_*` settings.
   - Copy `QuickGPT/frontend/.env.example` to `QuickGPT/frontend/.env`.
2. **Backend:**
   ```bash
   cd QuickGPT/backend
   npm install
   npm run dev
   ```
   Runs on `http://localhost:5005` (health check: `GET /health`).
3. **Frontend:**
   ```bash
   cd QuickGPT/frontend
   npm install
   npm run dev
   ```
   Runs on `http://localhost:5173`.

## Automated Testing

All automated unit and integration tests mock Gemini APIs and database models so they run offline and without API keys:

```bash
# Backend tests (Vitest + Supertest)
cd QuickGPT/backend && npm test

# Frontend tests (Vitest + React Testing Library)
cd QuickGPT/frontend && npm test
```

## Dockerization

```bash
cd QuickGPT
docker compose up --build -d   # Start MongoDB, backend (5005), and frontend (5173)
docker compose ps              # Inspect container health
docker compose logs -f backend # Stream structured Pino logs
docker compose down            # Stop containers (keeps mongo_data volume)
```

## CI/CD & Deployment Considerations

- `.github/workflows/ci.yml` runs on `push` / `pull_request` to `main`/`master`: executes backend tests, frontend tests, ESLint (non-blocking for pre-existing 3D component warnings), and `vite build`.
- **Required GitHub Secrets for future deployment:** `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `FRONTEND_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`.

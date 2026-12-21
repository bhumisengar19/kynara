# Kynara.ai — Adaptive Generative AI Tutor Architecture

## 1. Design Principle: Reuse, Do Not Rebuild
The Adaptive Generative AI Tutor extends Kynara.ai's existing infrastructure without duplicating services or models:
- **Gemini Client (`backend/src/utils/gemini.js`)**: Extended with `generateStructuredGeminiResponse` (`responseMimeType: "application/json"`), returning parsed JSON, `usageMetadata` (token counts), and `latencyMs` while reusing `fetchWithRetry` and `GEMINI_API_KEY`.
- **RAG & Vector Store (`backend/src/services/ragService.js`, `models/KnowledgeChunk.js`)**: Reused directly (`retrieveRelevantChunks` with `minScore: 0.65`, `formatCitations`).
- **Learner Profile (`backend/src/services/learnerService.js`, `models/LearnerProfile.js`)**: Reused directly for difficulty selection, `weakTopics`, `recentMistakes`, `computeRecommendations`, and idempotent `awardXpForUser`.
- **Security (`backend/src/utils/security.js`)**: Reused for `sanitizeInput`, `detectPromptInjection`, `wrapUntrustedContent`, and `checkEscalationNeeded`.

---

## 2. Adaptive Tutoring Workflow

```mermaid
sequenceDiagram
    actor S as Student (LearningHubPage)
    participant API as Express (/api/learner/tutor/*)
    participant TS as tutorService.js
    participant RAG as ragService.js (MongoDB)
    participant LP as learnerService.js (MongoDB)
    participant G as Gemini 2.5 Flash (JSON)

    S->>API: POST /api/learner/tutor/explain { question }
    API->>TS: explainAndPractice({ userId, question })
    TS->>LP: getOrCreateLearnerProfile(userId)
    TS->>RAG: retrieveRelevantChunks(question, minScore=0.65)
    TS->>TS: determineTargetDifficulty(profile)
    TS->>G: generateStructuredGeminiResponse(prompt, JSON)
    G-->>TS: { retrievedFacts, generatedExplanation, mcq, descriptiveQuestion, flashcards, recommendations } + usageMetadata
    TS->>TS: validateTutorExplanationPayload() (strip citations if fallback)
    TS-->>S: Structured grounded response + difficulty + citations

    S->>API: POST /api/learner/tutor/evaluate { questionType, studentAnswer, eventId }
    API->>TS: evaluateStudentAnswer(...)
    TS->>G: Grade descriptive answer (or deterministic MCQ check)
    TS->>LP: awardXpForUser(eventId) + recordMistakeForUser (if wrong)
    TS-->>S: { evaluation, xpAwarded, duplicate, updatedProfile }
```

---

## 3. Grounding, Anti-Hallucination & Backend Validation
- **Fact vs. Explanation Separation:** Prompts instruct Gemini to return `retrievedFacts` (strictly from retrieved chunks) separately from `generatedExplanation` (adapted to `beginner`, `intermediate`, or `advanced`).
- **Fallback When Context Missing:** If `retrieveRelevantChunks` returns `usedFallback: true` (`chunks.length === 0`), `validateTutorExplanationPayload` sets `groundingStatus: "fallback_no_sources"`, forces `retrievedFacts: []` and `citations: []` (preventing invented citations), and attaches `limitationNotice`.
- **Backend Validation:** Every generated field (`mcq.options` containing `mcq.correctAnswer`, `flashcards`, `recommendations`, `evaluation.score` clamped `0..100`) is validated and sanitized on the backend before reaching the frontend.
- **XP Integrity:** `evaluateStudentAnswer` rejects empty/whitespace `studentAnswer` (`400`) and enforces `eventId` idempotency via `LearnerProfile.processedEventIds`.

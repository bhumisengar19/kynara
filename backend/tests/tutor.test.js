import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET = "test_jwt_secret";
process.env.NODE_ENV = "test";

const profilesStore = new Map();

vi.mock("../src/models/User.js", () => ({
  default: {
    findById: vi.fn((id) => ({
      select: vi.fn(async () => ({ _id: id, name: "Student", email: "s@example.com", role: "learner" })),
    })),
  },
}));

vi.mock("../src/models/LearnerProfile.js", () => {
  const createProfileObj = (userId) => ({
    user: userId,
    xp: 320,
    streak: 2,
    lastPracticeDate: "",
    dailyGoal: 5,
    completedToday: 1,
    level: "Intermediate",
    recommendedDifficulty: "intermediate",
    weakTopics: new Map([["tenses", 3]]),
    recentMistakes: [],
    sessions: [],
    processedEventIds: [],
    totalQuestionsAnswered: 4,
    correctAnswersCount: 3,
    save: vi.fn(async function () {
      profilesStore.set(String(this.user), this);
      return this;
    }),
  });

  return {
    default: {
      findOne: vi.fn(async ({ user }) => profilesStore.get(String(user)) || null),
      create: vi.fn(async ({ user }) => {
        const p = createProfileObj(user);
        profilesStore.set(String(user), p);
        return p;
      }),
    },
  };
});

vi.mock("../src/services/ragService.js", () => ({
  retrieveRelevantChunks: vi.fn(async (query) => {
    if (query.toLowerCase().includes("martian")) {
      return { chunks: [], topScore: 0, usedFallback: true };
    }
    return {
      chunks: [
        {
          docId: "grammar-present-perfect-vs-past-simple",
          title: "Present Perfect vs. Past Simple",
          topic: "tenses",
          level: "intermediate",
          source: "Kynara Grammar Guide: Unit 2 - Tense Aspect",
          content: "Use Past Simple with finished time markers like yesterday.",
          score: 0.84,
        },
      ],
      topScore: 0.84,
      usedFallback: false,
    };
  }),
  formatCitations: vi.fn((chunks) =>
    chunks.map((c) => ({ title: c.title, source: c.source, topic: c.topic, score: c.score }))
  ),
  indexKnowledgeBase: vi.fn(async () => ({ indexedCount: 0, skippedCount: 25, totalDocs: 11 })),
}));

const mockGenerateStructured = vi.fn();

vi.mock("../src/utils/gemini.js", () => ({
  generateStructuredGeminiResponse: (...args) => mockGenerateStructured(...args),
  generateGeminiResponse: vi.fn(async () => "OK"),
  generateGeminiWithTools: vi.fn(async () => ({ finishReason: "STOP", functionCalls: [], text: "OK" })),
}));

import app from "../src/app.js";
import { validateTutorExplanationPayload } from "../src/services/tutorService.js";

describe("Adaptive Generative AI Tutor", () => {
  const userId = "tutor_user_1";
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET);

  beforeEach(() => {
    profilesStore.clear();
    vi.clearAllMocks();
  });

  it("adapts difficulty from LearnerProfile, separates retrieved facts, and returns structured exercises", async () => {
    mockGenerateStructured.mockResolvedValueOnce({
      data: {
        topic: "tenses",
        retrievedFacts: ["Past Simple is used with finished time markers like yesterday."],
        generatedExplanation: "Since you are at an intermediate level, focus on whether the time period is finished.",
        mcq: {
          question: "Which sentence is correct?",
          options: ["I saw him yesterday.", "I have seen him yesterday."],
          correctAnswer: "I saw him yesterday.",
          explanation: "Yesterday is a finished time marker.",
        },
        descriptiveQuestion: {
          prompt: "Write a sentence using Past Simple with a finished time marker.",
          keyPoints: ["past verb", "finished time marker"],
        },
        flashcards: [{ front: "Past Simple trigger", back: "yesterday, last year, in 2020" }],
        recommendations: [{ topic: "tenses", reason: "Review Present Perfect vs Past Simple." }],
      },
      usageMetadata: { promptTokenCount: 150, candidatesTokenCount: 120, totalTokenCount: 270 },
      latencyMs: 412,
    });

    const res = await request(app)
      .post("/api/learner/tutor/explain")
      .set("Authorization", `Bearer ${token}`)
      .send({ question: "When do I use Past Simple vs Present Perfect?" });

    expect(res.status).toBe(200);
    expect(res.body.difficulty).toBe("intermediate");
    expect(res.body.groundingStatus).toBe("grounded");
    expect(res.body.retrievedFacts).toHaveLength(1);
    expect(res.body.citations).toHaveLength(1);
    expect(res.body.mcq.options).toContain(res.body.mcq.correctAnswer);
    expect(res.body.flashcards).toHaveLength(1);
    expect(res.body.meta.usageMetadata.totalTokenCount).toBe(270);
  });

  it("triggers fallback_no_sources and strips citations when retrieval misses", async () => {
    mockGenerateStructured.mockResolvedValueOnce({
      data: {
        topic: "martian-verbs",
        retrievedFacts: ["Should be stripped when no sources exist"],
        generatedExplanation: "There is no verified rule for Martian verbs in Kynara.",
        flashcards: [],
        recommendations: [],
      },
      usageMetadata: null,
      latencyMs: 250,
    });

    const res = await request(app)
      .post("/api/learner/tutor/explain")
      .set("Authorization", `Bearer ${token}`)
      .send({ question: "What is Martian verb conjugation?" });

    expect(res.status).toBe(200);
    expect(res.body.groundingStatus).toBe("fallback_no_sources");
    expect(res.body.retrievedFacts).toHaveLength(0);
    expect(res.body.citations).toHaveLength(0);
    expect(res.body.limitationNotice).toMatch(/No matching verified passages/i);
  });

  it("rejects invalid structured model responses and validates payload schema", async () => {
    expect(() => validateTutorExplanationPayload(null, { hasVerifiedSources: false })).toThrow();
    expect(() =>
      validateTutorExplanationPayload({ generatedExplanation: "" }, { hasVerifiedSources: false })
    ).toThrow(/missing explanation/i);

    mockGenerateStructured.mockRejectedValueOnce(new Error("Invalid JSON returned by Gemini"));
    const res = await request(app)
      .post("/api/learner/tutor/explain")
      .set("Authorization", `Bearer ${token}`)
      .send({ question: "Explain articles" });
    expect(res.status).toBe(500);
  });

  it("evaluates student answers, records mistakes, prevents duplicate XP, and rejects empty answers", async () => {
    const emptyRes = await request(app)
      .post("/api/learner/tutor/evaluate")
      .set("Authorization", `Bearer ${token}`)
      .send({ question: "Write a sentence", studentAnswer: "   ", eventId: "evt_0" });
    expect(emptyRes.status).toBe(400);

    // Wrong MCQ answer -> records mistake and awards participation XP once
    const wrongRes = await request(app)
      .post("/api/learner/tutor/evaluate")
      .set("Authorization", `Bearer ${token}`)
      .send({
        questionType: "mcq",
        question: "Pick one",
        expectedAnswer: "I saw him yesterday.",
        studentAnswer: "I have seen him yesterday.",
        topic: "tenses",
        eventId: "evt_mcq_1",
      });
    expect(wrongRes.status).toBe(200);
    expect(wrongRes.body.evaluation.isCorrect).toBe(false);
    expect(wrongRes.body.xpAwarded).toBe(5);
    expect(profilesStore.get(userId).weakTopics.get("tenses")).toBe(4);

    // Duplicate eventId -> 0 XP awarded
    const dupRes = await request(app)
      .post("/api/learner/tutor/evaluate")
      .set("Authorization", `Bearer ${token}`)
      .send({
        questionType: "mcq",
        question: "Pick one",
        expectedAnswer: "I saw him yesterday.",
        studentAnswer: "I saw him yesterday.",
        topic: "tenses",
        eventId: "evt_mcq_1",
      });
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.duplicate).toBe(true);
    expect(dupRes.body.xpAwarded).toBe(0);

    // Descriptive answer evaluated by Gemini
    mockGenerateStructured.mockResolvedValueOnce({
      data: {
        isCorrect: true,
        score: 92,
        feedback: "Great Past Simple sentence!",
        correctedAnswer: "I visited Paris last year.",
        mistakeSummary: "",
      },
      usageMetadata: { totalTokenCount: 180 },
      latencyMs: 310,
    });

    const descRes = await request(app)
      .post("/api/learner/tutor/evaluate")
      .set("Authorization", `Bearer ${token}`)
      .send({
        questionType: "descriptive",
        question: "Write a Past Simple sentence.",
        keyPoints: ["past verb", "time marker"],
        studentAnswer: "I visited Paris last year.",
        topic: "tenses",
        eventId: "evt_desc_1",
      });
    expect(descRes.status).toBe(200);
    expect(descRes.body.evaluation.score).toBe(92);
    expect(descRes.body.xpAwarded).toBe(20);
  });
});

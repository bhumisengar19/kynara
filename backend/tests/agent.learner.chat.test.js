import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET = "test_jwt_secret";
process.env.NODE_ENV = "test";

const profilesStore = new Map();
const chatsStore = [];

vi.mock("../src/models/User.js", () => ({
  default: {
    findById: vi.fn((id) => ({
      select: vi.fn(async () => ({ _id: id, name: "Tester", email: "t@example.com", role: "learner" })),
    })),
  },
}));

vi.mock("../src/models/LearnerProfile.js", () => {
  const createProfileObj = (userId) => ({
    user: userId,
    xp: 0,
    streak: 0,
    lastPracticeDate: "",
    dailyGoal: 5,
    completedToday: 0,
    level: "Beginner",
    recommendedDifficulty: "beginner",
    weakTopics: new Map(),
    recentMistakes: [],
    sessions: [],
    processedEventIds: [],
    totalQuestionsAnswered: 0,
    correctAnswersCount: 0,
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
      findOneAndUpdate: vi.fn(async () => null),
    },
  };
});

vi.mock("../src/models/Chat.js", () => ({
  default: {
    create: vi.fn(async (data) => {
      const chat = { _id: `chat_${chatsStore.length + 1}`, ...data, save: vi.fn(async () => {}) };
      chatsStore.push(chat);
      return chat;
    }),
    findOne: vi.fn(async ({ _id, user }) =>
      chatsStore.find((c) => c._id === _id && c.user === user) || null
    ),
    find: vi.fn(() => ({
      select: vi.fn(() => ({
        sort: vi.fn(async () => chatsStore),
      })),
    })),
  },
}));

vi.mock("../src/services/ragService.js", () => ({
  retrieveRelevantChunks: vi.fn(async (query) => {
    if (query.includes("unknown_topic_xyz")) {
      return { chunks: [], topScore: 0, usedFallback: true };
    }
    return {
      chunks: [
        {
          docId: "grammar-modals",
          title: "Modal Verbs",
          topic: "modals",
          level: "intermediate",
          source: "Kynara Grammar Guide: Unit 7 - Modal Verbs",
          content: "Mustn't means prohibition; don't have to means no obligation.",
          score: 0.82,
        },
      ],
      topScore: 0.82,
      usedFallback: false,
    };
  }),
  formatCitations: vi.fn((chunks) =>
    chunks.map((c) => ({ title: c.title, source: c.source, topic: c.topic, score: c.score }))
  ),
  indexKnowledgeBase: vi.fn(async () => ({ indexedCount: 1, skippedCount: 0, totalDocs: 1 })),
}));

const mockGenerateGeminiResponse = vi.fn(async () => "Modals Guide");
const mockGenerateGeminiWithTools = vi.fn();

vi.mock("../src/utils/gemini.js", () => ({
  generateGeminiResponse: (...args) => mockGenerateGeminiResponse(...args),
  generateGeminiWithTools: (...args) => mockGenerateGeminiWithTools(...args),
}));

import app from "../src/app.js";
import { executeAgentTool } from "../src/services/agentTools.js";
import { runLearningAgent } from "../src/services/agentService.js";

describe("AI Agent, Learner Profile & Chat Integration", () => {
  const userId = "user_test_1";
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET);

  beforeEach(() => {
    profilesStore.clear();
    chatsStore.length = 0;
    vi.clearAllMocks();
  });

  it("validates tool arguments, enforces userId, rejects unknown tools, and prevents duplicate XP", async () => {
    await expect(executeAgentTool("get_learner_profile", {}, {})).rejects.toThrow(/Unauthorized/i);

    const unknown = await executeAgentTool("drop_database", {}, { userId });
    expect(unknown.error).toMatch(/Unknown or unauthorized tool/i);

    const badMistake = await executeAgentTool("record_grammar_mistake", { topic: "tenses" }, { userId });
    expect(badMistake.error).toMatch(/Validation failed/i);

    const xp1 = await executeAgentTool("award_learning_xp", { xpDelta: 20, isCorrect: true }, { userId, turnEventId: "turn_1" });
    const xp2 = await executeAgentTool("award_learning_xp", { xpDelta: 20, isCorrect: true }, { userId, turnEventId: "turn_1" });
    expect(xp1.awarded).toBe(true);
    expect(xp2.duplicate).toBe(true);
    expect(xp2.xp).toBe(20);
  });

  it("executes multi-step tool loop and respects MAX_TOOL_STEPS limit", async () => {
    mockGenerateGeminiWithTools
      .mockResolvedValueOnce({
        finishReason: "STOP",
        rawContent: { role: "model", parts: [] },
        functionCalls: [{ name: "get_learner_profile", args: {} }],
        text: "",
      })
      .mockResolvedValueOnce({
        finishReason: "STOP",
        functionCalls: [],
        text: "Your current level is Beginner with 0 XP.",
      });

    const result = await runLearningAgent({ userId, message: "What is my XP?", turnEventId: "t1" });
    expect(result.toolTrace).toHaveLength(1);
    expect(result.toolTrace[0]).toMatchObject({ tool: "get_learner_profile", success: true });
    expect(result.reply).toContain("Beginner");

    // Force infinite tool calls -> stops at MAX_TOOL_STEPS (4) + 1 final text call
    mockGenerateGeminiWithTools.mockReset();
    mockGenerateGeminiWithTools
      .mockResolvedValue({
        finishReason: "STOP",
        rawContent: { role: "model", parts: [] },
        functionCalls: [{ name: "get_learner_profile", args: {} }],
        text: "Final bounded summary.",
      });

    const bounded = await runLearningAgent({ userId, message: "Loop test", turnEventId: "t2" });
    expect(bounded.toolTrace).toHaveLength(4);
    expect(mockGenerateGeminiWithTools).toHaveBeenCalledTimes(5);
  });

  it("handles learner profile API, practice-event idempotency, weak-topic updates, and streak", async () => {
    const prof1 = await request(app)
      .get("/api/learner/profile")
      .set("Authorization", `Bearer ${token}`);
    expect(prof1.status).toBe(200);
    expect(prof1.body.xp).toBe(0);

    const evtRes1 = await request(app)
      .post("/api/learner/practice-event")
      .set("Authorization", `Bearer ${token}`)
      .send({
        eventId: "evt_unique_1",
        xpDelta: 25,
        isCorrect: false,
        mistake: { topic: "tenses", originalText: "I seen him", correctedText: "I saw him" },
      });
    expect(evtRes1.status).toBe(200);
    expect(evtRes1.body.duplicate).toBe(false);
    expect(evtRes1.body.xp).toBe(25);
    expect(evtRes1.body.streak).toBe(1);

    const evtRes2 = await request(app)
      .post("/api/learner/practice-event")
      .set("Authorization", `Bearer ${token}`)
      .send({ eventId: "evt_unique_1", xpDelta: 25, isCorrect: true });
    expect(evtRes2.status).toBe(200);
    expect(evtRes2.body.duplicate).toBe(true);
    expect(evtRes2.body.xp).toBe(25);
  });

  it("creates chat, persists citations & ragFallback, retrieves history, and handles Gemini failure", async () => {
    const created = await request(app)
      .post("/api/chat/new")
      .set("Authorization", `Bearer ${token}`)
      .send({ greeting: "Hello" });
    expect(created.status).toBe(201);
    const chatId = created.body._id;

    mockGenerateGeminiWithTools.mockResolvedValueOnce({
      finishReason: "STOP",
      functionCalls: [],
      text: "Mustn't means prohibition [Source: Kynara Grammar Guide: Unit 7 - Modal Verbs].",
    });

    const msgRes = await request(app)
      .post("/api/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ chatId, message: "Explain mustn't vs don't have to" });

    expect(msgRes.status).toBe(200);
    expect(msgRes.body.citations).toHaveLength(1);
    expect(msgRes.body.ragMeta.usedFallback).toBe(false);

    // Out-of-scope fallback persistence
    mockGenerateGeminiWithTools.mockResolvedValueOnce({
      finishReason: "STOP",
      functionCalls: [],
      text: "Outside verified references.",
    });
    const missRes = await request(app)
      .post("/api/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ chatId, message: "unknown_topic_xyz" });
    expect(missRes.status).toBe(200);
    expect(missRes.body.ragMeta.usedFallback).toBe(true);

    const histRes = await request(app)
      .get(`/api/chat/history/${chatId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(histRes.status).toBe(200);
    const lastAssistant = histRes.body[histRes.body.length - 1];
    expect(lastAssistant.ragFallback).toBe(true);

    // Gemini API unavailable -> 500 handled cleanly
    mockGenerateGeminiWithTools.mockRejectedValueOnce(new Error("Gemini unavailable"));
    const failRes = await request(app)
      .post("/api/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ chatId, message: "Trigger failure" });
    expect(failRes.status).toBe(500);
    expect(failRes.body.message).toContain("Gemini unavailable");
  });
});

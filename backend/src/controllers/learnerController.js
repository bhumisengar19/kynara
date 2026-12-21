import Chat from "../models/Chat.js";
import LearnerProfile from "../models/LearnerProfile.js";
import {
  getOrCreateLearnerProfile,
  computeRecommendations,
  recordMistakeForUser,
  awardXpForUser,
  recordSessionSummaryForUser,
  getAdaptiveQuizQuestions,
} from "../services/learnerService.js";
import { retrieveRelevantChunks, indexKnowledgeBase } from "../services/ragService.js";
import { explainAndPractice, evaluateStudentAnswer } from "../services/tutorService.js";
import { sanitizeInput } from "../utils/security.js";

export const getLearnerProfile = async (req, res) => {
  try {
    const profile = await getOrCreateLearnerProfile(req.user._id);
    const recs = computeRecommendations(profile);
    const accuracyRate =
      profile.totalQuestionsAnswered > 0
        ? Math.round((profile.correctAnswersCount / profile.totalQuestionsAnswered) * 100)
        : 0;

    res.json({
      xp: profile.xp,
      streak: profile.streak,
      lastPracticeDate: profile.lastPracticeDate,
      dailyGoal: profile.dailyGoal,
      completedToday: profile.completedToday,
      level: profile.level,
      recommendedDifficulty: profile.recommendedDifficulty,
      accuracyRate,
      topWeakTopics: recs.topWeakTopics,
      recommendations: recs.recommendations,
      recentMistakes: profile.recentMistakes.slice(0, 15),
      recentSessions: profile.sessions.slice(0, 10),
    });
  } catch (error) {
    console.error("GET LEARNER PROFILE ERROR:", error);
    res.status(500).json({ message: "Failed to load learner profile" });
  }
};

export const recordPracticeEvent = async (req, res) => {
  try {
    const { eventId, xpDelta, isCorrect, mistake, sessionSummary } = req.body;

    if (!eventId) {
      return res.status(400).json({ message: "eventId is required" });
    }

    const { profile, duplicate } = await awardXpForUser(req.user._id, {
      eventId,
      xpDelta: xpDelta ?? 15,
      incrementDailyProgress: true,
      isCorrect: typeof isCorrect === "boolean" ? isCorrect : true,
    });

    if (mistake?.originalText && mistake?.correctedText) {
      await recordMistakeForUser(req.user._id, mistake);
    }

    if (sessionSummary?.sessionId) {
      await recordSessionSummaryForUser(req.user._id, sessionSummary);
    }

    const updated = await getOrCreateLearnerProfile(req.user._id);
    res.json({
      duplicate,
      xp: updated.xp,
      streak: updated.streak,
      level: updated.level,
      completedToday: updated.completedToday,
      recommendedDifficulty: updated.recommendedDifficulty,
      recommendations: computeRecommendations(updated).recommendations,
    });
  } catch (error) {
    console.error("PRACTICE EVENT ERROR:", error);
    res.status(400).json({ message: error.message || "Failed to record practice event" });
  }
};

export const getAdaptiveQuiz = async (req, res) => {
  try {
    const profile = await getOrCreateLearnerProfile(req.user._id);
    const topic = req.query.topic ? sanitizeInput(req.query.topic, 60) : null;
    const count = Math.max(1, Math.min(5, Number(req.query.count) || 3));
    const quiz = getAdaptiveQuizQuestions(profile, topic, count);
    res.json(quiz);
  } catch (error) {
    console.error("ADAPTIVE QUIZ ERROR:", error);
    res.status(500).json({ message: "Failed to generate adaptive quiz" });
  }
};

export const searchKnowledge = async (req, res) => {
  try {
    const query = sanitizeInput(req.query.q || "", 300);
    if (!query) {
      return res.status(400).json({ message: "Query parameter 'q' is required" });
    }
    const result = await retrieveRelevantChunks(query, { topK: 4, minScore: 0.65 });
    res.json(result);
  } catch (error) {
    console.error("KNOWLEDGE SEARCH ERROR:", error);
    res.status(500).json({ message: "Knowledge search failed" });
  }
};

export const reindexKnowledge = async (req, res) => {
  try {
    const stats = await indexKnowledgeBase();
    res.json({ message: "Knowledge base indexed", ...stats });
  } catch (error) {
    console.error("REINDEX ERROR:", error);
    res.status(500).json({ message: "Failed to index knowledge base" });
  }
};

export const exportLearnerData = async (req, res) => {
  try {
    const profile = await getOrCreateLearnerProfile(req.user._id);
    const chats = await Chat.find({ user: req.user._id }).select("title messages isArchived createdAt updatedAt").lean();
    res.json({
      exportedAt: new Date().toISOString(),
      learnerProfile: profile,
      chatsCount: chats.length,
      chats,
    });
  } catch (error) {
    console.error("EXPORT DATA ERROR:", error);
    res.status(500).json({ message: "Failed to export learner data" });
  }
};

export const clearLearnerHistory = async (req, res) => {
  try {
    await LearnerProfile.findOneAndUpdate(
      { user: req.user._id },
      {
        $set: {
          weakTopics: {},
          recentMistakes: [],
          sessions: [],
          processedEventIds: [],
          xp: 0,
          streak: 0,
          completedToday: 0,
          totalQuestionsAnswered: 0,
          correctAnswersCount: 0,
          level: "Beginner",
          recommendedDifficulty: "beginner",
        },
      }
    );
    await Chat.deleteMany({ user: req.user._id });
    res.json({ message: "Your learning history and chat threads have been cleared." });
  } catch (error) {
    console.error("CLEAR HISTORY ERROR:", error);
    res.status(500).json({ message: "Failed to clear history" });
  }
};

export const tutorExplain = async (req, res) => {
  try {
    const { question, topic } = req.body || {};
    if (!question || typeof question !== "string" || !question.trim()) {
      return res.status(400).json({ message: "Question is required" });
    }
    const result = await explainAndPractice({
      userId: req.user._id,
      question,
      topicOverride: topic || null,
    });
    return res.json(result);
  } catch (error) {
    console.error("TUTOR EXPLAIN ERROR:", error);
    const status = error.message?.includes("required") ? 400 : 500;
    return res.status(status).json({ message: error.message || "Adaptive tutor failed" });
  }
};

export const tutorEvaluate = async (req, res) => {
  try {
    const { question, questionType, expectedAnswer, keyPoints, studentAnswer, topic, eventId } = req.body || {};
    if (!question || !studentAnswer || !String(studentAnswer).trim()) {
      return res.status(400).json({ message: "Both question and non-empty studentAnswer are required" });
    }
    if (!eventId) {
      return res.status(400).json({ message: "eventId is required" });
    }
    const result = await evaluateStudentAnswer({
      userId: req.user._id,
      question,
      questionType,
      expectedAnswer,
      keyPoints,
      studentAnswer,
      topic,
      eventId,
    });
    return res.json(result);
  } catch (error) {
    console.error("TUTOR EVALUATE ERROR:", error);
    const status = error.message?.includes("required") ? 400 : 500;
    return res.status(status).json({ message: error.message || "Answer evaluation failed" });
  }
};

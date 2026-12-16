import { retrieveRelevantChunks } from "./ragService.js";
import {
  getOrCreateLearnerProfile,
  computeRecommendations,
  recordMistakeForUser,
  awardXpForUser,
  getAdaptiveQuizQuestions,
} from "./learnerService.js";
import { sanitizeInput } from "../utils/security.js";

export const AGENT_FUNCTION_DECLARATIONS = [
  {
    name: "search_learning_materials",
    description:
      "Search Kynara's curated English grammar, vocabulary, and fluency knowledge base using semantic vector search. Always call this before answering grammar rules, usage, or language-learning questions.",
    parameters: {
      type: "OBJECT",
      properties: {
        query: {
          type: "STRING",
          description: "The grammar rule, vocabulary pair, or language concept to look up.",
        },
        topic: {
          type: "STRING",
          description: "Optional topic filter (e.g., tenses, articles, prepositions, conditionals, modals, subject-verb-agreement, vocabulary, fluency).",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_learner_profile",
    description:
      "Retrieve the current learner's XP, streak, level, weak topics, recent mistakes, and personalized next-step recommendations.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "record_grammar_mistake",
    description:
      "Record a specific grammar or vocabulary mistake made by the learner so future practice adapts to their weak areas.",
    parameters: {
      type: "OBJECT",
      properties: {
        topic: {
          type: "STRING",
          description: "Grammar/learning topic (e.g., tenses, articles, prepositions, subject-verb-agreement).",
        },
        originalText: {
          type: "STRING",
          description: "The learner's incorrect phrase or sentence.",
        },
        correctedText: {
          type: "STRING",
          description: "The corrected phrase or sentence.",
        },
        explanation: {
          type: "STRING",
          description: "Short explanation of why the correction is needed.",
        },
      },
      required: ["topic", "originalText", "correctedText"],
    },
  },
  {
    name: "generate_practice_exercise",
    description:
      "Generate targeted practice questions based on the learner's weak topics and current difficulty level.",
    parameters: {
      type: "OBJECT",
      properties: {
        topic: {
          type: "STRING",
          description: "Optional topic to focus on (if omitted, uses the learner's top weak topic).",
        },
        count: {
          type: "INTEGER",
          description: "Number of questions to generate (1 to 5).",
        },
      },
    },
  },
  {
    name: "award_learning_xp",
    description:
      "Award XP and update daily practice progress/streak when the learner completes a practice turn or answers a question correctly.",
    parameters: {
      type: "OBJECT",
      properties: {
        xpDelta: {
          type: "INTEGER",
          description: "XP to award (between 5 and 50).",
        },
        isCorrect: {
          type: "BOOLEAN",
          description: "Whether the learner's response was correct.",
        },
      },
      required: ["xpDelta"],
    },
  },
];

export const executeAgentTool = async (toolName, rawArgs = {}, context = {}) => {
  const { userId, turnEventId, retrievedChunksAccumulator } = context;

  if (!userId) {
    throw new Error("Unauthorized: userId is required for tool execution");
  }

  switch (toolName) {
    case "search_learning_materials": {
      const query = sanitizeInput(rawArgs.query, 400);
      if (!query) {
        return { error: "Validation failed: 'query' must be a non-empty string." };
      }
      const topic = rawArgs.topic ? sanitizeInput(rawArgs.topic, 60) : null;
      const retrieval = await retrieveRelevantChunks(query, { topK: 4, minScore: 0.65, topic });

      if (Array.isArray(retrievedChunksAccumulator)) {
        retrievedChunksAccumulator.push(...retrieval.chunks);
      }

      if (retrieval.usedFallback) {
        return {
          found: false,
          topScore: retrieval.topScore,
          message:
            "No sufficiently relevant material found in the Kynara knowledge base. Do NOT invent grammar rules; inform the learner if the topic is outside verified references.",
        };
      }

      return {
        found: true,
        topScore: retrieval.topScore,
        passages: retrieval.chunks.map((c) => ({
          source: c.source,
          topic: c.topic,
          level: c.level,
          score: c.score,
          content: c.content,
        })),
      };
    }

    case "get_learner_profile": {
      const profile = await getOrCreateLearnerProfile(userId);
      const recs = computeRecommendations(profile);
      return {
        xp: profile.xp,
        streak: profile.streak,
        level: profile.level,
        recommendedDifficulty: profile.recommendedDifficulty,
        dailyGoal: profile.dailyGoal,
        completedToday: profile.completedToday,
        topWeakTopics: recs.topWeakTopics,
        recentMistakes: (profile.recentMistakes || []).slice(0, 5),
        recommendations: recs.recommendations,
      };
    }

    case "record_grammar_mistake": {
      const topic = sanitizeInput(rawArgs.topic, 60);
      const originalText = sanitizeInput(rawArgs.originalText, 500);
      const correctedText = sanitizeInput(rawArgs.correctedText, 500);
      const explanation = sanitizeInput(rawArgs.explanation || "", 600);

      if (!topic || !originalText || !correctedText) {
        return { error: "Validation failed: topic, originalText, and correctedText are required." };
      }

      const profile = await recordMistakeForUser(userId, {
        topic,
        originalText,
        correctedText,
        explanation,
      });
      return {
        recorded: true,
        topic,
        totalMistakesInTopic: profile.weakTopics.get(topic.toLowerCase().replace(/\s+/g, "-")) || 1,
        recommendedDifficulty: profile.recommendedDifficulty,
      };
    }

    case "generate_practice_exercise": {
      const profile = await getOrCreateLearnerProfile(userId);
      const topic = rawArgs.topic ? sanitizeInput(rawArgs.topic, 60) : null;
      const count = Math.max(1, Math.min(5, Number(rawArgs.count) || 3));
      const quiz = getAdaptiveQuizQuestions(profile, topic, count);
      return quiz;
    }

    case "award_learning_xp": {
      const xpDelta = Math.max(5, Math.min(50, Number(rawArgs.xpDelta) || 10));
      const isCorrect = typeof rawArgs.isCorrect === "boolean" ? rawArgs.isCorrect : true;
      const eventId = `${turnEventId || Date.now()}_xp`;
      const { profile, duplicate } = await awardXpForUser(userId, {
        xpDelta,
        eventId,
        incrementDailyProgress: true,
        isCorrect,
      });
      return {
        awarded: !duplicate,
        duplicate,
        xp: profile.xp,
        streak: profile.streak,
        level: profile.level,
        completedToday: profile.completedToday,
      };
    }

    default:
      return { error: `Unknown or unauthorized tool: ${toolName}` };
  }
};

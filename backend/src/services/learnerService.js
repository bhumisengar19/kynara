import LearnerProfile from "../models/LearnerProfile.js";
import { sanitizeInput } from "../utils/security.js";

const QUIZ_BANK = [
  {
    id: "sva-1",
    topic: "subject-verb-agreement",
    difficulty: "beginner",
    question: "Choose the correct verb: 'Everyone in the class ___ ready for the quiz.'",
    options: ["is", "are", "were", "have"],
    correctAnswer: "is",
    explanation: "Indefinite pronouns like 'everyone' are always singular and take a singular verb ('is').",
  },
  {
    id: "sva-2",
    topic: "subject-verb-agreement",
    difficulty: "intermediate",
    question: "Choose the correct verb: 'Neither the manager nor the employees ___ informed.'",
    options: ["was", "were", "is", "has been"],
    correctAnswer: "were",
    explanation: "With 'neither...nor', the verb agrees with the closer subject ('employees', plural).",
  },
  {
    id: "tenses-1",
    topic: "tenses",
    difficulty: "beginner",
    question: "Choose the correct sentence:",
    options: [
      "I have seen him yesterday.",
      "I saw him yesterday.",
      "I seen him yesterday.",
      "I am seeing him yesterday.",
    ],
    correctAnswer: "I saw him yesterday.",
    explanation: "Finished time markers like 'yesterday' require the Past Simple, not Present Perfect.",
  },
  {
    id: "tenses-2",
    topic: "tenses",
    difficulty: "intermediate",
    question: "Complete: 'When we reached the airport, the flight ___ already ___.'",
    options: ["has / left", "had / left", "was / leaving", "did / leave"],
    correctAnswer: "had / left",
    explanation: "Past Perfect ('had left') shows an action completed before another past action ('reached').",
  },
  {
    id: "articles-1",
    topic: "articles",
    difficulty: "beginner",
    question: "Fill in the blank: 'She wants to study at ___ university in London.'",
    options: ["a", "an", "the", "no article"],
    correctAnswer: "a",
    explanation: "'University' starts with a /juː/ consonant sound, so it takes 'a', not 'an'.",
  },
  {
    id: "prep-1",
    topic: "prepositions",
    difficulty: "beginner",
    question: "Choose the correct preposition: 'She is very good ___ solving puzzles.'",
    options: ["in", "at", "on", "for"],
    correctAnswer: "at",
    explanation: "The standard collocation is 'good at' + noun/gerund.",
  },
  {
    id: "cond-1",
    topic: "conditionals",
    difficulty: "intermediate",
    question: "Choose the correct Second Conditional: 'If I ___ you, I would practice daily.'",
    options: ["am", "was", "were", "will be"],
    correctAnswer: "were",
    explanation: "Second Conditional uses 'were' for all subjects in formal hypotheticals ('If I were you').",
  },
  {
    id: "modals-1",
    topic: "modals",
    difficulty: "intermediate",
    question: "Which sentence means 'it is optional, not required'?",
    options: [
      "You mustn't come early.",
      "You don't have to come early.",
      "You must to come early.",
      "You shouldn't coming early.",
    ],
    correctAnswer: "You don't have to come early.",
    explanation: "'Don't have to' means no obligation, whereas 'mustn't' means prohibition.",
  },
  {
    id: "vocab-1",
    topic: "vocabulary",
    difficulty: "advanced",
    question: "Choose the correct word: 'The new policy had a positive ___ on productivity.'",
    options: ["affect", "effect", "advices", "less"],
    correctAnswer: "effect",
    explanation: "'Effect' is the noun meaning result; 'affect' is usually the verb.",
  },
];

const getTodayString = () => new Date().toISOString().slice(0, 10);

const getYesterdayString = () => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

export const getOrCreateLearnerProfile = async (userId) => {
  let profile = await LearnerProfile.findOne({ user: userId });
  if (!profile) {
    profile = await LearnerProfile.create({ user: userId });
  }
  return profile;
};

export const computeRecommendations = (profile) => {
  const weakEntries = Array.from(profile.weakTopics?.entries?.() || Object.entries(profile.weakTopics || {}))
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  const topWeakTopics = weakEntries.slice(0, 3).map(([topic, count]) => ({ topic, mistakes: count }));
  const recommendations = [];

  if (topWeakTopics.length > 0) {
    recommendations.push({
      type: "weak-topic",
      topic: topWeakTopics[0].topic,
      reason: `You've had ${topWeakTopics[0].mistakes} mistake(s) in ${topWeakTopics[0].topic}. Review the grammar rules and take a quick adaptive quiz.`,
    });
  } else {
    recommendations.push({
      type: "foundation",
      topic: "tenses",
      reason: "Start with Present Perfect vs. Past Simple or a casual conversation to calibrate your profile.",
    });
  }

  if ((profile.completedToday || 0) < (profile.dailyGoal || 5)) {
    const remaining = (profile.dailyGoal || 5) - (profile.completedToday || 0);
    recommendations.push({
      type: "daily-goal",
      topic: "daily-practice",
      reason: `Complete ${remaining} more practice turn(s) today to hit your daily goal and protect your ${profile.streak || 0}-day streak.`,
    });
  }

  return {
    topWeakTopics,
    recommendedDifficulty: profile.recommendedDifficulty || "beginner",
    recommendations,
  };
};

export const recordMistakeForUser = async (userId, { topic, originalText, correctedText, explanation = "" }) => {
  const cleanTopic = sanitizeInput(topic || "general", 60).toLowerCase().replace(/\s+/g, "-");
  const cleanOriginal = sanitizeInput(originalText, 500);
  const cleanCorrected = sanitizeInput(correctedText, 500);
  const cleanExplanation = sanitizeInput(explanation, 600);

  if (!cleanOriginal || !cleanCorrected) {
    throw new Error("Both originalText and correctedText are required");
  }

  const profile = await getOrCreateLearnerProfile(userId);
  const prevCount = profile.weakTopics.get(cleanTopic) || 0;
  profile.weakTopics.set(cleanTopic, prevCount + 1);

  profile.recentMistakes.unshift({
    topic: cleanTopic,
    originalText: cleanOriginal,
    correctedText: cleanCorrected,
    explanation: cleanExplanation,
    timestamp: new Date(),
  });
  if (profile.recentMistakes.length > 50) {
    profile.recentMistakes = profile.recentMistakes.slice(0, 50);
  }

  // Adaptive difficulty step-down if struggling repeatedly
  if (prevCount + 1 >= 4 && profile.recommendedDifficulty === "advanced") {
    profile.recommendedDifficulty = "intermediate";
  } else if (prevCount + 1 >= 6 && profile.recommendedDifficulty === "intermediate") {
    profile.recommendedDifficulty = "beginner";
  }

  await profile.save();
  return profile;
};

export const awardXpForUser = async (
  userId,
  { xpDelta = 15, eventId, incrementDailyProgress = true, isCorrect = true }
) => {
  const cleanEventId = sanitizeInput(eventId || "", 120);
  if (!cleanEventId) {
    throw new Error("eventId is required to prevent duplicate XP updates");
  }

  const boundedXp = Math.max(0, Math.min(100, Number(xpDelta) || 0));
  const profile = await getOrCreateLearnerProfile(userId);

  if (profile.processedEventIds.includes(cleanEventId)) {
    return { profile, duplicate: true };
  }

  const today = getTodayString();
  const yesterday = getYesterdayString();

  if (profile.lastPracticeDate !== today) {
    if (profile.lastPracticeDate === yesterday) {
      profile.streak += 1;
    } else {
      profile.streak = 1;
    }
    profile.lastPracticeDate = today;
    profile.completedToday = 0;
  }

  profile.xp += boundedXp;
  if (incrementDailyProgress) {
    profile.completedToday += 1;
  }

  profile.totalQuestionsAnswered += 1;
  if (isCorrect) {
    profile.correctAnswersCount += 1;
  }

  // Update level & adaptive difficulty
  if (profile.xp >= 1000) {
    profile.level = "Advanced";
    profile.recommendedDifficulty = "advanced";
  } else if (profile.xp >= 300) {
    profile.level = "Intermediate";
    if (profile.recommendedDifficulty === "beginner") {
      profile.recommendedDifficulty = "intermediate";
    }
  } else {
    profile.level = "Beginner";
  }

  profile.processedEventIds.push(cleanEventId);
  if (profile.processedEventIds.length > 200) {
    profile.processedEventIds = profile.processedEventIds.slice(-200);
  }

  await profile.save();
  return { profile, duplicate: false };
};

export const recordSessionSummaryForUser = async (userId, summary) => {
  const profile = await getOrCreateLearnerProfile(userId);
  const cleanSessionId = sanitizeInput(summary.sessionId || `sess_${Date.now()}`, 80);

  if (!profile.sessions.some((s) => s.sessionId === cleanSessionId)) {
    profile.sessions.unshift({
      sessionId: cleanSessionId,
      mode: sanitizeInput(summary.mode || "conversation", 40),
      scenario: sanitizeInput(summary.scenario || "casual", 40),
      difficulty: sanitizeInput(summary.difficulty || profile.recommendedDifficulty, 20),
      xpEarned: Math.max(0, Number(summary.xpEarned) || 0),
      mistakesCount: Math.max(0, Number(summary.mistakesCount) || 0),
      accuracyScore: Math.max(0, Math.min(100, Number(summary.accuracyScore) || 0)),
      feedback: sanitizeInput(summary.feedback || "", 1000),
      completedAt: new Date(),
    });
    if (profile.sessions.length > 30) {
      profile.sessions = profile.sessions.slice(0, 30);
    }
    await profile.save();
  }
  return profile;
};

export const getAdaptiveQuizQuestions = (profile, requestedTopic = null, count = 3) => {
  const recs = computeRecommendations(profile);
  const targetTopic = requestedTopic || recs.topWeakTopics[0]?.topic || null;
  const targetDifficulty = profile.recommendedDifficulty || "beginner";

  let candidates = QUIZ_BANK.filter((q) => (!targetTopic || q.topic === targetTopic));
  if (candidates.length < count) {
    const others = QUIZ_BANK.filter((q) => !candidates.includes(q));
    candidates = [...candidates, ...others];
  }

  // Prioritize matching difficulty
  candidates.sort((a, b) => {
    const aDiff = a.difficulty === targetDifficulty ? 0 : 1;
    const bDiff = b.difficulty === targetDifficulty ? 0 : 1;
    return aDiff - bDiff;
  });

  return {
    targetTopic: targetTopic || "mixed",
    targetDifficulty,
    questions: candidates.slice(0, count),
  };
};

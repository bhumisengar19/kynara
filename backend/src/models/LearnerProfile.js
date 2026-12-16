import mongoose from "mongoose";

const mistakeSchema = new mongoose.Schema(
  {
    topic: { type: String, required: true },
    originalText: { type: String, required: true },
    correctedText: { type: String, required: true },
    explanation: { type: String, default: "" },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const sessionSummarySchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true },
    mode: { type: String, default: "conversation" },
    scenario: { type: String, default: "casual" },
    difficulty: { type: String, default: "intermediate" },
    xpEarned: { type: Number, default: 0 },
    mistakesCount: { type: Number, default: 0 },
    accuracyScore: { type: Number, default: 0 },
    feedback: { type: String, default: "" },
    completedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const learnerProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    xp: { type: Number, default: 0 },
    streak: { type: Number, default: 0 },
    lastPracticeDate: { type: String, default: "" }, // YYYY-MM-DD
    dailyGoal: { type: Number, default: 5 },
    completedToday: { type: Number, default: 0 },
    level: {
      type: String,
      enum: ["Beginner", "Intermediate", "Advanced"],
      default: "Beginner",
    },
    recommendedDifficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      default: "beginner",
    },
    weakTopics: {
      type: Map,
      of: Number,
      default: {},
    },
    recentMistakes: {
      type: [mistakeSchema],
      default: [],
    },
    sessions: {
      type: [sessionSummarySchema],
      default: [],
    },
    processedEventIds: {
      type: [String],
      default: [],
    },
    totalQuestionsAnswered: { type: Number, default: 0 },
    correctAnswersCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model("LearnerProfile", learnerProfileSchema);

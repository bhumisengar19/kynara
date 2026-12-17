import mongoose from "mongoose";

const evalCaseResultSchema = new mongoose.Schema(
  {
    caseId: String,
    category: String,
    difficulty: String,
    question: String,
    baselinePassed: Boolean,
    ragPassed: Boolean,
    baselineLatencyMs: Number,
    ragLatencyMs: Number,
    retrievalScore: Number,
    citationsCount: Number,
    toolCallsExecuted: Number,
    toolCallsSucceeded: Number,
    baselineHallucinated: Boolean,
    ragHallucinated: Boolean,
    baselineRubric: {
      correctness: Number,
      relevance: Number,
      faithfulness: Number,
      grounding: Number,
      overall: Number,
    },
    ragRubric: {
      correctness: Number,
      relevance: Number,
      faithfulness: Number,
      grounding: Number,
      overall: Number,
    },
    error: String,
  },
  { _id: false }
);

const evaluationRunSchema = new mongoose.Schema(
  {
    runBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    totalCases: { type: Number, required: true },
    baselineAccuracy: { type: Number, required: true },
    ragAccuracy: { type: Number, required: true },
    baselineAvgRubric: { type: Number, default: 0 },
    ragAvgRubric: { type: Number, default: 0 },
    baselineAvgLatencyMs: { type: Number, required: true },
    ragAvgLatencyMs: { type: Number, required: true },
    avgRetrievalScore: { type: Number, required: true },
    citationRate: { type: Number, required: true },
    baselineHallucinationRate: { type: Number, required: true },
    ragHallucinationRate: { type: Number, required: true },
    toolCallingSuccessRate: { type: Number, required: true },
    successfulRequests: { type: Number, required: true },
    failedRequests: { type: Number, required: true },
    caseResults: [evalCaseResultSchema],
  },
  { timestamps: true }
);

export default mongoose.model("EvaluationRun", evaluationRunSchema);

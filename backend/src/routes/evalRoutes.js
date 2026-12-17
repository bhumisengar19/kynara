import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { evalLimiter } from "../middleware/rateLimiter.js";
import EvaluationRun from "../models/EvaluationRun.js";
import { runFullEvaluation } from "../services/evalService.js";

const router = express.Router();

router.get("/latest", protect, async (req, res) => {
  try {
    const latest = await EvaluationRun.findOne().sort({ createdAt: -1 }).lean();
    res.json({ latest: latest || null });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch evaluation results" });
  }
});

router.post("/run", protect, evalLimiter, async (req, res) => {
  try {
    const run = await runFullEvaluation(req.user._id);
    res.status(201).json(run);
  } catch (error) {
    console.error("EVAL RUN ERROR:", error);
    res.status(500).json({ message: error.message || "Evaluation run failed" });
  }
});

export default router;

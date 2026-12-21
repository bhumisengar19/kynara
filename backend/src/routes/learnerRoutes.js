import express from "express";
import { protect, authorizeRole } from "../middleware/authMiddleware.js";
import { limiter } from "../middleware/rateLimiter.js";
import {
  getLearnerProfile,
  recordPracticeEvent,
  getAdaptiveQuiz,
  searchKnowledge,
  reindexKnowledge,
  exportLearnerData,
  clearLearnerHistory,
  tutorExplain,
  tutorEvaluate,
} from "../controllers/learnerController.js";

const router = express.Router();

router.get("/profile", protect, getLearnerProfile);
router.post("/practice-event", protect, limiter, recordPracticeEvent);
router.get("/quiz", protect, getAdaptiveQuiz);
router.post("/tutor/explain", protect, limiter, tutorExplain);
router.post("/tutor/evaluate", protect, limiter, tutorEvaluate);
router.get("/knowledge/search", protect, searchKnowledge);
router.post("/knowledge/reindex", protect, authorizeRole("admin"), reindexKnowledge);
router.get("/export", protect, exportLearnerData);
router.delete("/history", protect, clearLearnerHistory);

export default router;

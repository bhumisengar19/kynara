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
} from "../controllers/learnerController.js";

const router = express.Router();

router.get("/profile", protect, getLearnerProfile);
router.post("/practice-event", protect, limiter, recordPracticeEvent);
router.get("/quiz", protect, getAdaptiveQuiz);
router.get("/knowledge/search", protect, searchKnowledge);
router.post("/knowledge/reindex", protect, authorizeRole("admin"), reindexKnowledge);
router.get("/export", protect, exportLearnerData);
router.delete("/history", protect, clearLearnerHistory);

export default router;

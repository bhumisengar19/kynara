import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock("../api/axios", () => ({
  default: {
    get: (...args) => mockGet(...args),
    post: (...args) => mockPost(...args),
    delete: vi.fn(),
  },
}));

vi.mock("../context/ThemeContext", () => ({
  useTheme: () => ({ theme: "dark" }),
}));

import LearningHubPage from "../pages/LearningHubPage";

describe("LearningHubPage Profile, Adaptive Quiz & Evaluation Dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders loading state, learner stats, adaptive quiz interaction, and evaluation metrics", async () => {
    mockGet.mockImplementation(async (url) => {
      if (url === "/learner/profile") {
        return {
          data: {
            xp: 120,
            streak: 3,
            level: "Beginner",
            recommendedDifficulty: "beginner",
            completedToday: 2,
            dailyGoal: 5,
            accuracyRate: 80,
            topWeakTopics: [{ topic: "tenses", mistakes: 4 }],
            recommendations: [{ topic: "tenses", reason: "Review Present Perfect vs Past Simple." }],
            recentMistakes: [],
          },
        };
      }
      if (url === "/learner/quiz") {
        return {
          data: {
            targetTopic: "tenses",
            targetDifficulty: "beginner",
            questions: [
              {
                id: "q1",
                topic: "tenses",
                question: "Choose: I ___ him yesterday.",
                options: ["saw", "have seen"],
                correctAnswer: "saw",
                explanation: "Finished time requires Past Simple.",
              },
            ],
          },
        };
      }
      if (url === "/eval/latest") {
        return {
          data: {
            latest: {
              baselineAccuracy: 80,
              ragAccuracy: 90,
              baselineAvgRubric: 4.9,
              ragAvgRubric: 5,
              baselineAvgLatencyMs: 4139,
              ragAvgLatencyMs: 5148,
              baselineHallucinationRate: 0,
              ragHallucinationRate: 0,
              citationRate: 100,
              avgRetrievalScore: 0.766,
              toolCallingSuccessRate: 100,
              successfulRequests: 20,
              failedRequests: 0,
              caseResults: [],
            },
          },
        };
      }
      return { data: {} };
    });

    mockPost.mockResolvedValue({ data: { duplicate: false, xp: 140, streak: 3 } });

    render(<LearningHubPage />);

    expect(screen.getByText(/Loading AI Learning & Evaluation Hub/i)).toBeInTheDocument();

    expect(await screen.findByText(/120 XP/i)).toBeInTheDocument();
    expect(screen.getByText(/3 Days/i)).toBeInTheDocument();
    expect(screen.getAllByText(/80%/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Rubric: 4.9\/5 → 5\/5/i)).toBeInTheDocument();

    // Answer adaptive quiz question
    fireEvent.click(screen.getByRole("button", { name: "saw" }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        "/learner/practice-event",
        expect.objectContaining({ xpDelta: 20, isCorrect: true })
      );
    });
    expect(screen.getByText(/Correct! \+20 XP/i)).toBeInTheDocument();

    // Adaptive AI Tutor interaction
    mockPost.mockResolvedValueOnce({
      data: {
        topic: "tenses",
        difficulty: "beginner",
        groundingStatus: "grounded",
        retrievedFacts: ["Use Past Simple for finished time markers."],
        generatedExplanation: "Use saw instead of have seen with yesterday.",
        citations: [{ source: "Kynara Grammar Guide: Unit 2 - Tense Aspect", score: 0.84 }],
        mcq: {
          question: "Which is right?",
          options: ["I saw him.", "I seen him."],
          correctAnswer: "I saw him.",
        },
        flashcards: [{ front: "Yesterday tense", back: "Past Simple" }],
      },
    });

    const tutorInput = screen.getByPlaceholderText(/Ask a grammar or English question/i);
    fireEvent.change(tutorInput, { target: { value: "Explain Past Simple" } });
    fireEvent.click(screen.getByRole("button", { name: /Ask Adaptive Tutor/i }));

    expect(await screen.findByText(/Use saw instead of have seen with yesterday\./i)).toBeInTheDocument();
    expect(screen.getByText(/Use Past Simple for finished time markers\./i)).toBeInTheDocument();
    expect(screen.getByText(/Kynara Grammar Guide: Unit 2 - Tense Aspect \(84%\)/i)).toBeInTheDocument();
  });
});

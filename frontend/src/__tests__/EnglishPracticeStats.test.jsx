import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock("../api/axios", () => ({
  default: {
    get: (...args) => mockGet(...args),
    post: (...args) => mockPost(...args),
  },
}));

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: { name: "Bhumi" } }),
}));

vi.mock("../context/ThemeContext", () => ({
  useTheme: () => ({ theme: "dark" }),
}));

vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }) => <div data-testid="three-canvas">{children}</div>,
}));

vi.mock("@react-three/drei", () => ({
  Environment: () => null,
  ContactShadows: () => null,
  PerspectiveCamera: () => null,
}));

vi.mock("../components/FloatingAvatar", () => ({
  AvatarModel: () => null,
}));

vi.mock("../components/ThemeToggle", () => ({
  default: () => <button type="button">Theme</button>,
}));

vi.mock("canvas-confetti", () => ({
  default: vi.fn(),
}));

import EnglishPracticePage from "../pages/EnglishPracticePage";

describe("EnglishPracticePage Backend Profile Sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("hydrates XP and streak from /learner/profile on mount", async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        xp: 350,
        streak: 7,
        level: "Intermediate",
        completedToday: 3,
        dailyGoal: 5,
        accuracyRate: 88,
        recentMistakes: [],
      },
    });

    render(
      <MemoryRouter>
        <EnglishPracticePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(mockGet).toHaveBeenCalledWith("/learner/profile");
    });

    expect(await screen.findByText(/350/i)).toBeInTheDocument();
  });
});

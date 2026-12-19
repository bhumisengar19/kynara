import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock("../api/axios", () => ({
  default: {
    get: (...args) => mockGet(...args),
    post: (...args) => mockPost(...args),
  },
}));

vi.mock("../context/ChatContext", () => ({
  useChatContext: () => ({ setChats: vi.fn(), createChat: vi.fn() }),
}));

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: { name: "Bhumi" }, logout: vi.fn() }),
}));

vi.mock("../context/ThemeContext", () => ({
  useTheme: () => ({ theme: "dark", toggleTheme: vi.fn() }),
}));

vi.mock("../components/BotScene", () => ({
  BotScene: () => <div data-testid="bot-scene" />,
}));

vi.mock("../components/AvatarPanel", () => ({
  default: () => <div data-testid="avatar-panel" />,
}));

vi.mock("../components/ThemeToggle", () => ({
  default: () => <button type="button">Theme</button>,
}));

import ChatPage from "../pages/ChatPage";

describe("ChatPage Citations, Fallback & Error States", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders chat history, source citation pills, RAG fallback notice, and error handling", async () => {
    mockGet.mockResolvedValueOnce({
      data: [
        { role: "assistant", content: "Hello! How can I help?" },
        {
          role: "assistant",
          content: "Mustn't means prohibition.",
          citations: [{ source: "Kynara Grammar Guide: Unit 7 - Modal Verbs", topic: "modals", score: 0.85 }],
          ragFallback: false,
        },
      ],
    });

    render(
      <MemoryRouter initialEntries={["/c/chat123"]}>
        <Routes>
          <Route path="/c/:id" element={<ChatPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Mustn't means prohibition\./i)).toBeInTheDocument();
    expect(screen.getByText(/Kynara Grammar Guide: Unit 7 - Modal Verbs \(85%\)/i)).toBeInTheDocument();

    // Send message with fallback response
    mockPost.mockResolvedValueOnce({
      data: {
        reply: "This is outside verified references.",
        citations: [],
        ragMeta: { usedFallback: true },
      },
    });

    const input = screen.getByPlaceholderText(/Message Kynara\.\.\./i);
    fireEvent.change(input, { target: { value: "Tell me about quantum subjunctive" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter", charCode: 13 });

    expect(await screen.findByText(/This is outside verified references\./i)).toBeInTheDocument();
    expect(screen.getByText(/General AI response — no matching Kynara reference found\./i)).toBeInTheDocument();

    // Send message when API fails -> renders error banner
    mockPost.mockRejectedValueOnce({ response: { data: { message: "Gemini service down" } } });
    fireEvent.change(input, { target: { value: "Trigger error" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter", charCode: 13 });

    await waitFor(() => {
      expect(screen.getByText(/Gemini service down/i)).toBeInTheDocument();
    });
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

const mockLogin = vi.fn(async () => ({ success: true }));
const mockRegister = vi.fn(async () => ({ success: true }));

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ login: mockLogin, register: mockRegister }),
}));

vi.mock("../context/ThemeContext", () => ({
  useTheme: () => ({ theme: "dark", toggleTheme: vi.fn() }),
}));

vi.mock("../components/Background3D", () => ({
  default: () => <div data-testid="bg-3d" />,
}));

vi.mock("../components/ThemeToggle", () => ({
  default: () => <button type="button">Theme</button>,
}));

const mockPut = vi.fn();
vi.mock("../api/axios", () => ({
  default: {
    put: (...args) => mockPut(...args),
  },
}));

import Login from "../Login";
import ResetPasswordPage from "../pages/ResetPasswordPage";

describe("Login, Registration & ResetPasswordPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.alert = vi.fn();
  });

  it("shows live strong-password checklist in registration mode and blocks weak passwords", async () => {
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByText(/Initialize Registration/i));
    expect(screen.getByText(/8\+ characters/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Identify Yourself \(Full Name\)/i), { target: { value: "Bhumi" } });
    fireEvent.change(screen.getByPlaceholderText(/Communication Channel \(Email\)/i), { target: { value: "b@example.com" } });
    fireEvent.change(screen.getByPlaceholderText(/Secure Access Code \(Password\)/i), { target: { value: "weak" } });

    const submitBtn = screen.getByRole("button", { name: /Initiate Core/i });
    const form = submitBtn.closest("form");
    fireEvent.submit(form);

    expect(window.alert).toHaveBeenCalledWith(expect.stringMatching(/strong password/i));
    expect(mockRegister).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText(/Secure Access Code \(Password\)/i), { target: { value: "StrongPass1!" } });
    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalledWith("Bhumi", "b@example.com", "StrongPass1!", "");
    });
  });

  it("validates password match, handles expired token error, and succeeds on ResetPasswordPage", async () => {
    mockPut.mockRejectedValueOnce({ response: { data: { message: "Invalid or expired reset token" } } });

    render(
      <MemoryRouter initialEntries={["/reset-password/tok123"]}>
        <Routes>
          <Route path="/reset-password/:resetToken" element={<ResetPasswordPage />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/New Password/i), { target: { value: "StrongPass1!" } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: "Different1!" } });
    fireEvent.click(screen.getByRole("button", { name: /Reset Password/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/do not match/i);

    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: "StrongPass1!" } });
    fireEvent.click(screen.getByRole("button", { name: /Reset Password/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Invalid or expired reset token/i);

    mockPut.mockResolvedValueOnce({ data: { success: true } });
    fireEvent.click(screen.getByRole("button", { name: /Reset Password/i }));
    expect(await screen.findByText(/Password updated successfully!/i)).toBeInTheDocument();
  });
});

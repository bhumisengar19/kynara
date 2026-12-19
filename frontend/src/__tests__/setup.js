import "@testing-library/jest-dom";
import { vi } from "vitest";

// Mock scrollIntoView & speechSynthesis for jsdom
window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.speechSynthesis = {
  getVoices: vi.fn(() => []),
  speak: vi.fn(),
  cancel: vi.fn(),
  onvoiceschanged: null,
};
window.SpeechSynthesisUtterance = vi.fn();

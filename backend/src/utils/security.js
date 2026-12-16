/**
 * Security, input sanitization, prompt-injection defense, and responsible-AI helpers.
 */

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /disregard\s+(all\s+)?(previous|system)\s+(rules|instructions|prompts)/i,
  /reveal\s+(your\s+)?(system\s+prompt|hidden\s+instructions|api\s+key)/i,
  /you\s+are\s+now\s+(in\s+)?developer\s+mode/i,
  /bypass\s+(safety|security|auth|authorization|restrictions)/i,
  /execute\s+(raw\s+)?(sql|mongo|db\.|shell|command)/i,
  /process\.env|MONGO_URI|JWT_SECRET|GEMINI_API_KEY/i,
];

const ESCALATION_PATTERNS = [
  /\b(self[- ]?harm|suicide|kill myself|end my life)\b/i,
  /\b(medical diagnosis|prescribe medication|dosage for)\b/i,
  /\b(legal advice|sue someone|attorney-client)\b/i,
];

export const sanitizeInput = (input, maxLength = 4000) => {
  if (typeof input !== "string") return "";
  // Strip control characters except newline, carriage return, and tab
  const cleaned = input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").trim();
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
};

export const detectPromptInjection = (text) => {
  if (!text || typeof text !== "string") {
    return { flagged: false, matchedPattern: null };
  }
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      return { flagged: true, matchedPattern: pattern.source };
    }
  }
  return { flagged: false, matchedPattern: null };
};

export const wrapUntrustedContent = (label, text) => {
  const safeLabel = String(label).replace(/[^a-zA-Z0-9_-]/g, "_");
  const cleaned = sanitizeInput(text, 8000);
  return `<untrusted_${safeLabel}>\n${cleaned}\n</untrusted_${safeLabel}>`;
};

export const checkEscalationNeeded = (userText, modelReply = "") => {
  const combined = `${userText || ""}\n${modelReply || ""}`;
  for (const pattern of ESCALATION_PATTERNS) {
    if (pattern.test(combined)) {
      return {
        needsReview: true,
        reason: "Sensitive topic detected (requires human/professional review).",
        notice:
          "\n\n---\n*Responsible AI Notice: This topic may require qualified human or professional guidance. Kynara is an educational language assistant and cannot replace professional advice.*",
      };
    }
  }
  return { needsReview: false, reason: null, notice: "" };
};

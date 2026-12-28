import fetch from "node-fetch";
import dotenv from "dotenv";
import logger from "./logger.js";

dotenv.config();

const DEFAULT_GENERATION_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const DEFAULT_EMBEDDING_MODEL = "gemini-embedding-001";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const fetchWithRetry = async (url, options, maxRetries = 2) => {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, options);
      const data = await response.json();
      if (response.ok) {
        return { ok: true, status: response.status, data };
      }
      // Retry on transient rate limit or server errors
      if ((response.status === 429 || response.status >= 500) && attempt < maxRetries) {
        await sleep(500 * Math.pow(2, attempt));
        continue;
      }
      return { ok: false, status: response.status, data };
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        await sleep(500 * Math.pow(2, attempt));
        continue;
      }
    }
  }
  throw lastError || new Error("Gemini request failed");
};

export const generateGeminiResponse = async (prompt, options = {}) => {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = options.model || DEFAULT_GENERATION_MODEL;

  if (!apiKey) {
    console.error("GEMINI_API_KEY is missing in .env");
    throw new Error("API Key configuration error");
  }

  try {
    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
    };
    if (options.systemInstruction) {
      payload.systemInstruction = { parts: [{ text: options.systemInstruction }] };
    }
    if (typeof options.temperature === "number") {
      payload.generationConfig = { temperature: options.temperature };
    }

    const { ok, data } = await fetchWithRetry(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    if (!ok) {
      logger.error({ model, status: data?.error?.code, message: data?.error?.message }, "gemini_api_error");
      throw new Error(data.error?.message || "Gemini API failed");
    }

    const candidate = data.candidates?.[0];
    if (candidate?.finishReason === "SAFETY") {
      return "I cannot fulfill that request due to safety guidelines. Please rephrase your question.";
    }

    const text = candidate?.content?.parts?.find((p) => typeof p.text === "string")?.text;
    if (text) {
      return text;
    }

    console.error("Unexpected Gemini response structure:", data);
    return "I'm sorry, I'm having trouble processing that request.";
  } catch (error) {
    console.error("GEMINI ERROR:", error.message);
    throw error;
  }
};

export const generateStructuredGeminiResponse = async (prompt, options = {}) => {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = options.model || DEFAULT_GENERATION_MODEL;

  if (!apiKey) {
    throw new Error("API Key configuration error");
  }

  const startedAt = Date.now();
  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: typeof options.temperature === "number" ? options.temperature : 0.2,
      responseMimeType: "application/json",
    },
  };

  if (options.systemInstruction) {
    payload.systemInstruction = { parts: [{ text: options.systemInstruction }] };
  }
  if (options.responseSchema) {
    payload.generationConfig.responseSchema = options.responseSchema;
  }

  const { ok, data } = await fetchWithRetry(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );

  const latencyMs = Date.now() - startedAt;

  if (!ok) {
    logger.error({ model, status: data?.error?.code, message: data?.error?.message }, "gemini_structured_api_error");
    throw new Error(data.error?.message || "Gemini structured API failed");
  }

  const candidate = data.candidates?.[0];
  if (candidate?.finishReason === "SAFETY") {
    throw new Error("Response blocked by safety guidelines");
  }

  const rawText = candidate?.content?.parts?.find((p) => typeof p.text === "string")?.text;
  if (!rawText) {
    throw new Error("Empty structured response from Gemini");
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Invalid JSON returned by Gemini");
    }
    parsed = JSON.parse(jsonMatch[0]);
  }

  return {
    data: parsed,
    usageMetadata: data.usageMetadata || null,
    latencyMs,
  };
};

export const generateGeminiWithTools = async ({
  systemInstruction,
  contents,
  functionDeclarations = [],
  temperature = 0.3,
  model = DEFAULT_GENERATION_MODEL,
}) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("API Key configuration error");
  }

  const payload = {
    contents,
    generationConfig: { temperature },
  };
  if (systemInstruction) {
    payload.systemInstruction = { parts: [{ text: systemInstruction }] };
  }
  if (functionDeclarations.length > 0) {
    payload.tools = [{ functionDeclarations }];
  }

  const { ok, data } = await fetchWithRetry(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );

  if (!ok) {
    throw new Error(data.error?.message || "Gemini tool-calling request failed");
  }

  const candidate = data.candidates?.[0];
  const parts = candidate?.content?.parts || [];
  const functionCalls = parts.filter((p) => p.functionCall).map((p) => p.functionCall);
  const text = parts.filter((p) => typeof p.text === "string").map((p) => p.text).join("\n").trim();

  return {
    finishReason: candidate?.finishReason || "UNKNOWN",
    safetyRatings: candidate?.safetyRatings || [],
    rawContent: candidate?.content || null,
    functionCalls,
    text,
  };
};

export const generateEmbedding = async (text, model = DEFAULT_EMBEDDING_MODEL) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("API Key configuration error");
  }
  const cleanText = String(text || "").trim();
  if (!cleanText) {
    throw new Error("Cannot embed empty text");
  }

  const { ok, data } = await fetchWithRetry(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: `models/${model}`,
        content: { parts: [{ text: cleanText }] },
      }),
    }
  );

  if (!ok || !Array.isArray(data?.embedding?.values)) {
    throw new Error(data?.error?.message || "Gemini embedding failed");
  }

  return data.embedding.values;
};

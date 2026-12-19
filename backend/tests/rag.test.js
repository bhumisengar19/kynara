import { describe, it, expect, vi, beforeEach } from "vitest";
import crypto from "crypto";

const chunkStore = [];

vi.mock("../src/models/KnowledgeChunk.js", () => ({
  default: {
    countDocuments: vi.fn(async () => chunkStore.length),
    findOne: vi.fn(({ docId, chunkIndex }) => ({
      select: vi.fn(async () => {
        const found = chunkStore.find((c) => c.docId === docId && c.chunkIndex === chunkIndex);
        return found ? { contentHash: found.contentHash } : null;
      }),
    })),
    findOneAndUpdate: vi.fn(async ({ docId, chunkIndex }, update) => {
      const idx = chunkStore.findIndex((c) => c.docId === docId && c.chunkIndex === chunkIndex);
      if (idx >= 0) chunkStore[idx] = update;
      else chunkStore.push(update);
      return update;
    }),
    find: vi.fn((filter = {}) => ({
      lean: vi.fn(async () =>
        filter.topic ? chunkStore.filter((c) => c.topic === filter.topic) : [...chunkStore]
      ),
    })),
  },
}));

vi.mock("../src/utils/gemini.js", () => ({
  generateEmbedding: vi.fn(async (text) => {
    // Deterministic mock embedding based on topic keywords
    const lower = text.toLowerCase();
    if (lower.includes("mustn") || lower.includes("don't have to") || lower.includes("modal")) {
      return [1, 0, 0];
    }
    if (lower.includes("quantum") || lower.includes("zorgon")) {
      return [0, 0, 1];
    }
    return [0, 1, 0];
  }),
}));

import {
  chunkText,
  cosineSimilarity,
  indexKnowledgeBase,
  retrieveRelevantChunks,
  formatCitations,
} from "../src/services/ragService.js";
import { KNOWLEDGE_BASE_DOCS } from "../src/data/knowledgeBase.js";

describe("RAG Pipeline & Vector Search", () => {
  beforeEach(() => {
    chunkStore.length = 0;
    vi.clearAllMocks();
  });

  it("chunks long text with sentence boundaries and overlap", () => {
    const sample = Array.from({ length: 12 }, (_, i) => `Sentence number ${i + 1} explains an important grammar rule.`).join(" ");
    const chunks = chunkText(sample, { chunkSize: 180, overlap: 40 });
    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks[0].length).toBeLessThanOrEqual(180);
  });

  it("calculates cosine similarity accurately", () => {
    expect(cosineSimilarity([1, 0, 0], [1, 0, 0])).toBeCloseTo(1, 5);
    expect(cosineSimilarity([1, 0, 0], [0, 1, 0])).toBeCloseTo(0, 5);
    expect(cosineSimilarity([], [])).toBe(0);
  });

  it("indexes knowledge base and skips unchanged duplicate chunks via SHA-256", async () => {
    const first = await indexKnowledgeBase();
    expect(first.totalDocs).toBe(KNOWLEDGE_BASE_DOCS.length);
    expect(first.indexedCount).toBeGreaterThan(0);
    expect(first.skippedCount).toBe(0);

    const second = await indexKnowledgeBase();
    expect(second.indexedCount).toBe(0);
    expect(second.skippedCount).toBe(first.indexedCount);
  });

  it("retrieves relevant chunks above threshold, formats citations, and triggers fallback on miss", async () => {
    await indexKnowledgeBase();

    const hit = await retrieveRelevantChunks("difference between mustn't and don't have to", { minScore: 0.65 });
    expect(hit.usedFallback).toBe(false);
    expect(hit.chunks.length).toBeGreaterThan(0);
    expect(hit.topScore).toBeGreaterThanOrEqual(0.65);

    const citations = formatCitations(hit.chunks);
    expect(citations.length).toBeGreaterThan(0);
    expect(citations[0].source).toBeTruthy();

    const miss = await retrieveRelevantChunks("Quantum Zorgon rule 99", { minScore: 0.65 });
    expect(miss.usedFallback).toBe(true);
    expect(miss.chunks).toHaveLength(0);
  });
});

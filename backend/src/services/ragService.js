import crypto from "crypto";
import KnowledgeChunk from "../models/KnowledgeChunk.js";
import { KNOWLEDGE_BASE_DOCS } from "../data/knowledgeBase.js";
import { generateEmbedding } from "../utils/gemini.js";
import logger from "../utils/logger.js";

const queryEmbeddingCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

export const chunkText = (text, { chunkSize = 420, overlap = 80 } = {}) => {
  const normalized = String(text || "").replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  if (normalized.length <= chunkSize) return [normalized];

  const sentences = normalized.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [normalized];
  const chunks = [];
  let current = "";

  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;

    if ((current + " " + trimmed).trim().length <= chunkSize) {
      current = (current + " " + trimmed).trim();
    } else {
      if (current) {
        chunks.push(current);
      }
      if (trimmed.length > chunkSize) {
        // Split very long sentence with overlap
        let start = 0;
        while (start < trimmed.length) {
          chunks.push(trimmed.slice(start, start + chunkSize).trim());
          start += chunkSize - overlap;
        }
        current = "";
      } else {
        const overlapTail = current.slice(-overlap).trim();
        current = overlapTail ? `${overlapTail} ${trimmed}`.trim() : trimmed;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
};

export const cosineSimilarity = (a, b) => {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
};

const getCachedQueryEmbedding = async (query) => {
  const key = query.toLowerCase().trim();
  const cached = queryEmbeddingCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.vector;
  }
  const vector = await generateEmbedding(query);
  queryEmbeddingCache.set(key, { vector, ts: Date.now() });
  return vector;
};

let indexingPromise = null;

export const indexKnowledgeBase = async () => {
  if (indexingPromise) return indexingPromise;

  indexingPromise = (async () => {
    let indexedCount = 0;
    let skippedCount = 0;

    for (const doc of KNOWLEDGE_BASE_DOCS) {
      const chunks = chunkText(doc.content, { chunkSize: 420, overlap: 80 });
      for (let i = 0; i < chunks.length; i++) {
        const content = chunks[i];
        const contentHash = crypto.createHash("sha256").update(content).digest("hex");

        const existing = await KnowledgeChunk.findOne({ docId: doc.docId, chunkIndex: i }).select("contentHash");
        if (existing && existing.contentHash === contentHash) {
          skippedCount++;
          continue;
        }

        const textToEmbed = `${doc.title} (${doc.topic}, ${doc.level}): ${content}`;
        const embedding = await generateEmbedding(textToEmbed);

        await KnowledgeChunk.findOneAndUpdate(
          { docId: doc.docId, chunkIndex: i },
          {
            docId: doc.docId,
            title: doc.title,
            topic: doc.topic,
            category: doc.category,
            level: doc.level,
            source: doc.source,
            chunkIndex: i,
            content,
            contentHash,
            embedding,
          },
          { upsert: true, new: true }
        );
        indexedCount++;
      }
    }

    console.log(`[RAG] Knowledge base ready (indexed: ${indexedCount}, cached/unchanged: ${skippedCount})`);
    return { indexedCount, skippedCount, totalDocs: KNOWLEDGE_BASE_DOCS.length };
  })();

  try {
    return await indexingPromise;
  } finally {
    indexingPromise = null;
  }
};

export const ensureKnowledgeBaseIndexed = async () => {
  const count = await KnowledgeChunk.countDocuments();
  if (count === 0) {
    return await indexKnowledgeBase();
  }
  return { indexedCount: 0, skippedCount: count, totalDocs: KNOWLEDGE_BASE_DOCS.length };
};

export const retrieveRelevantChunks = async (query, { topK = 4, minScore = 0.65, topic = null } = {}) => {
  const cleanQuery = String(query || "").trim();
  if (!cleanQuery) {
    return { chunks: [], topScore: 0, usedFallback: true };
  }

  await ensureKnowledgeBaseIndexed();

  const filter = topic ? { topic } : {};
  const allChunks = await KnowledgeChunk.find(filter).lean();
  if (allChunks.length === 0) {
    return { chunks: [], topScore: 0, usedFallback: true };
  }

  const queryVector = await getCachedQueryEmbedding(cleanQuery);
  const queryTerms = cleanQuery
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3);

  const scored = allChunks
    .map((chunk) => {
      const semanticScore = cosineSimilarity(queryVector, chunk.embedding);
      // Small lexical boost when query explicitly mentions the topic or title words
      const haystack = `${chunk.title} ${chunk.topic} ${chunk.content}`.toLowerCase();
      const keywordHits = queryTerms.filter((t) => haystack.includes(t)).length;
      const keywordBoost = Math.min(0.05, keywordHits * 0.01);
      const score = Number((semanticScore + keywordBoost).toFixed(4));
      return {
        docId: chunk.docId,
        title: chunk.title,
        topic: chunk.topic,
        category: chunk.category,
        level: chunk.level,
        source: chunk.source,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        score,
        semanticScore: Number(semanticScore.toFixed(4)),
      };
    })
    .filter((item) => item.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  const topScore = scored.length > 0 ? scored[0].score : 0;
  return {
    chunks: scored,
    topScore,
    usedFallback: scored.length === 0,
  };
};

export const formatCitations = (chunks) => {
  const uniqueSources = [];
  const seen = new Set();
  for (const c of chunks) {
    if (!seen.has(c.source)) {
      seen.add(c.source);
      uniqueSources.push({ title: c.title, source: c.source, topic: c.topic, score: c.score });
    }
  }
  return uniqueSources;
};

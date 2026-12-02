/**
 * Story Bank retrieval — the no-LLM matcher over a bank of saved stories.
 *
 * `findClosest` filters by intensity first, then picks the highest cosine
 * similarity, and attaches a human note explaining any approximation. It refuses
 * to compare across different `embedding_model` values (plan-review finding 2):
 * a row stamped with a different model is ineligible, not scored with a
 * meaningless number.
 *
 * `embedText` calls the server `/api/embed` route (the real runtime embedder).
 * When embedding is unavailable the UI falls back to `keywordOverlap` (see
 * `keywordMatch`), never to an empty state.
 *
 * NO story-writing model is used here. The only model call this module can make
 * is `/api/embed`.
 */

import type { Timeline, Intensity } from '../shared/timeline';
import { EMBEDDING_MODEL, EMBEDDING_DIM } from '../shared/embedding';

/** One stored/seed story row. Carries its own embedding + the model that made it. */
export interface BankEntry {
  id: string;
  journal_entry: string;
  intensity: Intensity;
  embedding: number[];
  embedding_model: string;
  timeline: Timeline;
  source: 'seed' | 'live';
}

/**
 * Below this cosine the match is returned but marked "not written for your
 * entry". A named constant, not scattered. Starts at 0.5 (brief).
 */
export const SIMILARITY_THRESHOLD = 0.5 as const;

/** The result of a retrieval: the chosen story, its score, and why (if approximate). */
export interface BankMatch {
  timeline: Timeline;
  /** The row's own intensity (may differ from the requested one). */
  matchedIntensity: Intensity;
  similarity: number;
  source: 'seed' | 'live';
  /** In-theme note shown under the Story Bank badge, or undefined when exact enough. */
  note?: string;
}

/**
 * Cosine similarity of two equal-length vectors. Returns 0 for a zero vector or
 * a length mismatch (a mismatch means the vectors are not comparable).
 */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/** The best (highest-cosine) eligible row in a list, or undefined if none. */
function bestOf(
  queryEmbedding: readonly number[],
  rows: readonly BankEntry[],
): { row: BankEntry; similarity: number } | undefined {
  let best: { row: BankEntry; similarity: number } | undefined;
  for (const row of rows) {
    // Refuse cross-model compares: an ineligible row, never a bogus score.
    if (row.embedding_model !== EMBEDDING_MODEL) continue;
    const similarity = cosineSimilarity(queryEmbedding, row.embedding);
    if (!best || similarity > best.similarity) best = { row, similarity };
  }
  return best;
}

/**
 * Pick the closest saved story for an embedded entry at a requested intensity.
 *
 * Rules (plan-review finding 3):
 *   1. Filter to rows at `intensity`; pick highest cosine.
 *   2. If none at that intensity, use the nearest intensity and note
 *      "closest saved story at level N".
 *   3. If the best cosine is below `SIMILARITY_THRESHOLD`, still return it but
 *      note "closest saved story, not written for your entry."
 *   4. Rows whose `embedding_model` differs from the pinned model are ineligible.
 *
 * Returns undefined only when the bank has NO eligible row at all (the caller
 * then uses keyword overlap, and ultimately always has a seed story to show).
 */
export function findClosest(
  queryEmbedding: readonly number[],
  intensity: Intensity,
  bank: readonly BankEntry[],
): BankMatch | undefined {
  const atIntensity = bank.filter((r) => r.intensity === intensity);
  const exact = bestOf(queryEmbedding, atIntensity);

  if (exact) {
    return {
      timeline: exact.row.timeline,
      matchedIntensity: exact.row.intensity,
      similarity: exact.similarity,
      source: exact.row.source,
      note:
        exact.similarity < SIMILARITY_THRESHOLD
          ? 'the closest saved story — not written for your entry.'
          : undefined,
    };
  }

  // No eligible row at this intensity: fall to the nearest intensity that has one.
  const nearest = bestOf(queryEmbedding, bank);
  if (!nearest) return undefined;
  return {
    timeline: nearest.row.timeline,
    matchedIntensity: nearest.row.intensity,
    similarity: nearest.similarity,
    source: nearest.row.source,
    note: `the closest saved story at level ${nearest.row.intensity}.`,
  };
}

/**
 * Keyword-overlap fallback when `/api/embed` is unavailable. Jaccard overlap of
 * word tokens, intensity-filtered like `findClosest`, so there is always a
 * story to return (never an empty state). Not as good as cosine — marked so.
 */
export function keywordMatch(
  entry: string,
  intensity: Intensity,
  bank: readonly BankEntry[],
): BankMatch | undefined {
  if (bank.length === 0) return undefined;
  const tokens = (s: string): Set<string> => new Set(s.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  const q = tokens(entry);
  const overlap = (row: BankEntry): number => {
    if (q.size === 0) return 0;
    const r = tokens(row.journal_entry);
    let shared = 0;
    for (const t of q) if (r.has(t)) shared++;
    const union = new Set([...q, ...r]).size;
    return union === 0 ? 0 : shared / union;
  };

  const pickFrom = (rows: readonly BankEntry[]): { row: BankEntry; score: number } | undefined => {
    let best: { row: BankEntry; score: number } | undefined;
    for (const row of rows) {
      const score = overlap(row);
      if (!best || score > best.score) best = { row, score };
    }
    return best;
  };

  const atIntensity = bank.filter((r) => r.intensity === intensity);
  const chosen = pickFrom(atIntensity.length > 0 ? atIntensity : bank);
  if (!chosen) return undefined;
  return {
    timeline: chosen.row.timeline,
    matchedIntensity: chosen.row.intensity,
    similarity: chosen.score,
    source: chosen.row.source,
    note: 'the closest saved story (approximate match).',
  };
}

/**
 * Embed the user's text via the server `/api/embed` route (the real runtime
 * embedder; key stays server-side). Throws on any failure so the caller can
 * fall back to keyword overlap. Validates the returned vector length so a
 * misconfigured route cannot silently corrupt cosine.
 */
export async function embedText(text: string, opts: { signal?: AbortSignal } = {}): Promise<number[]> {
  const res = await fetch('/api/embed', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
    signal: opts.signal,
  });
  if (!res.ok) throw new Error(`embed request failed: ${res.status}`);
  const data: unknown = await res.json();
  const embedding = (data as { embedding?: unknown }).embedding;
  if (!Array.isArray(embedding) || embedding.length !== EMBEDDING_DIM) {
    throw new Error('embed response malformed: wrong vector length');
  }
  return embedding as number[];
}

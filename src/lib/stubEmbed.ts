/**
 * Deterministic local embedder — a pure-TS hashing bag-of-words vectoriser.
 *
 * Same text → same vector of length `EMBEDDING_DIM`, with no network and no key.
 * This is what makes Story Bank v1 fully testable in CI with NO API key: the
 * committed seed bank is embedded with THIS function, and offline cosine over
 * those vectors is meaningful because query text is embedded the same way.
 *
 * `/api/embed` is the REAL runtime embedder (OpenAI) when a key is present; when
 * it is absent or fails, the client falls back to a keyword-overlap match (not
 * this embedder — see storyBank.ts). The seed embeddings and this function are
 * stamped `EMBEDDING_MODEL = 'stub-hash-v1'`; when the real model regenerates the
 * bank it is stamped with its own id and these stub vectors become ineligible.
 *
 * Method: lowercase, split into word tokens, hash each token to a bucket in
 * [0, EMBEDDING_DIM), accumulate a signed count (a second hash gives the sign so
 * the space is used in both directions), then L2-normalise. This is a classic
 * "hashing trick" / signed random projection — cheap, deterministic, and gives
 * cosine that rises with shared vocabulary, which is all v1 needs offline.
 */

import { EMBEDDING_DIM } from '../shared/embedding.js';

/** FNV-1a 32-bit hash — deterministic across runs and platforms. */
function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    // 32-bit FNV prime multiply, kept in uint32 range.
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Word tokens: lowercase alphanumeric runs. Empty for empty/whitespace text. */
function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

/**
 * Embed text into a deterministic unit vector of length `EMBEDDING_DIM`.
 * A zero vector (no tokens) is returned as all-zeros; cosine with it is 0.
 */
export function stubEmbed(text: string): number[] {
  const vec = new Array<number>(EMBEDDING_DIM).fill(0);
  for (const tok of tokenize(text)) {
    const h = fnv1a(tok);
    const bucket = h % EMBEDDING_DIM;
    // Second, independent hash decides the sign so features spread both ways.
    const sign = fnv1a(`${tok}#sign`) & 1 ? 1 : -1;
    vec[bucket] += sign;
  }
  // L2-normalise so cosine is a plain dot product and scale-invariant.
  let norm = 0;
  for (const v of vec) norm += v * v;
  norm = Math.sqrt(norm);
  if (norm === 0) return vec;
  for (let i = 0; i < vec.length; i++) vec[i] = vec[i] / norm;
  return vec;
}

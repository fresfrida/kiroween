/**
 * Pinned embedding model + dimension — the single source of truth.
 *
 * Cosine similarity is only meaningful across vectors from the SAME model at
 * the SAME dimension (plan-review finding 2). Four places must agree: the seed
 * JSON embeddings, the `/api/embed` route, the save-on-success path, and
 * `findClosest`. They all read these constants; nothing hardcodes a model name.
 *
 * The model NAME and DIM are a pinned constant (not a free env var) on purpose:
 * a silent change would corrupt every stored similarity. The provider/key for
 * the runtime embedder still comes from env (see `/api/embed`).
 *
 * Every stored/seed row is stamped with `embedding_model`. `findClosest` refuses
 * to compare a query vector against a row whose model differs — that row is
 * ineligible, not scored with a meaningless number.
 *
 * v1 note: the committed seed bank is embedded with the deterministic local
 * `stubEmbed` (see `src/lib/stubEmbed.ts`), under the model id below, so CI is
 * green with NO API key. The real OpenAI embeddings land when R4-3's owner-run
 * build script regenerates the bank under a real model id.
 */

/**
 * The pinned embedding model id. v1 uses a deterministic local embedder stamped
 * with this id so offline cosine is meaningful and reproducible. When the real
 * OpenAI embedder regenerates the bank, bump this to `openai:text-embedding-3-small`
 * and rebuild — old-model rows become ineligible and self-heal (finding 2).
 */
export const EMBEDDING_MODEL = 'stub-hash-v1' as const;

/**
 * The pinned vector dimension. Every embedding (seed, query, stored) is exactly
 * this long. 256 is small enough to keep the committed seed JSON compact and the
 * deterministic hashing embedder fast, and matches the real model's reduced
 * `dimensions` request when it takes over.
 */
export const EMBEDDING_DIM = 256 as const;

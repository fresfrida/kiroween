/**
 * Serverless route: POST /api/embed → { embedding: number[], model: string }.
 *
 * Embeds the user's typed entry so Story Bank can cosine-match it against the
 * saved bank. Server-side only; any provider key is read here and never leaves
 * the server (same rule as /api/story). The vector is exactly `EMBEDDING_DIM`
 * long and stamped with `EMBEDDING_MODEL`.
 *
 * v1 embedder: the pinned model is `stub-hash-v1`, a DETERMINISTIC local hashing
 * embedder (`stubEmbed`) — no key, no network — so the route works in CI and
 * offline, and query vectors are comparable to the committed seed bank (which is
 * embedded the same way). When R4-3's owner-run build script regenerates the
 * bank with real OpenAI vectors, `EMBEDDING_MODEL` is bumped to a real model id
 * and the OpenAI branch below takes over (key from the existing LLM_* env).
 *
 * If the real embedder fails at runtime, this route returns 200 {error:true};
 * the client then falls back to a keyword-overlap match over the seed JSON
 * (never an empty state).
 */

import { EMBEDDING_MODEL, EMBEDDING_DIM } from '../src/shared/embedding.js';
import { stubEmbed } from '../src/lib/stubEmbed.js';
import { createRateLimiter, clientIp, EMBED_RATE_PER_MIN } from '../src/server/rateLimit.js';
import { checkRequestOrigin } from '../src/server/originGuard.js';

interface ApiRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}
interface ApiResponse {
  status(code: number): ApiResponse;
  json(body: unknown): void;
  setHeader(name: string, value: string): void;
}

const IN_THEME_ERROR = {
  error: true as const,
  message: 'The diary could not find the words to search by.',
} as const;

const MAX_ENTRY_CHARS = 4000;

// Per-instance rate limiter (stateless caveat in rateLimit.ts). Module scope so
// it persists across warm invocations.
const limiter = createRateLimiter(EMBED_RATE_PER_MIN);

function readBody(body: unknown): unknown {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return undefined;
    }
  }
  return body;
}

/**
 * Real OpenAI embedding under the existing LLM_* config. Only used when
 * `EMBEDDING_MODEL` has been bumped away from the stub id AND a key is present.
 * Requests `dimensions: EMBEDDING_DIM` so the vector length is pinned.
 */
async function openaiEmbed(text: string): Promise<number[]> {
  const env = process.env;
  const apiKey = env.LLM_API_KEY;
  if (!apiKey) throw new Error('no embedding key configured');
  const baseUrl = env.LLM_BASE_URL && env.LLM_BASE_URL.length > 0 ? env.LLM_BASE_URL : 'https://api.openai.com/v1';
  // EMBEDDING_MODEL is "openai:<model>" once bumped; take the part after the colon.
  const model = EMBEDDING_MODEL.includes(':') ? EMBEDDING_MODEL.split(':')[1] : EMBEDDING_MODEL;

  const res = await fetch(`${baseUrl}/embeddings`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, input: text, dimensions: EMBEDDING_DIM }),
  });
  if (!res.ok) throw new Error(`embed upstream error: ${res.status}`);
  const data = (await res.json()) as { data?: { embedding?: number[] }[] };
  const embedding = data.data?.[0]?.embedding;
  if (!Array.isArray(embedding) || embedding.length !== EMBEDDING_DIM) {
    throw new Error('embed upstream returned wrong vector length');
  }
  return embedding;
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json(IN_THEME_ERROR);
    return;
  }

  const headers = req.headers ?? {};

  // Same-origin / allowlist guard: serve the app's own site only.
  if (!checkRequestOrigin(headers, process.env.ALLOWED_ORIGINS)) {
    res.status(403).json(IN_THEME_ERROR);
    return;
  }

  // Per-IP rate limit.
  if (!limiter.allow(clientIp(headers))) {
    res.status(429).json(IN_THEME_ERROR);
    return;
  }

  const body = readBody(req.body);
  const text = (body as { text?: unknown } | undefined)?.text;
  if (typeof text !== 'string' || text.trim().length === 0 || text.length > MAX_ENTRY_CHARS) {
    res.status(200).json(IN_THEME_ERROR);
    return;
  }

  try {
    // While the pinned model is the deterministic stub, embed locally so query
    // vectors match the committed seed bank with no key. Swap to the real model
    // by bumping EMBEDDING_MODEL (then this branch uses OpenAI).
    const embedding = EMBEDDING_MODEL === 'stub-hash-v1' ? stubEmbed(text) : await openaiEmbed(text);
    res.status(200).json({ embedding, model: EMBEDDING_MODEL });
  } catch {
    // Runtime embed failure → in-theme error; client falls to keyword overlap.
    res.status(200).json(IN_THEME_ERROR);
  }
}

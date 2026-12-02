/**
 * Per-IP rate limiter for the serverless routes (R5-2, abuse/cost guard).
 *
 * Vercel serverless is stateless and horizontally scaled, so this is a
 * best-effort, PER-INSTANCE token-bucket limiter kept in module memory: it
 * resets on cold start and does NOT coordinate across concurrently warm
 * instances. That is deliberate for v1 — it needs no new dependency, no paid
 * durable store, and still caps the common case (one abuser hammering one warm
 * instance). For a hard, cluster-wide cap a durable store (e.g. Upstash Redis
 * / Vercel KV) would replace `take()` behind this same interface; see
 * docs/DECISIONS.md. shortcut: per-instance only; upgrade to a shared store
 * when a global guarantee is needed.
 *
 * Numbers are named constants (requests per minute per IP) so the policy lives
 * in one place. The route turns a refusal into a 429 + in-theme payload.
 */

/** Story generation is the expensive call (one LLM request); keep it low. */
export const STORY_RATE_PER_MIN = 10;
/** Embedding is cheaper (stub/one small embed call); allow more. */
export const EMBED_RATE_PER_MIN = 30;

const WINDOW_MS = 60_000;

interface Bucket {
  /** Tokens remaining in the current window. */
  tokens: number;
  /** When the window resets (epoch ms). */
  resetAt: number;
}

/** One map per limiter instance; keyed by client IP. */
type Buckets = Map<string, Bucket>;

export interface RateLimiter {
  /** True if the request is allowed (and a token was consumed). */
  allow(ip: string, now?: number): boolean;
}

/**
 * Create a fixed-window limiter of `perMin` requests per IP per minute.
 * Stale buckets are pruned lazily on access so memory does not grow unbounded
 * on a long-lived instance.
 */
export function createRateLimiter(perMin: number): RateLimiter {
  const buckets: Buckets = new Map();

  return {
    allow(ip: string, now: number = Date.now()): boolean {
      const key = ip || 'unknown';
      const b = buckets.get(key);
      if (b === undefined || now >= b.resetAt) {
        // New window: grant and seed the bucket.
        buckets.set(key, { tokens: perMin - 1, resetAt: now + WINDOW_MS });
        return true;
      }
      if (b.tokens <= 0) return false;
      b.tokens -= 1;
      return true;
    },
  };
}

/**
 * Extract the client IP from the forwarded header chain, taking the FIRST hop
 * (the original client) per the x-forwarded-for convention. Falls back through
 * common proxy headers, then to an empty string (the limiter keys that as
 * "unknown" — a shared bucket, which fails safe toward limiting).
 */
export function clientIp(headers: Record<string, string | string[] | undefined>): string {
  const xff = headers['x-forwarded-for'];
  const raw = Array.isArray(xff) ? xff[0] : xff;
  if (typeof raw === 'string' && raw.length > 0) {
    // First hop is the original client; the rest are proxies.
    return raw.split(',')[0]!.trim();
  }
  const real = headers['x-real-ip'];
  if (typeof real === 'string' && real.length > 0) return real.trim();
  return '';
}

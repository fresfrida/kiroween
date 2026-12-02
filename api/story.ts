/**
 * The ONE serverless API route (Vercel). POST /api/story.
 *
 * It is the only place the LLM is called (inside generateStory → llmClient) and
 * the only place the key is read. Framework-light: plain Node request/response,
 * no web framework, no extra dependency. It parses the body, delegates to the
 * generateStory seam, and returns the validated Timeline or the in-theme error.
 *
 * Request:  { entry: string, intensity: 1|2|3|4|5 }
 * Response: 200 Timeline  |  200 { error: true, message } (in-theme error)
 * Requirements: R1, R4, R5.
 */

import { generateStory, isStoryError } from '../src/server/generateStory.js';
import { createRateLimiter, clientIp, STORY_RATE_PER_MIN } from '../src/server/rateLimit.js';
import { checkRequestOrigin } from '../src/server/originGuard.js';

// Minimal shapes so we need no @vercel/node dependency. Vercel passes Node's
// IncomingMessage/ServerResponse augmented with these helpers.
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
  message: 'The diary tried to write back, but the ink ran dry. Try again in a moment.',
};

// Per-instance rate limiter (see rateLimit.ts for the stateless caveat). Lives
// at module scope so it persists across warm invocations of this function.
const limiter = createRateLimiter(STORY_RATE_PER_MIN);

/** Parse the body whether Vercel pre-parsed it (object) or handed raw text. */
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

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  // Never cache the story response (tech.md: SW/caches must not hold it).
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json(IN_THEME_ERROR);
    return;
  }

  const headers = req.headers ?? {};

  // Same-origin / allowlist guard: only serve the app's own site. A foreign
  // Origin/Referer (cross-site page, script, curl with a forged site) is 403.
  if (!checkRequestOrigin(headers, process.env.ALLOWED_ORIGINS)) {
    res.status(403).json(IN_THEME_ERROR);
    return;
  }

  // Per-IP rate limit: cap how fast one client can run up the LLM bill.
  if (!limiter.allow(clientIp(headers))) {
    res.status(429).json(IN_THEME_ERROR);
    return;
  }

  try {
    const result = await generateStory(readBody(req.body));
    // Both success and in-theme error return 200 so the client renders its
    // error state from the payload rather than a raw 4xx/5xx.
    res.status(200).json(result);
    if (isStoryError(result)) return;
  } catch {
    // Any unexpected throw collapses to the in-theme error; no stack leaks.
    res.status(200).json(IN_THEME_ERROR);
  }
}

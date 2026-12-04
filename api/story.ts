/**
 * The ONE serverless API route (Vercel). POST /api/story.
 *
 * It is the only place the LLM is called (inside generateStory → llmClient) and
 * the only place the key is read. Framework-light: plain Node request/response,
 * no web framework, no extra dependency. It parses the body, delegates to the
 * generateStory seam, and returns the validated Timeline or the in-theme error.
 *
 * Request:  { entry: string, intensity: 1|2|3|4|5 }
 * Response (brief 02e item 4): 200 newline-delimited JSON
 *   (application/x-ndjson, no-store): {"title":…}, then one {"beat":…} line
 *   per beat as soon as it has passed the schema + safety gates, then
 *   {"done":true,…}; or {"error":true,"message":…} and the end. The guards
 *   (method, origin, rate limit) still answer 4xx JSON before any stream.
 * Requirements: R1, R4, R5.
 */

import { generateStoryStream, type StreamLine } from '../src/server/generateStory.js';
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
  statusCode?: number;
  write?(chunk: string): boolean;
  end?(): void;
  flushHeaders?(): void;
  writableEnded?: boolean;
  on?(event: 'close', listener: () => void): void;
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

  // THE STREAM: one JSON object per line, written as soon as it is ready.
  // 200 for success and the in-theme error alike; the client renders its
  // error state from the line, never a raw 5xx.
  if (!res.write || !res.end) {
    res.status(500).json(IN_THEME_ERROR);
    return;
  }
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  // The visitor left (tab closed, new story): stop the model writing. The
  // RESPONSE's close (not the request's, which fires once the body is read)
  // before we ended means the connection went away.
  const gone = new AbortController();
  res.on?.('close', () => {
    if (!res.writableEnded) gone.abort();
  });

  const write = (line: StreamLine) => {
    if (!res.writableEnded) res.write?.(`${JSON.stringify(line)}\n`);
  };
  try {
    await generateStoryStream(readBody(req.body), write, { signal: gone.signal });
  } catch {
    // generateStoryStream never throws; belt and braces, no stack leaks.
    write(IN_THEME_ERROR);
  }
  res.end();
}

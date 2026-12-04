/**
 * The ONLY module that reads the LLM secret and talks to the provider.
 *
 * Config is provider-neutral and server-side only (see .kiro/steering/tech.md
 * and .env.example): LLM_PROVIDER / LLM_API_KEY / LLM_MODEL / LLM_BASE_URL.
 * No VITE_ prefix, nothing hardcoded, key never logged or returned. For this
 * build LLM_PROVIDER=openai selects the OpenAI chat-completions path; the key,
 * model and endpoint all come from env so swapping provider is a config change.
 *
 * Stub-first: when LLM_API_KEY is absent (or LLM_STUB forces it), `callLlm`
 * returns the deterministic stub so the app and tests run with no key.
 * Requirement R4.
 */

import type { PromptMessage } from './prompt.js';
import type { Intensity } from '../shared/timeline.js';
import { stubStory } from './stubStory.js';

/** Read once per call so tests can set/unset env between calls. */
interface LlmEnv {
  provider: string;
  apiKey: string | undefined;
  model: string;
  baseUrl: string;
  forceStub: boolean;
}

function readEnv(): LlmEnv {
  const env = process.env;
  return {
    provider: (env.LLM_PROVIDER ?? 'openai').toLowerCase(),
    apiKey: env.LLM_API_KEY && env.LLM_API_KEY.length > 0 ? env.LLM_API_KEY : undefined,
    // No hardcoded model: fall back to a small, current default only if unset.
    model: env.LLM_MODEL && env.LLM_MODEL.length > 0 ? env.LLM_MODEL : 'gpt-4o-mini',
    baseUrl: env.LLM_BASE_URL && env.LLM_BASE_URL.length > 0 ? env.LLM_BASE_URL : 'https://api.openai.com/v1',
    forceStub: env.LLM_STUB === '1' || env.LLM_STUB === 'true',
  };
}

/** True when this build will use the deterministic stub rather than the network. */
export function usingStub(): boolean {
  const e = readEnv();
  return e.forceStub || e.apiKey === undefined;
}

/**
 * Send the prompt to the configured provider and return the raw model TEXT
 * (expected to be JSON). The stub branch returns a JSON string so the handler's
 * parse+validate path is identical for stub and real output.
 *
 * `entry`/`intensity` are passed so the stub can derive its deterministic
 * result; the real path ignores them and uses `messages`.
 */
export async function callLlm(
  messages: PromptMessage[],
  entry: string,
  intensity: Intensity,
  opts: { signal?: AbortSignal } = {},
): Promise<string> {
  const env = readEnv();

  if (env.forceStub || env.apiKey === undefined) {
    return JSON.stringify(stubStory(entry, intensity));
  }

  if (env.provider !== 'openai') {
    // Only OpenAI is wired for this build; other providers are a future seam.
    throw new Error(`Unsupported LLM_PROVIDER: ${env.provider}`);
  }

  const res = await fetch(`${env.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${env.apiKey}`,
    },
    body: JSON.stringify({
      model: env.model,
      messages,
      // Ask for JSON only so the handler can parse the first choice directly.
      response_format: { type: 'json_object' },
      temperature: 0.9,
      // Headroom for the 3-beat story (one sentence per beat plus thoughts);
      // the prompt's beat/length ceiling keeps the request inside the serverless
      // time budget (see docs/DECISIONS.md). shortcut: fixed cap, not per-model
      // — raise if a future model needs more and the function limit allows.
      max_tokens: 2500,
    }),
    signal: opts.signal,
  });

  if (!res.ok) {
    // Do not include the key or full upstream body; keep the message generic.
    throw new Error(`LLM upstream error: ${res.status}`);
  }

  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || content.length === 0) {
    throw new Error('LLM returned empty content');
  }
  return content;
}

/**
 * STREAMING variant (brief 02e item 4): the same request with `stream: true`,
 * yielding the model's text as it is written (the JSON arrives piece by piece;
 * generateStoryStream finds each finished beat in it). The stub branch yields
 * the stub JSON in a few pieces so the stream path is identical key-free.
 * Throws on an upstream error before or during the stream; the key is never
 * logged or returned.
 */
export async function* streamLlm(
  messages: PromptMessage[],
  entry: string,
  intensity: Intensity,
  opts: { signal?: AbortSignal } = {},
): AsyncGenerator<string> {
  const env = readEnv();

  if (env.forceStub || env.apiKey === undefined) {
    const text = JSON.stringify(stubStory(entry, intensity));
    const PIECE = 64;
    for (let i = 0; i < text.length; i += PIECE) yield text.slice(i, i + PIECE);
    return;
  }

  if (env.provider !== 'openai') {
    throw new Error(`Unsupported LLM_PROVIDER: ${env.provider}`);
  }

  const res = await fetch(`${env.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${env.apiKey}`,
    },
    body: JSON.stringify({
      model: env.model,
      messages,
      response_format: { type: 'json_object' },
      temperature: 0.9,
      max_tokens: 2500,
      stream: true,
    }),
    signal: opts.signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`LLM upstream error: ${res.status}`);
  }

  // Server-sent events: "data: {json}\n\n" per delta, then "data: [DONE]".
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      let chunk: { choices?: { delta?: { content?: string } }[] };
      try {
        chunk = JSON.parse(data) as typeof chunk;
      } catch {
        continue; // a partial or non-JSON keep-alive line: skip it
      }
      const piece = chunk.choices?.[0]?.delta?.content;
      if (typeof piece === 'string' && piece.length > 0) yield piece;
    }
  }
}

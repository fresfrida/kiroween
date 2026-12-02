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
      // Headroom for a 4–6 beat mini-chapter with paragraph diaryLines; the
      // prompt's beat/length ceiling keeps the request inside the serverless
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

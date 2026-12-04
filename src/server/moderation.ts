/**
 * Free moderation pass over the visitor's entry (and optionally the story
 * output), behind the safety seam (R5-2).
 *
 * OpenAI's moderation endpoint is FREE (no token cost) and is the cheapest way
 * to refuse disallowed input before spending a story call on it. It reuses the
 * SAME server-side key/provider/base-url as the story route (LLM_* env) — no
 * new secret. This complements `safety.ts` (the code-enforced keyword +
 * intensity gate on OUTPUT); moderation screens the raw INPUT first.
 *
 * Stub-first: with no key (or LLM_STUB set, or a non-openai provider), this
 * returns "not flagged" without a network call, so the app and tests run
 * key-free exactly like the story route's stub path. A moderation call that
 * ERRORS also fails open (returns not-flagged): a transient moderation outage
 * must not take down story generation, and the output still passes through
 * `safety.ts` either way.
 *
 * shortcut: input moderation fails open on key-absent and on network error;
 * the code-enforced `safety.ts` gate on output is the always-on backstop.
 */

const MODERATION_MODEL = 'omni-moderation-latest';

interface ModEnv {
  provider: string;
  apiKey: string | undefined;
  baseUrl: string;
  forceStub: boolean;
}

function readEnv(): ModEnv {
  const env = process.env;
  return {
    provider: (env.LLM_PROVIDER ?? 'openai').toLowerCase(),
    apiKey: env.LLM_API_KEY && env.LLM_API_KEY.length > 0 ? env.LLM_API_KEY : undefined,
    baseUrl:
      env.LLM_BASE_URL && env.LLM_BASE_URL.length > 0 ? env.LLM_BASE_URL : 'https://api.openai.com/v1',
    forceStub: env.LLM_STUB === '1' || env.LLM_STUB === 'true',
  };
}

/** True when moderation is skipped (no key / forced stub / unsupported provider). */
export function moderationActive(): boolean {
  const e = readEnv();
  return !e.forceStub && e.apiKey !== undefined && e.provider === 'openai';
}

/**
 * The moderation categories a horror STORY may trip by design (brief 12 A1):
 * levels 4-5 are graphic on purpose, and the tiers are enforced in code
 * (safety.ts, the gore gate below 4). Output moderation ignores these and
 * still catches hate, harassment, sexual, self-harm and illicit content.
 */
export const STORY_VIOLENCE_CATEGORIES: readonly string[] = ['violence', 'violence/graphic'];

/**
 * Returns true if `text` is flagged by the moderation endpoint. Fails OPEN
 * (returns false) when moderation is inactive or the call errors, so a flag is
 * only ever raised on an explicit positive from the provider. With `ignore`,
 * only a category outside that list counts (when the reply lists categories).
 */
export async function isFlagged(
  text: string,
  opts: { signal?: AbortSignal; ignore?: readonly string[] } = {},
): Promise<boolean> {
  const env = readEnv();
  if (env.forceStub || env.apiKey === undefined || env.provider !== 'openai') return false;

  try {
    const res = await fetch(`${env.baseUrl}/moderations`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${env.apiKey}`,
      },
      body: JSON.stringify({ model: MODERATION_MODEL, input: text }),
      signal: opts.signal,
    });
    if (!res.ok) return failOpen(opts.signal); // fail open on upstream error
    const data = (await res.json()) as { results?: { flagged?: boolean; categories?: Record<string, boolean> }[] };
    const result = data.results?.[0];
    if (result?.flagged !== true) return false;
    const ignore = opts.ignore ?? [];
    if (ignore.length === 0 || !result.categories) return true;
    return Object.entries(result.categories).some(([name, hit]) => hit === true && !ignore.includes(name));
  } catch {
    return failOpen(opts.signal); // network/abort error: fail open, output gate still applies
  }
}

/**
 * Moderation is on but did not answer: fail open, and say so in the log
 * (brief 12 A1) so an outage is visible. The line names no text and no key. A
 * call cut short because the visitor left is not an outage and is not logged.
 */
function failOpen(signal: AbortSignal | undefined): false {
  if (!signal?.aborted) console.warn('[story-gate] moderation-unavailable');
  return false;
}

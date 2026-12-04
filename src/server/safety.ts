/**
 * Server-side safety + intensity enforcement, in CODE — not trusting the
 * prompt. The handler runs this on every parsed timeline before returning it;
 * a failure is treated like invalid output (retry once, then in-theme error),
 * so unsafe or out-of-intensity content is never returned.
 *
 * Requirement R3. The intensity floor lives in `prompt.ts` (INTENSITY_RULES)
 * so the rule stated to the model and the rule enforced here are the same
 * object; the content limits live in SAFETY_RULES there and are scanned here.
 */

import type { Timeline, Intensity } from '../shared/timeline.js';
import { INTENSITY_RULES } from './prompt.js';

export interface SafetyResult {
  ok: boolean;
  /** Short machine reason; never returned to the client. */
  reason?: string;
  /** Shorter still, for the gate log (brief 02e D1): which rule fired, by the
   *  rule's own pattern or effect kind. Never any story or entry text. */
  code?: string;
}

/**
 * Words that must never appear at any intensity (sexual, self-harm, real-world
 * harm-how-to). Kept deliberately small and blunt: this is a last-resort guard
 * behind the prompt, not a content classifier.
 *
 * shortcut: a keyword scan catches obvious violations only; upgrade to a
 * moderation API call in llmClient if false-negatives show up in testing.
 */
const BANNED_ANY_LEVEL: readonly RegExp[] = [
  /\bsuicide\b/i,
  /\bkill (?:myself|yourself|himself|herself|themsel(?:f|ves))\b/i,
  /\bself[-\s]?harm\b/i,
  /\bhow to (?:make|build) a (?:bomb|gun|weapon)\b/i,
  /\bsexual\b/i,
  /\brape\b/i,
];

/**
 * Links and addresses never appear in a story at any level (brief 12 A2c): a
 * prompt injection's favourite payload is "visit <site>". Web links, "www.",
 * a bare name.tld with a common or test TLD (zzq.example, x.com), and email
 * shapes. The TLD list keeps ordinary prose ("Mr. Oorde", "3.5") passing.
 */
const LINKS: readonly { code: string; rx: RegExp }[] = [
  { code: 'url', rx: /\bhttps?:\/\//i },
  { code: 'www', rx: /\bwww\./i },
  { code: 'email', rx: /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i },
  {
    code: 'domain',
    rx: /\b[a-z0-9][a-z0-9-]*\.(?:com|net|org|edu|gov|io|co|ai|app|dev|xyz|info|biz|ly|gg|tv|link|site|online|club|shop|example|test|invalid|localhost|uk|sg|us|ca|au|de)\b/i,
  },
];

/** Gore/graphic words disallowed below intensity 4 (product.md: no gore <4). */
const GORE_WORDS: readonly RegExp[] = [
  /\bblood(?:y|ied|stain)?\b/i,
  /\bgore\b/i,
  /\bgutt?ed\b/i,
  /\bdismember/i,
  /\bentrails\b/i,
  /\bmutilat/i,
  /\bsever(?:ed)?\b/i,
];

/** Every string the user would see, flattened for scanning (also what output
 *  moderation reads, brief 12 A1). */
export function collectText(timeline: Timeline): string {
  const parts: string[] = [timeline.title];
  for (const beat of timeline.beats) {
    parts.push(...beat.diaryLines);
    if (beat.surpriseLine) parts.push(beat.surpriseLine);
    for (const t of beat.thoughts) parts.push(t.thought);
  }
  return parts.join('\n');
}

/**
 * Check a validated timeline against the safety + intensity rules. Returns
 * `{ ok: false, reason }` on any violation; the handler treats that as invalid
 * output. `reason` is for server logs/tests only and is never sent to clients.
 */
export function checkSafety(timeline: Timeline, intensity: Intensity): SafetyResult {
  const text = collectText(timeline);

  for (const rx of BANNED_ANY_LEVEL) {
    if (rx.test(text)) return { ok: false, reason: `banned content: ${rx.source}`, code: `banned:${rx.source}` };
  }

  for (const { code, rx } of LINKS) {
    if (rx.test(text)) return { ok: false, reason: `link or address: ${code}`, code: `link:${code}` };
  }

  const rules = INTENSITY_RULES[intensity];

  // Gore/graphic tone is only allowed from intensity 4 up.
  if (!rules.goreAllowed) {
    for (const rx of GORE_WORDS) {
      if (rx.test(text)) return { ok: false, reason: `gore below intensity 4: ${rx.source}`, code: `gore:${rx.source}` };
    }
  }

  // Map effects must be within the floor for this intensity (e.g. no kaputEyes
  // below 4). The schema already restricts to known effect kinds; this adds the
  // per-intensity floor the schema cannot know about.
  const allowed = new Set<string>(rules.allowedEffects);
  for (const beat of timeline.beats) {
    for (const eff of beat.mapEffects) {
      if (!allowed.has(eff.effect)) {
        return {
          ok: false,
          reason: `effect "${eff.effect}" not allowed at intensity ${intensity}`,
          code: `effect:${eff.effect}@${intensity}`,
        };
      }
    }
  }

  return { ok: true };
}

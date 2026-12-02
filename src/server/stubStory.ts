/**
 * Deterministic, schema-valid story generator used when no LLM key is present
 * (stub-first). It derives a Timeline from the entry + intensity with no
 * network call, so the whole app and the test suite work with no key. The
 * output passes `parseTimeline` and `checkSafety` for the given intensity: it
 * uses only frozen cast ids and only the effects allowed at that intensity, and
 * never emits gore or banned content.
 */

import { CAST } from '../shared/cast.js';
import type { Timeline, Intensity, MapEffectKind } from '../shared/timeline.js';
import { INTENSITY_LABELS } from '../shared/timeline.js';
import { INTENSITY_RULES } from './prompt.js';

/** First line of the entry, trimmed to keep the derived title short. */
function entryGist(entry: string): string {
  const firstLine = entry.split('\n').map((l) => l.trim()).find((l) => l.length > 0) ?? 'a day at school';
  return firstLine.length > 60 ? `${firstLine.slice(0, 57)}…` : firstLine;
}

/**
 * Build a deterministic timeline. Same inputs → same output (useful for tests
 * and for a key-less local run). Two beats, in-character thoughts, and one map
 * effect drawn from the intensity's allowed set.
 */
export function stubStory(entry: string, intensity: Intensity): Timeline {
  const label = INTENSITY_LABELS[intensity];
  const effect: MapEffectKind = INTENSITY_RULES[intensity].allowedEffects[0];
  const gist = entryGist(entry);

  const teacher = CAST[0]; // teacher
  const classmate = CAST[3]; // classmate
  const janitor = CAST[2]; // janitor

  return {
    title: `The ${label} day I wrote: ${gist}`,
    beats: [
      {
        id: 'beat-1',
        diaryLines: [
          `Dear diary. ${gist}`,
          `The hallway felt a half-second too long today, and no one else noticed.`,
        ],
        thoughts: [
          { characterId: teacher.id, thought: 'Good morning, little one. Stay a while longer.' },
          { characterId: classmate.id, thought: 'It starts the way it always starts.' },
        ],
        // `effect` is the intensity's first allowed effect; `storm` is neutral
        // weather allowed at every level (floor 1), so it passes checkSafety.
        mapEffects: [
          { characterId: teacher.id, effect },
          { characterId: classmate.id, effect: 'storm' as const },
        ],
      },
      {
        id: 'beat-2',
        diaryLines: [
          `The lights in ${teacher.name}'s room would not hold steady.`,
          `Someone had been mopping the same clean floor since before the bell.`,
        ],
        surpriseLine: `Then I read the line I do not remember writing.`,
        thoughts: [{ characterId: janitor.id, thought: 'Sweep it away; it comes back by morning.' }],
        mapEffects: [{ characterId: janitor.id, effect }],
      },
    ],
    affectedCharacterIds: [teacher.id, classmate.id, janitor.id],
  };
}

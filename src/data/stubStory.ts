/**
 * Local stub Timeline generator. Stands in for the real LLM function so the UI
 * is fully playable offline and tests are deterministic. It respects the shape
 * and the intensity rules (effects gated by floor via the beat's mapEffects;
 * the renderer still scales them through effectRules). NOT the real story —
 * swapped out behind the storyApi seam when the serverless function lands.
 */

import { CAST } from '../shared/cast';
import type { Intensity, MapEffect, MapEffectKind, Thought } from '../shared/timeline';
import { INTENSITY_LABELS } from '../shared/timeline';

/** Effect floors mirror effectRules; used only to pick which effects a beat names. */
const FLOOR: Record<MapEffectKind, Intensity> = {
  flicker: 1,
  storm: 1,
  bloodstain: 2,
  lockedDoorCracks: 3,
  kaputEyes: 4,
};

const EFFECT_BY_ROOM: Record<string, MapEffectKind> = {
  janitor: 'lockedDoorCracks',
  nurse: 'bloodstain',
  teacher: 'flicker',
  auntie: 'kaputEyes',
  classmate: 'storm', // story-driven weather over the quiet classmate's back row
};

function firstWords(entry: string, n: number): string {
  const words = entry.trim().split(/\s+/).filter(Boolean).slice(0, n);
  return words.length ? words.join(' ') : 'An ordinary day';
}

export function makeStubTimeline(entry: string, intensity: Intensity) {
  const label = INTENSITY_LABELS[intensity];
  const seed = firstWords(entry, 4).replace(/[.,;:!?]+$/, '');

  const thoughtsAt = (ids: string[]): Thought[] =>
    ids
      .map((id) => CAST.find((c) => c.id === id))
      .filter((c): c is (typeof CAST)[number] => Boolean(c))
      .map((c) => ({ characterId: c.id, thought: `${c.name}: this one is turning ${label}.` }));

  const effectsFor = (ids: string[]): MapEffect[] =>
    ids
      .map((id) => ({ id, effect: EFFECT_BY_ROOM[id] }))
      .filter((e): e is { id: string; effect: MapEffectKind } => Boolean(e.effect) && intensity >= FLOOR[e.effect])
      .map((e) => ({ characterId: e.id, effect: e.effect }));

  // One page, no flip (brief 08c, matching the server stub): 3 beats, ONE
  // short sentence + a bold surpriseLine each, under 60 words in all.
  const beats = [
    {
      id: 'beat-1',
      diaryLines: [`${seed}, and the classroom lights would not sit still.`],
      surpriseLine: intensity >= 3 ? 'Something sat in my chair.' : 'Nobody else noticed.',
      thoughts: thoughtsAt(['teacher', 'classmate']),
      mapEffects: effectsFor(['teacher', 'classmate']),
    },
    {
      id: 'beat-2',
      diaryLines: ['At lunch Auntie Mei kept asking if I had eaten.'],
      surpriseLine: intensity >= 3 ? 'She was writing my name in the pot.' : 'She smiled a beat too long.',
      thoughts: thoughtsAt(['auntie', 'nurse']),
      mapEffects: effectsFor(['nurse', 'auntie']),
    },
    {
      id: 'beat-3',
      diaryLines: ['Old Mr. Hesk told me not to look back.'],
      surpriseLine: intensity >= 4 ? 'The locked door was open, and warm.' : 'The locked door had a new crack.',
      thoughts: thoughtsAt(['janitor', 'principal']),
      mapEffects: effectsFor(['janitor', 'nurse']),
    },
  ];

  const affected = Array.from(new Set(beats.flatMap((b) => b.mapEffects.map((e) => e.characterId))));

  return {
    title: `${label} day`,
    beats,
    affectedCharacterIds: affected,
  };
}

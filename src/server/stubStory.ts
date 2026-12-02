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
 * and for a key-less local run). A four-beat mini-chapter with a real arc —
 * open grounded in the entry, rising wrongness, a turn, then the gut-punch
 * surprise line — with paragraph-length diaryLines, in-character thoughts, and
 * map effects drawn only from the intensity's allowed set.
 */
export function stubStory(entry: string, intensity: Intensity): Timeline {
  const label = INTENSITY_LABELS[intensity];
  const effect: MapEffectKind = INTENSITY_RULES[intensity].allowedEffects[0];
  const gist = entryGist(entry);

  const teacher = CAST[0]; // teacher
  const classmate = CAST[3]; // classmate
  const janitor = CAST[2]; // janitor

  // `effect` is the intensity's first allowed effect; `storm` is neutral
  // weather allowed at every level (floor 1), so both pass checkSafety. No
  // beat below intensity 4 describes gore — these lines stay to dread only.
  return {
    title: `The ${label} day I wrote: ${gist}`,
    beats: [
      {
        id: 'beat-1',
        diaryLines: [
          `Dear diary. ${gist}`,
          `It began like every ordinary morning, the bell, the shuffle of bags, ${teacher.name} smiling at the door and greeting each of us by name.`,
          `But the hallway felt a half-second too long today, and no one else seemed to notice the way the light leaned.`,
        ],
        thoughts: [
          { characterId: teacher.id, thought: 'Good morning, little one. Sit close to the front where I can keep you a while longer.' },
          { characterId: classmate.id, thought: 'It starts the way it always starts, quiet, and then it does not stay quiet.' },
        ],
        mapEffects: [
          { characterId: teacher.id, effect },
          { characterId: classmate.id, effect: 'storm' as const },
        ],
      },
      {
        id: 'beat-2',
        diaryLines: [
          `By second period the small wrongness had grown teeth.`,
          `The lights in ${teacher.name}'s room would not hold steady, dimming whenever he paused between words, as if the room were listening with him.`,
          `Down the corridor someone had been mopping the same clean square of floor since before the first bell, and had not once looked up.`,
        ],
        thoughts: [
          { characterId: janitor.id, thought: 'Sweep it away, child; it only comes back by morning, the way it always has.' },
          { characterId: classmate.id, thought: 'I wrote this part in my notebook last week. Page nine. Nobody read page nine.' },
        ],
        mapEffects: [{ characterId: janitor.id, effect }],
      },
      {
        id: 'beat-3',
        diaryLines: [
          `I tried to tell myself it was an ordinary day, that I was tired, that the shadows were just shadows.`,
          `Then ${teacher.name}'s smile stayed a beat too long after the words stopped, and the whole class went quiet without being told to.`,
          `I looked down at my own diary and the handwriting on the open page was mine, but the sentence was one I had never written.`,
        ],
        thoughts: [
          { characterId: teacher.id, thought: 'There now. No need to read ahead, little one. We will get to the ending together.' },
          { characterId: janitor.id, thought: 'The door at the end is humming again. I counted the days. This is the day.' },
        ],
        mapEffects: [
          { characterId: teacher.id, effect },
          { characterId: janitor.id, effect: 'storm' as const },
        ],
      },
      {
        id: 'beat-4',
        diaryLines: [
          `The bell for the end of the day rang, and then it rang again, and then a third time, long after it should have stopped.`,
          `Everyone filed out into the grey afternoon exactly as they always do, and I told myself the story was over, that I had imagined all of it.`,
          `I closed the diary. I was almost at the gate when I felt the pages turn by themselves against my hand.`,
        ],
        surpriseLine: `The last line was already written, in my own hand: "You never left. You are still in first period, and so am I."`,
        thoughts: [
          { characterId: classmate.id, thought: 'This is the page nobody reaches. I am sorry. I always tried to warn the next one.' },
        ],
        mapEffects: [{ characterId: classmate.id, effect }],
      },
    ],
    affectedCharacterIds: [teacher.id, classmate.id, janitor.id],
  };
}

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

/** The entry's first few words, so beat 1 opens on the visitor's real day. */
function entryGist(entry: string): string {
  const firstLine = entry.split('\n').map((l) => l.trim()).find((l) => l.length > 0) ?? 'A day at school';
  const words = firstLine.replace(/[.!?]+$/, '').split(/\s+/);
  return words.slice(0, 4).join(' ').replace(/[,;:]+$/, '');
}

/**
 * The copy for the three beats at one tier (brief 08: one page, no flip). Each
 * beat is ONE short sentence plus a short bold surpriseLine, so the whole story
 * stays under 60 words. The stub is intensity-aware so a key-less run (and the
 * tests) visibly match the intensity ladder: tier 1 (Eerie) stays gently
 * uncanny; tier 5 (The scariest) is maximally graphic, fictional school horror,
 * noticeably stronger than tier 4. The arc (open on the entry → turn it wrong →
 * gut-punch) is the same at every tier; only the vividness escalates.
 *
 * Every tier's copy still passes `checkSafety`: gore wording appears only at
 * tiers 4–5 (where `goreAllowed` is true), and none of it touches the
 * always-banned categories (nothing sexual, no self-harm/suicide, no real
 * people, no real-world harm how-to). Thoughts are shown off the page, so they
 * do not count toward the page's word budget; every character has one.
 */
interface TierCopy {
  b1: string;
  b2: string;
  b3: string;
  s1: string;
  s2: string;
  s3: string;
  /** One thought per character id, in beat order 1,1,2,2,3,3. */
  thoughts: readonly [string, string, string, string, string, string];
}

function tierCopy(intensity: Intensity, teacherName: string): TierCopy {
  switch (intensity) {
    case 1: // Eerie — gentle, a faint wrongness
      return {
        b1: 'and the hallway felt a little too long.',
        b2: `${teacherName} kept smiling long after the lesson ended.`,
        b3: 'At the gate, my diary turned its own pages.',
        s1: 'Nobody else noticed.',
        s2: 'His eyes never blinked.',
        s3: 'I never left first period.',
        thoughts: [
          'Sit close to the front, little one, where I can keep you.',
          'Every bell rings once more than it should. I stopped correcting it.',
          'Sweep it away, child; it only comes back by morning.',
          'I wrote this day in my notebook last week. Page nine.',
          'Come straight home after school, sweetheart. Do not look back.',
          'Rest here a while. Nobody ever leaves my room the same.',
        ],
      };
    case 2: // Creepy — building dread, mild scares, no gore
      return {
        b1: 'and a cold draught followed me with no window open.',
        b2: `Every light in ${teacherName}'s room flickered when he paused.`,
        b3: 'My diary held a sentence I never wrote.',
        s1: 'Something matched my steps.',
        s2: 'The class went silent at once.',
        s3: 'It was written in my hand.',
        thoughts: [
          'The ones at the back are so much harder to keep.',
          'The roll call has one name too many again.',
          'It comes back by morning, worse than it went.',
          'Nobody ever reads page nine in time.',
          'Do not answer if it calls your name, sweetheart.',
          'Lie down. The cold will pass, or you will.',
        ],
      };
    case 3: // Scary — genuinely frightening, chase, still no gore
      return {
        b1: 'and the far door slid away when I ran.',
        b2: 'The boiler-room handle turned slowly by itself.',
        b3: `${teacherName} stepped out of the dark, still smiling.`,
        s1: 'Something heavy paced me.',
        s2: 'The chain snapped.',
        s3: '"The halls are mine, little one."',
        thoughts: [
          'Run if you like. They always bring you back to me.',
          'Lock the gates. Nobody leaves until it is fed.',
          'The chain will not hold it a third night.',
          'This is the part where it wakes up. I am sorry.',
          'I left the porch light on. It will not help.',
          'I have the bed ready for whoever it catches.',
        ],
      };
    case 4: // Terrifying — real danger and harm, graphic fictional gore permitted
      return {
        b1: 'and something tore a scream out of my classmate.',
        b2: 'Blood ran down the lockers in long bright lines.',
        b3: `${teacherName} turned, his eyes gouged into two red X's.`,
        s1: 'Then the lights died.',
        s2: 'The boiler door split open.',
        s3: 'My name was next on his list.',
        thoughts: [
          'Hold still, little one. It hurts less if you hold still.',
          'Write the names down. The board likes a full list.',
          'Count the stains. One more than last night.',
          'I drew the blood on the lockers on Tuesday. It matches.',
          'Your dinner is cold, and so is the house.',
          'I ran out of bandages hours ago.',
        ],
      };
    case 5: // The scariest — maximal graphic fictional horror, a gut-punch
    default:
      return {
        b1: 'and the walls split open, weeping blood.',
        b2: 'Something gutted my classmate and wore the bloody ruin.',
        b3: `${teacherName} peeled off his face: a mutilated, torn hollow.`,
        s1: 'My friend was a red smear.',
        s2: 'Dismembered pieces still twitched.',
        s3: '"I saved you for last."',
        thoughts: [
          'I will open you up slowly and keep the part that sings.',
          'Every name on the roll is crossed out in blood now.',
          'Torn pieces in every corner. Nothing stays swept.',
          'Page nine had your insides drawn on it.',
          'I set your place at the table. It is soaked through.',
          'No bandage is big enough for what is left.',
        ],
      };
  }
}

/**
 * Build a deterministic timeline. Same inputs → same output (useful for tests
 * and for a key-less local run). A three-beat, one-page story (brief 08): open
 * on the entry, turn it wrong, then the gut-punch. One short sentence and a
 * bold surpriseLine per beat, under 60 words; every character thinks once; map
 * effects drawn only from the intensity's allowed set. The copy escalates with
 * the ladder (tier 1 gentle .. tier 5 maximally graphic).
 */
export function stubStory(entry: string, intensity: Intensity): Timeline {
  const label = INTENSITY_LABELS[intensity];
  const effect: MapEffectKind = INTENSITY_RULES[intensity].allowedEffects[0];
  const c = tierCopy(intensity, CAST[0].name);
  const ids = CAST.map((ch) => ch.id); // teacher, principal, janitor, classmate, auntie, nurse
  const thought = (i: number) => ({ characterId: ids[i], thought: c.thoughts[i] });

  // `effect` is the intensity's first allowed effect; `storm` is neutral
  // weather allowed at every level (floor 1), so both pass checkSafety. Gore
  // wording appears only at tiers 4–5 (goreAllowed); lower tiers stay to dread.
  return {
    title: `${label} day`,
    beats: [
      {
        id: 'beat-1',
        diaryLines: [`${entryGist(entry)}, ${c.b1}`],
        surpriseLine: c.s1,
        thoughts: [thought(0), thought(1)],
        mapEffects: [
          { characterId: ids[0], effect },
          { characterId: ids[3], effect: 'storm' as const },
        ],
      },
      {
        id: 'beat-2',
        diaryLines: [c.b2],
        surpriseLine: c.s2,
        thoughts: [thought(2), thought(3)],
        mapEffects: [{ characterId: ids[2], effect }],
      },
      {
        id: 'beat-3',
        diaryLines: [c.b3],
        surpriseLine: c.s3,
        thoughts: [thought(4), thought(5)],
        mapEffects: [{ characterId: ids[0], effect }],
      },
    ],
    affectedCharacterIds: [ids[0], ids[2], ids[3]],
  };
}

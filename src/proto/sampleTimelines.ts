/**
 * Canned sample timelines for the THROWAWAY clickable preview.
 *
 * There is NO LLM and NO server route in this prototype. These hardcoded
 * objects stand in for what the real server would return, so the owner can feel
 * the shape of playback now. They are built with the frozen cast ids from
 * `src/shared/cast` and validated through the real `parseTimeline`, so the
 * preview exercises the same schema the production response must satisfy.
 *
 * Shortcut: fixed sample text, chosen by intensity band, instead of a generated
 * story. Replace with the real server call in R2/R3; this whole file goes then.
 */

import { CAST, getCharacter } from '../shared/cast';
import { parseTimeline, type Intensity, type Timeline } from '../shared/timeline';

/** Resolve a cast id at authoring time, failing loudly if it drifts from CAST. */
function castId(id: string): string {
  const character = getCharacter(id);
  if (!character) {
    throw new Error(`Sample timeline references unknown cast id: ${id}`);
  }
  return character.id;
}

const everyCharacterId = CAST.map((character) => character.id);

/** The quieter story: intensity 1-2 (unsettling / eerie). */
const mildTimeline: unknown = {
  title: 'The Day the Hallways Held Their Breath',
  beats: [
    {
      id: 'beat-1',
      diaryLines: [
        'Dear diary, today the school felt wrong in a way I could not point to.',
        'Mr. Veyle smiled at the register for a second too long.',
      ],
      thoughts: [{ characterId: castId('teacher'), thought: 'Keep the voice soft. They must not notice the lid slipping.' }],
      mapEffects: [{ characterId: castId('teacher'), effect: 'flicker' }],
    },
    {
      id: 'beat-2',
      diaryLines: ['Pim kept staring at the back wall and writing, writing, writing.'],
      surpriseLine: 'He turned his notebook to me. Page one was just my name, over and over.',
      thoughts: [{ characterId: castId('classmate'), thought: 'It comes on Thursday. Nobody reads past page one.' }],
      mapEffects: [{ characterId: castId('classmate'), effect: 'flicker' }],
    },
    {
      id: 'beat-3',
      diaryLines: ['Old Mr. Hesk was mopping the same clean spot by the boiler room all afternoon.'],
      thoughts: [{ characterId: castId('janitor'), thought: 'It always comes back by morning. Always has.' }],
      mapEffects: [{ characterId: castId('janitor'), effect: 'lockedDoorCracks' }],
    },
  ],
  affectedCharacterIds: [castId('teacher'), castId('classmate'), castId('janitor')],
};

/** The louder story: intensity 4-5 (horrifying / gory). */
const intenseTimeline: unknown = {
  title: 'The Night the School Ate Its Own',
  beats: [
    {
      id: 'beat-1',
      diaryLines: [
        'Dear diary, the kindness came off Mr. Veyle like a mask tonight.',
        'Underneath there was something that had been hungry a very long time.',
      ],
      surpriseLine: 'He said my name and the lights went the colour of blood.',
      thoughts: [{ characterId: castId('teacher'), thought: 'The lid is off. Let them see what the lullaby was for.' }],
      mapEffects: [{ characterId: castId('teacher'), effect: 'bloodstain' }],
    },
    {
      id: 'beat-2',
      diaryLines: ['Auntie Mei kept ladling, kept smiling, and the pot would not stop steaming.'],
      surpriseLine: 'The recipe needs feeding, she sang, and the canteen doors locked themselves.',
      thoughts: [{ characterId: castId('auntie'), thought: 'Eat up, sweetheart. The old recipe is so very hungry today.' }],
      mapEffects: [{ characterId: castId('auntie'), effect: 'bloodstain' }],
    },
    {
      id: 'beat-3',
      diaryLines: ['Nurse Halloway read the next name off her ledger before anyone was even hurt.'],
      surpriseLine: 'Then the sickbay lights died and two of them did not blink again.',
      thoughts: [{ characterId: castId('nurse'), thought: 'The tally climbs. I already knew whose name was next.' }],
      mapEffects: [{ characterId: castId('nurse'), effect: 'kaputEyes' }],
    },
    {
      id: 'beat-4',
      diaryLines: ['Principal Oorde stood in her office and would not let the routine bend, even now.'],
      thoughts: [{ characterId: castId('principal'), thought: 'One crack in the rules and all of it gets out. Hold. Hold.' }],
      mapEffects: [{ characterId: castId('principal'), effect: 'lockedDoorCracks' }],
    },
  ],
  affectedCharacterIds: [castId('teacher'), castId('auntie'), castId('nurse'), castId('principal')],
};

/** The middle story: intensity 3 (frightening). */
const midTimeline: unknown = {
  title: 'The Afternoon Something Woke Up',
  beats: [
    {
      id: 'beat-1',
      diaryLines: [
        'Dear diary, Mr. Veyle forgot to be gentle for a whole minute today.',
        'Whatever answered the register instead of him had no name for mine.',
      ],
      thoughts: [{ characterId: castId('teacher'), thought: 'Soothe them. The hungry thing can wait until the bell.' }],
      mapEffects: [{ characterId: castId('teacher'), effect: 'flicker' }],
    },
    {
      id: 'beat-2',
      diaryLines: ['Pim slid a page across the desk. It was today, already written, already over.'],
      surpriseLine: 'The last line was the sound the lights make right before they go out.',
      thoughts: [{ characterId: castId('classmate'), thought: 'It is close now. Closer than page two.' }],
      mapEffects: [{ characterId: castId('classmate'), effect: 'kaputEyes' }],
    },
    {
      id: 'beat-3',
      diaryLines: ['Old Mr. Hesk stopped mopping and pressed his ear to the locked boiler-room door.'],
      thoughts: [{ characterId: castId('janitor'), thought: 'It is awake. No key fits anymore, and it knows.' }],
      mapEffects: [{ characterId: castId('janitor'), effect: 'lockedDoorCracks' }],
    },
  ],
  affectedCharacterIds: [castId('teacher'), castId('classmate'), castId('janitor')],
};

/**
 * Pick a canned timeline by intensity band and run it through the real schema
 * validator, exactly as the server would before sending a response. Throws
 * (loudly, by design) if an authored sample ever drifts out of the contract.
 */
export function getSampleTimeline(intensity: Intensity): Timeline {
  const raw = intensity <= 2 ? mildTimeline : intensity >= 4 ? intenseTimeline : midTimeline;
  return parseTimeline(raw);
}

export { everyCharacterId };

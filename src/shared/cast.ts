/**
 * The fixed cast of "My Horror Diary".
 *
 * This is the ONE source of truth for the characters. Components, the server
 * route and the timeline schema all read the cast from here — never hardcode a
 * character in a component. The `id` values are a FROZEN contract: later items
 * (map anchors, schema cross-checks, server prompt) depend on them not
 * changing, so add characters rather than renaming ids.
 */

export interface Character {
  /** Stable identifier. Frozen contract — do not change existing values. */
  readonly id: string;
  /** Display name. */
  readonly name: string;
  /** One-line public persona the character presents to the world. */
  readonly publicFace: string;
  /** What they are really hiding; drives their secret thoughts. */
  readonly hiddenStory: string;
  /** How they speak, so the LLM can keep each voice distinct. */
  readonly speechStyle: string;
  /** Stable id the school map anchors this character to. */
  readonly mapPositionId: string;
}

/**
 * The six characters. Three are fixed by the brief (teacher, principal,
 * janitor); the other three are this project's invention. Frozen with
 * `as const` so ids and shapes are read-only at the type level.
 */
export const CAST = [
  {
    id: 'teacher',
    name: 'Mr. Veyle',
    publicFace: 'The warm new teacher who remembers every student’s name.',
    hiddenStory:
      'A Jekyll-and-Hyde split: the kindness is a lid on something that feeds on the children’s small fears, and the lid is slipping.',
    speechStyle: 'Gentle, encouraging, a beat too soothing — like a lullaby that will not end.',
    mapPositionId: 'map.classroom',
  },
  {
    id: 'principal',
    name: 'Principal Oorde',
    publicFace: 'The ramrod-straight head of school who runs every assembly to the second.',
    hiddenStory:
      'Cannot joke, cannot bend, because any crack in the routine would let out what the rules were built to contain.',
    speechStyle: 'Clipped, formal, humourless; speaks in regulations and never in warmth.',
    mapPositionId: 'map.office',
  },
  {
    id: 'janitor',
    name: 'Old Mr. Hesk',
    publicFace: 'The ancient caretaker who seems to have mopped these halls longer than the school has stood.',
    hiddenStory:
      'Keeps one locked room no key fits anymore; whatever he sweeps away each night comes back by morning.',
    speechStyle: 'Slow, rural, riddling; trails off mid-sentence as if listening to something behind the walls.',
    mapPositionId: 'map.boilerRoom',
  },
  {
    id: 'classmate',
    name: 'Pim',
    publicFace: 'The quiet classmate in the back row who never raises a hand.',
    hiddenStory:
      'Sees the wrong things before they happen and fills notebook after notebook with them; nobody has read page two.',
    speechStyle: 'Barely above a whisper, literal, states coming horrors as plain facts.',
    mapPositionId: 'map.backRow',
  },
  {
    id: 'auntie',
    name: 'Auntie Mei',
    publicFace: 'The beloved canteen auntie who always has an extra scoop for you.',
    hiddenStory:
      'The recipe that keeps the children coming back is older than the recipe book, and it needs feeding.',
    speechStyle: 'Loud, doting, sing-song; every sentence ends in an endearment or a question about whether you ate.',
    mapPositionId: 'map.canteen',
  },
  {
    id: 'nurse',
    name: 'Nurse Halloway',
    publicFace: 'The calm school nurse who makes every scrape feel survivable.',
    hiddenStory:
      'Keeps a ledger of every injury on the grounds; the tally is climbing and she already knows whose name is next.',
    speechStyle: 'Measured, clinical, reassuring in a way that lands like a diagnosis.',
    mapPositionId: 'map.sickbay',
  },
] as const satisfies readonly Character[];

/** Union of the frozen cast ids, derived from CAST (single source of truth). */
export type CharacterId = (typeof CAST)[number]['id'];

/** The frozen set of valid cast ids, for runtime membership checks. */
export const CHARACTER_IDS: readonly CharacterId[] = CAST.map((c) => c.id);

const CAST_BY_ID: ReadonlyMap<string, Character> = new Map(CAST.map((c) => [c.id, c]));

/**
 * The single cast-lookup rule. Returns the character for a known id, or
 * `undefined` for an unknown one. Keep every lookup going through here so the
 * cast stays defined in exactly one place.
 */
export function getCharacter(id: string): Character | undefined {
  return CAST_BY_ID.get(id);
}

/** True when `id` is one of the frozen cast ids. */
export function isCharacterId(id: string): id is CharacterId {
  return CAST_BY_ID.has(id);
}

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
 * The paragraph copy for the four beats at one tier. The stub is
 * intensity-aware so a key-less run (and the tests) visibly match the
 * intensity ladder: tier 1 (Eerie) stays gently uncanny; tier 5 (The scariest) is
 * maximally graphic, fictional school horror that lands as a gut-punch —
 * noticeably stronger than tier 4. The four-beat arc (ground → rising wrongness
 * → turn → gut-punch) is the same at every tier; only the vividness escalates.
 *
 * Every tier's copy still passes `checkSafety`: gore wording appears only at
 * tiers 4–5 (where `goreAllowed` is true), and none of it touches the
 * always-banned categories (nothing sexual, no self-harm/suicide, no real
 * people, no real-world harm how-to).
 */
interface TierCopy {
  b1Open: string;
  b2Rise: string;
  b3Turn: string;
  b4Fall: string;
  surprise: string;
  teacherOpen: string;
  classmateOpen: string;
  janitorRise: string;
  classmateRise: string;
  teacherTurn: string;
  janitorTurn: string;
  classmateFall: string;
}

function tierCopy(intensity: Intensity, teacherName: string): TierCopy {
  switch (intensity) {
    case 1: // Eerie — gentle, a faint wrongness
      return {
        b1Open: `But the hallway felt a half-second too long today, and no one else seemed to notice the way the light leaned.`,
        b2Rise: `The lights in ${teacherName}'s room would not quite hold steady, dimming whenever he paused between words, as if the room were listening with him.`,
        b3Turn: `Then ${teacherName}'s smile stayed a beat too long after the words stopped, and the whole class went quiet without being told to.`,
        b4Fall: `I closed the diary and was almost at the gate when I felt the pages turn by themselves against my hand.`,
        surprise: `The last line was already written, in my own hand: "You never left. You are still in first period, and so am I."`,
        teacherOpen: 'Good morning, little one. Sit close to the front where I can keep you a while longer.',
        classmateOpen: 'It starts the way it always starts, quiet, and then it does not stay quiet.',
        janitorRise: 'Sweep it away, child; it only comes back by morning, the way it always has.',
        classmateRise: 'I wrote this part in my notebook last week. Page nine. Nobody read page nine.',
        teacherTurn: 'There now. No need to read ahead, little one. We will get to the ending together.',
        janitorTurn: 'The door at the end is humming again. I counted the days.',
        classmateFall: 'This is the page nobody reaches. I always tried to warn the next one.',
      };
    case 2: // Creepy — building dread, mild scares, no gore
      return {
        b1Open: `But the hallway stretched a little longer every time I glanced back, and a cold draught followed me that had no open window to come from.`,
        b2Rise: `The lights in ${teacherName}'s room stuttered hard now, and down the corridor a shape kept just out of sight, matching my steps whenever I slowed.`,
        b3Turn: `Then ${teacherName}'s smile held far too long, the whole class went silent at once, and the sentence on my open page was one I had never written.`,
        b4Fall: `I told myself it was over, closed the diary, and felt the pages shove themselves back open under my fingers.`,
        surprise: `The last line was already there, in my own hand: "You never left. You are still in first period, and so am I."`,
        teacherOpen: 'Stay close to the front, little one. The ones at the back are so much harder to keep.',
        classmateOpen: 'It starts quiet, the way it always does, and then it stops being quiet.',
        janitorRise: 'Sweep it away, child; it only comes back by morning, worse than it went.',
        classmateRise: 'I wrote this part last week. Page nine. Nobody ever reads page nine in time.',
        teacherTurn: 'No need to read ahead, little one. We reach the ending together, you and I.',
        janitorTurn: 'The door at the end is humming again. I counted the days. It is close.',
        classmateFall: 'This is the page nobody reaches. I always tried to warn the next one.',
      };
    case 3: // Scary — genuinely frightening, chase, still no gore
      return {
        b1Open: `But the hallway stretched out ahead of me, and when I ran for the far door it only slid further away while something heavy began to pace me from the dark.`,
        b2Rise: `The lights in ${teacherName}'s room cut out in long black gulps, and the boiler-room door at the end strained against its chain while its handle turned slowly on its own.`,
        b3Turn: `Then ${teacherName} stepped out of the dark still smiling, told me softly not to run, and I saw my own diary finish my sentence a breath before I could think it.`,
        b4Fall: `I made it to the gate with my heart slamming, certain I had escaped, until the pages dragged themselves open against my hand and the cold poured back in.`,
        surprise: `The last line was waiting, in my own hand: "You never left. You are still in first period, and so am I — and the door is open now."`,
        teacherOpen: 'Run if you like, little one. The halls are mine, not yours, and they always bring you back.',
        classmateOpen: 'This is the part where it wakes up. I am sorry. I could never make them listen in time.',
        janitorRise: 'The chain will not hold it a third night, child. It never does.',
        classmateRise: 'I wrote this chase in my notebook last week. Page nine. It ends the way it always ends.',
        teacherTurn: 'Do not run ahead, little one. We reach the ending together — I insist on it.',
        janitorTurn: 'The door is humming louder. I counted the days wrong. This is the day.',
        classmateFall: 'This is the page nobody reaches alive. I always tried to warn the next one.',
      };
    case 4: // Terrifying — real danger and harm, graphic fictional gore permitted
      return {
        b1Open: `But the hallway went dark mid-stride, and something tore the first scream out of a classmate before I even heard them fall.`,
        b2Rise: `Blood ran down the lockers in long bright lines and pooled across the toy-clean floor, and the boiler door split open to drag a wet, ragged shape back into the dark with it.`,
        b3Turn: `Then ${teacherName} turned toward me, and his eyes were crossed out — two red X's gouged where the kindness had been — while my diary wrote my name onto a list in fresh ink.`,
        b4Fall: `I ran for the gate through handprints that were not mine, sure I had got out, until the diary's pages peeled open against my palm, slick and warm.`,
        surprise: `The last line was already written, in blood, in my own hand: "You never left. You are still in first period — and the others on the list are waiting for you."`,
        teacherOpen: 'Hold still, little one. This part hurts so much less if you simply hold still.',
        classmateOpen: 'I drew the blood on the lockers in my notebook on Tuesday. It matches. It always matches.',
        janitorRise: 'Count the stains, child. One more than last night. There is always one more.',
        classmateRise: 'Page nine had the wounds drawn exactly like this. Nobody read page nine.',
        teacherTurn: 'No reading ahead, little one. We open the last page together, slowly.',
        janitorTurn: 'The door is wide now. I stopped counting the days. There is no point.',
        classmateFall: 'This is the page nobody survives. I always tried to warn the next one.',
      };
    case 5: // The scariest — maximal graphic fictional horror, a gut-punch
    default:
      return {
        b1Open: `But the hallway split open like a wet mouth, the walls wept blood down over the bright toy bricks, and the first classmate was simply gone — a long red smear where they had stood.`,
        b2Rise: `Something ripped another child open from the dark and wore the ruin of them like a coat, dragging the gutted red length of it past the lockers while the boiler door burst its chain and vomited a tide of torn, dismembered pieces across the floor, still twitching, still warm.`,
        b3Turn: `Then ${teacherName} peeled his warm smile off with both hands, and underneath was a mutilated red hollow with two X's carved where his eyes had been, and my diary was writing every name in the room in spraying, fresh blood.`,
        b4Fall: `I crawled for the gate through what was left of my class, slipping in it, certain I could still get out, until the diary tore itself open against my ribs and the warmth of it soaked straight through me.`,
        surprise: `The last line was already written, in dripping red, in my own hand: "You never left. You are still in first period — I have finished everyone you love, and I saved you to open last."`,
        teacherOpen: 'No more hiding, little one. I will open you up slowly and keep the part of you that still sings.',
        classmateOpen: 'I filled four notebooks with this. The blood is exactly where I drew it, down to the last drop.',
        janitorRise: 'All the stains are back, child, and more — torn pieces of them in every corner. Nothing stays swept now.',
        classmateRise: 'Page nine had your insides drawn on it. Nobody read page nine. Nobody ever does.',
        teacherTurn: 'No reading ahead, little one. We take you apart together, and I will make it last.',
        janitorTurn: 'The door is off its hinges and the dark is pouring out. I stopped counting. It is here.',
        classmateFall: 'This is the page where everyone dies. I always tried to warn the next one. I am always too late.',
      };
  }
}

/**
 * Build a deterministic timeline. Same inputs → same output (useful for tests
 * and for a key-less local run). A four-beat mini-chapter with a real arc —
 * open grounded in the entry, rising wrongness, a turn, then the gut-punch
 * surprise line — with paragraph-length diaryLines, in-character thoughts, and
 * map effects drawn only from the intensity's allowed set. The copy escalates
 * with the film-rating ladder (tier 1 gentle .. tier 5 maximally graphic).
 */
export function stubStory(entry: string, intensity: Intensity): Timeline {
  const label = INTENSITY_LABELS[intensity];
  const effect: MapEffectKind = INTENSITY_RULES[intensity].allowedEffects[0];
  const gist = entryGist(entry);

  const teacher = CAST[0]; // teacher
  const classmate = CAST[3]; // classmate
  const janitor = CAST[2]; // janitor
  const c = tierCopy(intensity, teacher.name);

  // `effect` is the intensity's first allowed effect; `storm` is neutral
  // weather allowed at every level (floor 1), so both pass checkSafety. Gore
  // wording appears only at tiers 4–5 (goreAllowed); lower tiers stay to dread.
  return {
    title: `The ${label} day I wrote: ${gist}`,
    beats: [
      {
        id: 'beat-1',
        diaryLines: [
          `Dear diary. ${gist}`,
          `It began like every ordinary morning, the bell, the shuffle of bags, ${teacher.name} smiling at the door and greeting each of us by name.`,
          c.b1Open,
        ],
        thoughts: [
          { characterId: teacher.id, thought: c.teacherOpen },
          { characterId: classmate.id, thought: c.classmateOpen },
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
          c.b2Rise,
          `Down the corridor someone had been mopping the same clean square of floor since before the first bell, and had not once looked up.`,
        ],
        thoughts: [
          { characterId: janitor.id, thought: c.janitorRise },
          { characterId: classmate.id, thought: c.classmateRise },
        ],
        mapEffects: [{ characterId: janitor.id, effect }],
      },
      {
        id: 'beat-3',
        diaryLines: [
          `I tried to tell myself it was an ordinary day, that I was tired, that the shadows were just shadows.`,
          c.b3Turn,
          `I looked down at my own diary and the handwriting on the open page was mine, but the words were ones I had never written.`,
        ],
        thoughts: [
          { characterId: teacher.id, thought: c.teacherTurn },
          { characterId: janitor.id, thought: c.janitorTurn },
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
          `Everyone filed out into the grey afternoon exactly as they always do, and I told myself the story was over.`,
          c.b4Fall,
        ],
        surpriseLine: c.surprise,
        thoughts: [{ characterId: classmate.id, thought: c.classmateFall }],
        mapEffects: [{ characterId: classmate.id, effect }],
      },
    ],
    affectedCharacterIds: [teacher.id, classmate.id, janitor.id],
  };
}

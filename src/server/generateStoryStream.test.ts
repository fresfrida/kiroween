import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHARACTER_IDS } from '../shared/cast';
import type { Timeline } from '../shared/timeline';

// No network, no key: the model's streamed text and the moderation answer are
// driven by each test.
vi.mock('./llmClient', () => ({
  callLlm: vi.fn(),
  streamLlm: vi.fn(),
  usingStub: vi.fn(() => true),
}));
vi.mock('./moderation', () => ({ isFlagged: vi.fn(async () => false) }));

import { streamLlm } from './llmClient';
import { isFlagged } from './moderation';
import { generateStoryStream, TimelineScanner, type StreamLine } from './generateStory';

const mockedStream = vi.mocked(streamLlm);
const mockedFlagged = vi.mocked(isFlagged);
const id = CHARACTER_IDS[0];

function beat(n: number, line = `Dear diary, beat ${n} {with "braces" and \\\\ escapes}.`) {
  return {
    id: `beat-${n}`,
    diaryLines: [line],
    thoughts: [{ characterId: id, thought: `Thought ${n}.` }],
    mapEffects: [{ characterId: id, effect: 'flicker' as const }],
  };
}

function story(n = 3, over: Partial<Timeline> = {}): Timeline {
  return { title: 'A quiet, wrong morning', beats: Array.from({ length: n }, (_, i) => beat(i + 1)), affectedCharacterIds: [id], ...over };
}

/** Yield the JSON text in awkward small pieces (splits strings and escapes). */
function pieces(text: string, size = 7) {
  return async function* () {
    for (let i = 0; i < text.length; i += size) yield text.slice(i, i + size);
  };
}

async function run(input: unknown = { entry: 'I went to class.', intensity: 1 }) {
  const lines: StreamLine[] = [];
  await generateStoryStream(input, (l) => lines.push(l));
  return lines;
}

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  mockedStream.mockReset();
  mockedFlagged.mockReset();
  mockedFlagged.mockResolvedValue(false);
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

/** The gate codes logged during the run. */
const codes = () => warn.mock.calls.map((c) => String(c[0]));

/** A truncated done line (brief 02e D1). */
const truncatedDone = (ids: string[]) => ({
  done: true,
  truncated: true,
  affectedCharacterIds: ids,
  timing: expect.objectContaining({ attempts: 1 }),
});

describe('TimelineScanner (finds each finished beat in the arriving text)', () => {
  it('reports the title and every beat in order, across any chunk split, ignoring braces inside strings', () => {
    const t = story(3);
    const text = JSON.stringify(t);
    for (const size of [1, 3, 17, text.length]) {
      const s = new TimelineScanner();
      const got: string[] = [];
      for (let i = 0; i < text.length; i += size) {
        s.feed(text.slice(i, i + size));
        got.push(...s.takeBeats());
      }
      expect(s.title).toBe(t.title);
      expect(got.map((g) => JSON.parse(g))).toEqual(t.beats);
    }
  });

  it('only reports objects directly inside the root "beats" array', () => {
    const s = new TimelineScanner();
    s.feed(JSON.stringify({ title: 'x', other: [{ a: 1 }], beats: [beat(1)], affectedCharacterIds: [] }));
    expect(s.takeBeats()).toHaveLength(1);
  });
});

describe('generateStoryStream (brief 02e item 4)', () => {
  it('writes the title, then each beat in order, then done with durations only', async () => {
    mockedStream.mockImplementation(pieces(JSON.stringify(story(3))));
    const lines = await run();
    expect(lines[0]).toEqual({ title: 'A quiet, wrong morning' });
    expect(lines.slice(1, 4)).toEqual([{ beat: beat(1) }, { beat: beat(2) }, { beat: beat(3) }]);
    const done = lines[4] as Extract<StreamLine, { done: true }>;
    expect(done.done).toBe(true);
    expect(done.affectedCharacterIds).toEqual([id]);
    expect(Object.keys(done.timing).sort()).toEqual(['attempts', 'firstBeatMs', 'moderationMs', 'totalMs']);
    expect(done.timing.attempts).toBe(1);
    expect(lines).toHaveLength(5);
  });

  it('a beat that fails the schema is never written; the story ends at its last good beat (D1, no retry)', async () => {
    const t = story(3);
    const bad = { ...t, beats: [t.beats[0], { ...t.beats[1], mapEffects: [{ characterId: 'nobody', effect: 'flicker' }] }, t.beats[2]] };
    mockedStream.mockImplementation(pieces(JSON.stringify(bad)));
    const lines = await run();
    expect(lines).toEqual([{ title: t.title }, { beat: t.beats[0] }, truncatedDone([id])]);
    expect(mockedStream).toHaveBeenCalledTimes(1);
    expect(codes()).toEqual(['[story-gate] schema']);
  });

  it('a beat that fails checkSafety is never written (gore below intensity 4); the code names the pattern', async () => {
    const t = story(2);
    const unsafe = { ...t, beats: [t.beats[0], beat(2, 'There was blood on the floor.')] };
    mockedStream.mockImplementation(pieces(JSON.stringify(unsafe)));
    const lines = await run();
    expect(lines.some((l) => 'beat' in l && l.beat.id === 'beat-2')).toBe(false);
    expect(lines.at(-1)).toEqual(truncatedDone([id]));
    expect(codes()).toEqual(['[story-gate] safety:gore:\\bblood(?:y|ied|stain)?\\b']);
  });

  it('a whole story that is invalid at the end ends at its last good beat (final-invalid)', async () => {
    mockedStream.mockImplementation(pieces(JSON.stringify(story(2)) + ' trailing words'));
    const lines = await run();
    expect(lines.filter((l) => 'beat' in l)).toHaveLength(2);
    expect(lines.at(-1)).toEqual(truncatedDone([id]));
    expect(codes()).toEqual(['[story-gate] final-invalid']);
  });

  it('the shortened story derives affectedCharacterIds from the written beats\' effects', async () => {
    const [a, b] = CHARACTER_IDS;
    const t = story(3);
    const two = {
      ...t,
      beats: [
        { ...t.beats[0], mapEffects: [{ characterId: b, effect: 'flicker' as const }] },
        { ...t.beats[1], mapEffects: [{ characterId: a, effect: 'flicker' as const }, { characterId: b, effect: 'flicker' as const }] },
        beat(3, 'gore'),
      ],
      affectedCharacterIds: [a, b],
    };
    mockedStream.mockImplementation(pieces(JSON.stringify(two)));
    const lines = await run();
    expect(lines.at(-1)).toEqual(truncatedDone([b, a]));
  });

  it('reason codes are short and carry no entry or story text', async () => {
    const entry = 'My secret school day with Ms Tan.';
    const t = story(3, { title: 'The secret title' });
    const bad = { ...t, beats: [t.beats[0], beat(2, 'Secret line with blood.'), t.beats[2]] };
    mockedStream.mockImplementation(pieces(JSON.stringify(bad)));
    await run({ entry, intensity: 1 });
    mockedStream.mockImplementation(pieces('not json at all'));
    await run({ entry, intensity: 2 });
    const logged = codes();
    expect(logged.length).toBeGreaterThan(0);
    for (const line of logged) {
      expect(line).toMatch(/^\[story-gate\] (schema|safety:\S+|ceiling|final-invalid|mismatch|upstream|before-first-beat:\S+)$/);
      for (const secret of ['secret', 'Secret', 'Ms Tan', t.title, 'Dear diary', 'Thought']) expect(line).not.toContain(secret);
    }
    expect(logged).toContain('[story-gate] before-first-beat:final-invalid');
  });

  it('retries once, silently, when the story fails before any beat was written', async () => {
    const unsafeFirst = story(2, { beats: [beat(1, 'blood everywhere'), beat(2)] });
    mockedStream.mockImplementationOnce(pieces(JSON.stringify(unsafeFirst))).mockImplementationOnce(pieces(JSON.stringify(story(2))));
    const lines = await run();
    expect(mockedStream).toHaveBeenCalledTimes(2);
    expect(lines[0]).toEqual({ title: 'A quiet, wrong morning' });
    expect(lines.filter((l) => 'beat' in l)).toHaveLength(2);
    expect((lines.at(-1) as Extract<StreamLine, { done: true }>).timing.attempts).toBe(2);
  });

  it('two misses before any beat: only the in-theme error is written', async () => {
    mockedStream.mockImplementation(pieces('not json at all'));
    const lines = await run();
    expect(mockedStream).toHaveBeenCalledTimes(2);
    expect(lines).toEqual([{ error: true, message: expect.any(String) }]);
  });

  it('a flagged entry gets nothing but the in-theme error, even when the story was quick', async () => {
    let release!: (v: boolean) => void;
    mockedFlagged.mockImplementation(() => new Promise<boolean>((r) => (release = r)));
    mockedStream.mockImplementation(async function* () {
      setTimeout(() => release(true), 5); // moderation answers while beats wait
      yield JSON.stringify(story(3)).slice(0, 400); // beat 1 is finished in here
      yield JSON.stringify(story(3)).slice(400);
    });
    const lines = await run();
    expect(lines).toEqual([{ error: true, message: expect.any(String) }]);
  });

  it('holds finished beats until moderation answers "not flagged"', async () => {
    let release!: (v: boolean) => void;
    mockedFlagged.mockImplementation(() => new Promise<boolean>((r) => (release = r)));
    const lines: StreamLine[] = [];
    const text = JSON.stringify(story(2));
    mockedStream.mockImplementation(async function* () {
      yield text;
    });
    const p = generateStoryStream({ entry: 'I went to class.', intensity: 1 }, (l) => lines.push(l));
    await new Promise((r) => setTimeout(r, 5));
    expect(lines).toEqual([]);
    release(false);
    await p;
    expect(lines[0]).toEqual({ title: 'A quiet, wrong morning' });
  });

  it('an invalid request or an over-long entry is refused before any call', async () => {
    expect(await run({ entry: '', intensity: 1 })).toEqual([{ error: true, message: expect.any(String) }]);
    expect(await run({ entry: 'x'.repeat(2001), intensity: 1 })).toEqual([{ error: true, message: expect.any(String) }]);
    expect(mockedStream).not.toHaveBeenCalled();
  });

  it('a 7th beat ends the story at beat 6 (the beat ceiling)', async () => {
    mockedStream.mockImplementation(pieces(JSON.stringify(story(7))));
    const lines = await run();
    expect(lines.filter((l) => 'beat' in l)).toHaveLength(6);
    expect(lines.at(-1)).toEqual(truncatedDone([id]));
    expect(codes()).toEqual(['[story-gate] ceiling']);
  });
});

describe('generateStoryStream lead (brief 02f item 7)', () => {
  it('an unknown lead id gets only the in-theme error, before any call', async () => {
    expect(await run({ entry: 'I went to class.', intensity: 2, leadCharacterId: 'ghost' })).toEqual([
      { error: true, message: expect.any(String) },
    ]);
    expect(mockedStream).not.toHaveBeenCalled();
  });

  it('a valid lead reaches the prompt; no lead sends no lead line', async () => {
    mockedStream.mockImplementation(pieces(JSON.stringify(story(2))));
    await run({ entry: 'I went to class.', intensity: 2, leadCharacterId: 'classmate' });
    await run({ entry: 'I went to class.', intensity: 2 });
    const systemOf = (call: number) => (mockedStream.mock.calls[call][0] as { content: string }[])[0].content;
    expect(systemOf(0)).toContain('The visitor chose Pim (id "classmate") to lead this story.');
    expect(systemOf(1)).not.toContain('to lead this story');
  });
});

describe('generateStoryStream with repeated beat ids (02f)', () => {
  it('a story whose beats share one id streams whole and ends normally, not truncated', async () => {
    const t = story(3);
    const same = { ...t, beats: t.beats.map((b) => ({ ...b, id: 'classmate' })) };
    mockedStream.mockImplementation(pieces(JSON.stringify(same)));
    const lines = await run();
    expect(lines.filter((l) => 'beat' in l)).toHaveLength(3);
    const done = lines.at(-1) as Extract<StreamLine, { done: true }>;
    expect(done.done).toBe(true);
    expect('truncated' in done).toBe(false);
    expect(codes()).toEqual([]);
  });
});

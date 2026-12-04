import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHARACTER_IDS } from '../shared/cast';
import { httpStoryProvider, readStoryStream } from './storyApi';

const id = CHARACTER_IDS[0];
const beat = (n: number) => ({ id: `b${n}`, diaryLines: [`line ${n}`], thoughts: [], mapEffects: [] });

/** A byte stream of NDJSON lines, split at odd places like a real network. */
function ndjson(lines: unknown[], split = 9): ReadableStream<Uint8Array> {
  const text = lines.map((l) => JSON.stringify(l)).join('\n') + '\n';
  const bytes = new TextEncoder().encode(text);
  let i = 0;
  return new ReadableStream({
    pull(c) {
      if (i >= bytes.length) return c.close();
      c.enqueue(bytes.slice(i, i + split));
      i += split;
    },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('readStoryStream (brief 02e item 4)', () => {
  it('hands each beat over in order as it arrives, then returns the full validated story', async () => {
    const onPartial = vi.fn();
    const r = await readStoryStream(
      ndjson([{ title: 'T' }, { beat: beat(1) }, { beat: beat(2) }, { done: true, affectedCharacterIds: [id], timing: {} }]),
      { onPartial },
    );
    expect(onPartial.mock.calls.map((c) => c[0].beats.map((b: { id: string }) => b.id))).toEqual([['b1'], ['b1', 'b2']]);
    expect(r).toEqual({ ok: true, timeline: { title: 'T', beats: [beat(1), beat(2)], affectedCharacterIds: [id] } });
  });

  it('a beat that fails the schema is never handed over', async () => {
    const onPartial = vi.fn();
    const r = await readStoryStream(ndjson([{ title: 'T' }, { beat: { id: 'b1', diaryLines: [] } }]), { onPartial });
    expect(onPartial).not.toHaveBeenCalled();
    expect(r.ok).toBe(false);
  });

  it('an error line before any beat is a plain error (the Story Bank fallback applies)', async () => {
    const r = await readStoryStream(ndjson([{ error: true, message: 'The ink ran dry.' }]));
    expect(r).toEqual({ ok: false, kind: 'error', message: 'The ink ran dry.' });
  });

  it('an error line after beats is "broken": the shown beats stay, nothing to save', async () => {
    const r = await readStoryStream(ndjson([{ title: 'T' }, { beat: beat(1) }, { error: true, message: 'The ink ran dry.' }]));
    expect(r).toEqual({ ok: false, kind: 'broken', message: 'The ink ran dry.' });
  });

  it('a retract error after beat 1 takes the shown beat down: a plain error (brief 12 A1)', async () => {
    const r = await readStoryStream(
      ndjson([{ title: 'T' }, { beat: beat(1) }, { error: true, message: 'The ink ran dry.', retract: true }]),
    );
    expect(r).toEqual({ ok: false, kind: 'error', message: 'The ink ran dry.' });
  });

  it('a truncated done is a normal ending: the shortened story, validated, to be saved (brief 02e D1)', async () => {
    const r = await readStoryStream(
      ndjson([{ title: 'T' }, { beat: beat(1) }, { beat: beat(2) }, { done: true, truncated: true, affectedCharacterIds: [id], timing: {} }]),
    );
    expect(r).toEqual({ ok: true, truncated: true, timeline: { title: 'T', beats: [beat(1), beat(2)], affectedCharacterIds: [id] } });
  });

  it('a truncated story that fails as one story keeps its gated beats with a normal ending, marked unsaved', async () => {
    const r = await readStoryStream(
      ndjson([{ title: 'T' }, { beat: beat(1) }, { done: true, truncated: true, affectedCharacterIds: ['nobody'], timing: {} }]),
    );
    expect(r).toEqual({ ok: true, truncated: true, unsaved: true, timeline: { title: 'T', beats: [beat(1)], affectedCharacterIds: [] } });
  });

  it('a done line that is not marked truncated and fails validation is still never a story', async () => {
    const r = await readStoryStream(ndjson([{ title: 'T' }, { beat: beat(1) }, { done: true, affectedCharacterIds: ['nobody'] }]));
    expect(r).toEqual({ ok: false, kind: 'broken', message: expect.any(String) });
  });

  it('a stream that ends without "done" is never saved', async () => {
    const r = await readStoryStream(ndjson([{ title: 'T' }, { beat: beat(1) }]));
    expect(r.ok).toBe(false);
  });

  it('the provider reads a stream by its content type, and still parses plain JSON as before', async () => {
    const timeline = { title: 'T', beats: [beat(1)], affectedCharacterIds: [] };
    vi.stubGlobal('fetch', vi.fn(async () => new Response(ndjson([{ title: 'T' }, { beat: beat(1) }, { done: true, affectedCharacterIds: [] }]), {
      status: 200,
      headers: { 'content-type': 'application/x-ndjson; charset=utf-8' },
    })));
    const onPartial = vi.fn();
    expect(await httpStoryProvider.generate({ entry: 'x', intensity: 1 }, { onPartial })).toEqual({ ok: true, timeline });
    expect(onPartial).toHaveBeenCalledTimes(1);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(timeline), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })));
    expect(await httpStoryProvider.generate({ entry: 'x', intensity: 1 })).toEqual({ ok: true, timeline });
  });
});

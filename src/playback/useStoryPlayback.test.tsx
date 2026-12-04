import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStoryPlayback } from './useStoryPlayback';
import type { Timeline } from '../shared/timeline';

const timeline: Timeline = {
  title: 'T',
  beats: [
    { id: 'b1', diaryLines: ['l1', 'l2'], surpriseLine: 's1', thoughts: [], mapEffects: [] },
    { id: 'b2', diaryLines: ['l3'], thoughts: [], mapEffects: [] },
  ],
  affectedCharacterIds: [],
};

describe('useStoryPlayback', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('skip reveals the current beat, then jumps to the end', () => {
    const { result } = renderHook(() => useStoryPlayback(timeline));
    expect(result.current.index).toBe(0);

    act(() => result.current.skip()); // reveal beat 1 fully (lines + surprise)
    expect(result.current.revealedLines).toBe(2);
    expect(result.current.isSurprise).toBe(true);

    act(() => result.current.skip()); // jump to last beat, fully revealed
    expect(result.current.index).toBe(1);
    expect(result.current.atEnd).toBe(true);
    expect(result.current.isPlaying).toBe(false);
  });

  it('replay restarts the same story from its first line and plays', () => {
    const { result } = renderHook(() => useStoryPlayback(timeline));
    act(() => result.current.skip());
    act(() => result.current.skip());
    expect(result.current.atEnd).toBe(true);
    act(() => result.current.replay());
    expect(result.current.atEnd).toBe(false);
    expect(result.current.index).toBe(0);
    expect(result.current.revealedLines).toBe(0);
    expect(result.current.isPlaying).toBe(true);
  });

  it('advances through beats in order while playing', async () => {
    const { result } = renderHook(() => useStoryPlayback(timeline));
    // Step the timers in chunks; each chunk lets the effect reschedule.
    for (let i = 0; i < 10 && result.current.index < 1; i++) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
    }
    expect(result.current.index).toBe(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
    expect(result.current.atEnd).toBe(true);
  });

  it('resets when the timeline changes', () => {
    const { result, rerender } = renderHook(({ t }: { t: Timeline | null }) => useStoryPlayback(t), {
      initialProps: { t: timeline },
    });
    act(() => result.current.skip());
    act(() => result.current.skip());
    expect(result.current.index).toBe(1);

    const next: Timeline = { ...timeline, title: 'T2', beats: [timeline.beats[0]] };
    act(() => rerender({ t: next }));
    expect(result.current.index).toBe(0);
    expect(result.current.total).toBe(1);
  });

  it('streaming: shows line 1 at once, waits on the last arrived beat, then resumes when the next lands (brief 02e)', async () => {
    const b1 = { id: 'b1', diaryLines: ['l1', 'l2'], thoughts: [], mapEffects: [] };
    const b2 = { id: 'b2', diaryLines: ['l3'], thoughts: [], mapEffects: [] };
    const one: Timeline = { title: 'T', beats: [b1], affectedCharacterIds: [] };
    const two: Timeline = { title: 'T', beats: [b1, b2], affectedCharacterIds: [] };
    const { result, rerender } = renderHook(({ t, streaming }) => useStoryPlayback(t, { storyKey: 'k', streaming }), {
      initialProps: { t: one, streaming: true },
    });
    // The first line shows without the usual LINE_MS wait.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(result.current.revealedLines).toBe(1);
    // Caught up with the only arrived beat: waiting, not ended, still playing.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(result.current.index).toBe(0);
    expect(result.current.waiting).toBe(true);
    expect(result.current.atEnd).toBe(false);
    expect(result.current.isPlaying).toBe(true);
    // Beat 2 lands (same story key): playback keeps its place and carries on.
    rerender({ t: two, streaming: true });
    expect(result.current.revealedLines).toBe(2);
    for (let i = 0; i < 10 && result.current.index < 1; i++) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
    }
    expect(result.current.index).toBe(1);
    // The story is complete: it ends normally.
    rerender({ t: two, streaming: false });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(result.current.atEnd).toBe(true);
    expect(result.current.waiting).toBe(false);
  });
});


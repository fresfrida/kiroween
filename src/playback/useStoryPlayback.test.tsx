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
});

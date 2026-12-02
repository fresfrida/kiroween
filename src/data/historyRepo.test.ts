import { beforeEach, describe, expect, it } from 'vitest';
import { localStorageHistoryRepo, type DiaryEntry } from './historyRepo';
import type { Timeline } from '../shared/timeline';

const timeline: Timeline = {
  title: 'A test day',
  beats: [{ id: 'b1', diaryLines: ['line'], thoughts: [], mapEffects: [] }],
  affectedCharacterIds: [],
};

function entry(id: string, createdAt: string): DiaryEntry {
  return { id, entry: 'hi', intensity: 2, timeline, createdAt };
}

describe('localStorageHistoryRepo', () => {
  beforeEach(() => localStorage.clear());

  it('round-trips save / get / list newest first', () => {
    localStorageHistoryRepo.save(entry('a', '2026-01-01T00:00:00.000Z'));
    localStorageHistoryRepo.save(entry('b', '2026-02-01T00:00:00.000Z'));
    expect(localStorageHistoryRepo.get('a')?.id).toBe('a');
    expect(localStorageHistoryRepo.list().map((e) => e.id)).toEqual(['b', 'a']);
  });

  it('updates in place by id (no duplicate)', () => {
    localStorageHistoryRepo.save(entry('a', '2026-01-01T00:00:00.000Z'));
    localStorageHistoryRepo.save({ ...entry('a', '2026-01-01T00:00:00.000Z'), entry: 'changed' });
    expect(localStorageHistoryRepo.list()).toHaveLength(1);
    expect(localStorageHistoryRepo.get('a')?.entry).toBe('changed');
  });

  it('hides with a marker instead of deleting', () => {
    localStorageHistoryRepo.save(entry('a', '2026-01-01T00:00:00.000Z'));
    localStorageHistoryRepo.hide('a');
    expect(localStorageHistoryRepo.list()).toHaveLength(0); // not listed
    expect(localStorageHistoryRepo.get('a')?.hidden).toBe(true); // still stored
  });
});

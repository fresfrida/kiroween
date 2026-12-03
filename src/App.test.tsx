import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import type { HistoryRepo } from './data/historyRepo';
import type { Timeline } from './shared/timeline';

const timeline: Timeline = {
  title: 'A test day at school',
  beats: [{ id: 'b1', diaryLines: ['Dear diary, today began.'], thoughts: [], mapEffects: [] }],
  affectedCharacterIds: [],
};

// Mock the production orchestrator so no network/stub delay is involved. This is
// the seam App now calls (produceStory chooses Live AI vs Story Bank).
vi.mock('./lib/produceStory', () => ({
  produceStory: vi.fn(async () => ({ ok: true as const, timeline, source: 'live' as const })),
}));

function fakeRepo(): HistoryRepo {
  const store = new Map<string, import('./data/historyRepo').DiaryEntry>();
  return {
    list: () => [...store.values()].filter((e) => !e.hidden).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    save: (e) => void store.set(e.id, e),
    get: (id) => store.get(id),
    hide: (id) => {
      const e = store.get(id);
      if (e) store.set(id, { ...e, hidden: true });
    },
  };
}

describe('App', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders the editorial hero headline and the wordmark', () => {
    render(<App repo={fakeRepo()} />);
    // The editorial re-skin: the H1 is the diary-ish headline; the wordmark
    // "My Horror Diary" is the top-bar brand link (not the headline).
    expect(screen.getByRole('heading', { name: /dear diary, it turns/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my horror diary/i })).toBeInTheDocument();
  });

  it('submits the journal form and plays the returned story', async () => {
    render(<App repo={fakeRepo()} />);

    fireEvent.change(screen.getByLabelText(/your school day/i), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /a test day at school/i })).toBeInTheDocument();
    });
  });
});

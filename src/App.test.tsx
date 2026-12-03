import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

  it('renders the wordmark as the one h1 and the open book waiting (no header title card)', () => {
    const { container } = render(<App repo={fakeRepo()} />);
    // R17: the header holds ONLY the wordmark, and it is the page's one h1.
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent(/my horror diary/i);
    expect(screen.getByRole('link', { name: /my horror diary/i })).toBeInTheDocument();
    // The old title card (second "Open the diary" + headline) is gone.
    expect(screen.queryByRole('link', { name: /open the diary/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /dear diary, it turns/i })).not.toBeInTheDocument();
    // The open two-leaf book is on screen before any story, waiting.
    const book = container.querySelector('.reading-view') as HTMLElement;
    expect(book).toHaveAttribute('data-status', 'empty');
    expect(container.querySelector('.diary__leaf--left')).toHaveTextContent('Dear diary…');
    expect(container.querySelector('.diary__leaf--right')).not.toBeNull();
  });

  it('keeps the open book on screen with the entry and the error on the page when the story fails', async () => {
    const { produceStory } = await import('./lib/produceStory');
    vi.mocked(produceStory).mockResolvedValueOnce({ ok: false, kind: 'error', message: 'The ink ran dry.' });
    const { container } = render(<App repo={fakeRepo()} />);

    fireEvent.change(screen.getByLabelText(/your school day/i), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The diary refused to write.');
    expect(alert).toHaveTextContent('The ink ran dry.');
    expect(container.querySelector('.reading-view')).toHaveAttribute('data-status', 'error');
    // The visitor's entry stays on the LEFT page.
    expect(container.querySelector('.diary__leaf--left')).toHaveTextContent('I went to class.');
    // "Try again" returns the waiting book.
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(container.querySelector('.reading-view')).toHaveAttribute('data-status', 'empty');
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

describe('App — write mode and play mode', () => {
  beforeEach(() => vi.clearAllMocks());

  it('goes to play mode with the story, and "Write another entry" returns to the form as left, focused', async () => {
    const { container } = render(<App repo={fakeRepo()} />);
    const shell = container.querySelector('.app-shell') as HTMLElement;
    expect(shell).toHaveAttribute('data-mode', 'write');

    fireEvent.change(screen.getByLabelText(/your school day/i), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));
    await screen.findByRole('heading', { name: /a test day at school/i });
    expect(shell).toHaveAttribute('data-mode', 'play');
    const panel = screen.getByRole('group', { name: 'Their thoughts' });
    expect(panel.querySelectorAll('.persona-card')).toHaveLength(6);

    fireEvent.click(within(panel).getByRole('button', { name: /write another entry/i }));
    expect(shell).toHaveAttribute('data-mode', 'write');
    const entry = screen.getByLabelText(/your school day/i);
    expect(entry).toHaveValue('I went to class.');
    expect(entry).toHaveFocus();
    // The story stays in the book.
    expect(screen.getByRole('heading', { name: /a test day at school/i })).toBeInTheDocument();
  });

  it('"Back to the story" returns to play mode without submitting, and only shows after "Write another entry"', async () => {
    const { produceStory } = await import('./lib/produceStory');
    const { container } = render(<App repo={fakeRepo()} />);
    const shell = container.querySelector('.app-shell') as HTMLElement;
    // Not offered before any story.
    expect(screen.queryByRole('button', { name: /back to the story/i })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/your school day/i), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));
    await screen.findByRole('heading', { name: /a test day at school/i });
    // jsdom's default window is landscape, so this is the stage: "Write another
    // entry" is the write drawer's handle (the panel's own button is CSS-hidden).
    const handle = container.querySelector('.drawer-handle[aria-controls="drawer-write"]') as HTMLButtonElement;
    expect(handle).toHaveTextContent('Write another entry');
    fireEvent.click(handle);
    expect(shell).toHaveAttribute('data-mode', 'write');
    expect(container.querySelector('#drawer-write')).toHaveAttribute('data-drawer', 'open');

    fireEvent.click(screen.getByRole('button', { name: /back to the story/i }));
    expect(shell).toHaveAttribute('data-mode', 'play');
    expect(screen.getByRole('group', { name: 'Their thoughts' })).toBeInTheDocument();
    expect(produceStory).toHaveBeenCalledTimes(1);
  });

  it('while the story loads, the panel shows the loading line and the button is disabled', async () => {
    const { produceStory } = await import('./lib/produceStory');
    vi.mocked(produceStory).mockImplementationOnce(() => new Promise(() => {}));
    const { container } = render(<App repo={fakeRepo()} />);
    fireEvent.change(screen.getByLabelText(/your school day/i), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));
    expect(container.querySelector('.app-shell')).toHaveAttribute('data-mode', 'play');
    const panel = screen.getByRole('group', { name: 'Their thoughts' });
    expect(within(panel).getByRole('button', { name: /write another entry/i })).toBeDisabled();
    expect(within(panel).getByRole('status')).toHaveTextContent(/writing back|searching/i);
  });
});

describe('App — school map switch (VITE_SHOW_SCHOOL_MAP)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('shows the school map by default', () => {
    const { container } = render(<App repo={fakeRepo()} />);
    expect(screen.getByRole('region', { name: /school map/i })).toBeInTheDocument();
    expect(container.querySelector('.page-main--no-map')).toBeNull();
  });

  it('with the switch off, leaves the map out and keeps book -> write -> bank', () => {
    vi.stubEnv('VITE_SHOW_SCHOOL_MAP', 'false');
    const { container } = render(<App repo={fakeRepo()} />);
    expect(screen.queryByRole('region', { name: /school map/i })).not.toBeInTheDocument();
    expect(container.querySelector('.school-map')).toBeNull();
    expect(container.querySelector('.page-main--no-map')).not.toBeNull();
    const regions = Array.from(container.querySelectorAll('.page-main > .region')).map((r) => r.getAttribute('aria-label'));
    expect(regions).toEqual(['The diary', "Write tonight's entry", 'Story bank']);
  });
});

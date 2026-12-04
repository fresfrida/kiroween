import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import type { HistoryRepo } from './data/historyRepo';
import type { Timeline } from './shared/timeline';
import { CHARACTER_IDS } from './shared/cast';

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

// jsdom's default window is landscape, so App renders on the stage: the entry
// text box is written ON the diary's left page, labelled by "Your entry".
const entryBox = () => screen.getByRole('textbox', { name: /your entry/i });

const withWindow = (width: number, height: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
};
const original = { w: window.innerWidth, h: window.innerHeight };
afterEach(() => withWindow(original.w, original.h));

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
    // Write mode on the stage: the left page holds the entry text box.
    const left = container.querySelector('.diary__leaf--left') as HTMLElement;
    expect(within(left).getByRole('textbox', { name: /your entry/i })).toHaveAttribute('placeholder', expect.stringMatching(/^Dear diary/));
    expect(container.querySelector('.diary__leaf--right')).not.toBeNull();
  });

  it('keeps the open book on screen with the entry and the error on the page when the story fails', async () => {
    const { produceStory } = await import('./lib/produceStory');
    vi.mocked(produceStory).mockResolvedValueOnce({ ok: false, kind: 'error', message: 'The ink ran dry.' });
    const { container } = render(<App repo={fakeRepo()} />);

    fireEvent.change(entryBox(), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The diary refused to write.');
    expect(alert).toHaveTextContent('The ink ran dry.');
    expect(container.querySelector('.reading-view')).toHaveAttribute('data-status', 'error');
    // The visitor's entry stays on the LEFT page (write mode: in the text box).
    expect(within(container.querySelector('.diary__leaf--left') as HTMLElement).getByRole('textbox')).toHaveValue('I went to class.');
    // "Try again" returns the waiting book.
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(container.querySelector('.reading-view')).toHaveAttribute('data-status', 'empty');
  });

  it('submits the journal form and plays the returned story', async () => {
    render(<App repo={fakeRepo()} />);

    fireEvent.change(entryBox(), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /a test day at school/i })).toBeInTheDocument();
    });
  });
});

describe('App — write mode and play mode', () => {
  beforeEach(() => vi.clearAllMocks());

  it('goes to play mode with the story, and "New entry" is a clean slate: an empty, focused box, lead and intensity kept (brief 12 B2)', async () => {
    const { container } = render(<App repo={fakeRepo()} />);
    const shell = container.querySelector('.app-shell') as HTMLElement;
    expect(shell).toHaveAttribute('data-mode', 'write');

    fireEvent.change(entryBox(), { target: { value: 'I went to class.' } });
    fireEvent.click(container.querySelector('#lead-nurse') as HTMLInputElement);
    fireEvent.click(screen.getByRole('radio', { name: /^Level 4/ }));
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));
    await screen.findByRole('heading', { name: /a test day at school/i });
    expect(shell).toHaveAttribute('data-mode', 'play');
    const panel = screen.getByRole('group', { name: 'Their thoughts' });
    expect(panel.querySelectorAll('.persona-card')).toHaveLength(6);

    fireEvent.click(within(panel).getByRole('button', { name: /^new entry$/i }));
    expect(shell).toHaveAttribute('data-mode', 'write');
    const entry = entryBox();
    expect(entry).toHaveValue('');
    expect(entry).toHaveFocus();
    // The visitor's settings stay as last picked.
    expect(container.querySelector('#lead-nurse')).toBeChecked();
    expect(screen.getByRole('radio', { name: /^Level 4/ })).toBeChecked();
    // The story stays in the book.
    expect(screen.getByRole('heading', { name: /a test day at school/i })).toBeInTheDocument();

    // A draft typed, then "Back to the story", then "New entry" again: blank again.
    fireEvent.change(entryBox(), { target: { value: 'half a thought' } });
    fireEvent.click(screen.getByRole('button', { name: /back to the story/i }));
    expect(shell).toHaveAttribute('data-mode', 'play');
    fireEvent.click(within(screen.getByRole('group', { name: 'Their thoughts' })).getByRole('button', { name: /^new entry$/i }));
    expect(entryBox()).toHaveValue('');
  });

  it('"Back to the story" returns to play mode without submitting, and only shows after "New entry"', async () => {
    const { produceStory } = await import('./lib/produceStory');
    const { container } = render(<App repo={fakeRepo()} />);
    const shell = container.querySelector('.app-shell') as HTMLElement;
    // Not offered before any story.
    expect(screen.queryByRole('button', { name: /back to the story/i })).not.toBeInTheDocument();

    fireEvent.change(entryBox(), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));
    await screen.findByRole('heading', { name: /a test day at school/i });
    // jsdom's default window is landscape, so this is the stage: "Write another
    // entry" is the write drawer's handle (the panel's own button is CSS-hidden).
    const handle = container.querySelector('.drawer-handle[aria-controls="drawer-write"]') as HTMLButtonElement;
    expect(handle).toHaveTextContent('New entry');
    fireEvent.click(handle);
    expect(shell).toHaveAttribute('data-mode', 'write');
    expect(container.querySelector('#drawer-write')).toHaveAttribute('data-drawer', 'open');

    const back = screen.getByRole('button', { name: /back to the story/i });
    // The same control as the left drawers' (brief 12 B1): the pill, not a link.
    expect(back).toHaveClass('back-to-story');
    expect(back.textContent).not.toContain('←');
    fireEvent.click(back);
    expect(shell).toHaveAttribute('data-mode', 'play');
    expect(screen.getByRole('group', { name: 'Their thoughts' })).toBeInTheDocument();
    expect(produceStory).toHaveBeenCalledTimes(1);
  });

  it('while the story loads, the panel shows the loading line and the button is disabled', async () => {
    const { produceStory } = await import('./lib/produceStory');
    vi.mocked(produceStory).mockImplementationOnce(() => new Promise(() => {}));
    const { container } = render(<App repo={fakeRepo()} />);
    fireEvent.change(entryBox(), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));
    expect(container.querySelector('.app-shell')).toHaveAttribute('data-mode', 'play');
    const panel = screen.getByRole('group', { name: 'Their thoughts' });
    expect(within(panel).getByRole('button', { name: /^new entry$/i })).toBeDisabled();
    expect(within(panel).getByRole('status')).toHaveTextContent(/writing back|searching/i);
  });
});

describe('App — write on the page (brief 02d)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('on the stage: one text box, on the left page, labelled "Your entry", described by the drawer hint, focused', () => {
    const { container } = render(<App repo={fakeRepo()} />);
    const boxes = container.querySelectorAll('textarea#entry');
    expect(boxes).toHaveLength(1);
    const box = entryBox();
    expect(container.querySelector('.diary__leaf--left')).toContainElement(box);
    expect(box).toHaveAccessibleDescription('Write it plain directly on the journal.');
    expect(container.querySelector('#drawer-write')).toContainElement(document.getElementById('entry-hint'));
    expect(screen.queryByText('Your school day')).not.toBeInTheDocument();
    expect(box).toHaveFocus();
  });

  it('clicking the left page puts the visitor in the text box', () => {
    const { container } = render(<App repo={fakeRepo()} />);
    (document.activeElement as HTMLElement | null)?.blur();
    fireEvent.click(container.querySelector('.diary__leaf--left .diary__page-label') as HTMLElement);
    expect(entryBox()).toHaveFocus();
  });

  it('typing then toggling drawers and the mode keeps the text; submit sends the typed entry', async () => {
    const { produceStory } = await import('./lib/produceStory');
    const { container } = render(<App repo={fakeRepo()} />);
    fireEvent.change(entryBox(), { target: { value: 'I went to class.' } });
    const write = container.querySelector('.drawer-handle[aria-controls="drawer-write"]') as HTMLButtonElement;
    fireEvent.click(write);
    fireEvent.click(screen.getByRole('button', { name: 'Story Bank' }));
    fireEvent.click(write);
    fireEvent.click(screen.getByRole('radio', { name: /story bank/i }));
    fireEvent.click(screen.getByRole('radio', { name: /live ai/i }));
    expect(entryBox()).toHaveValue('I went to class.');
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));
    await screen.findByRole('heading', { name: /a test day at school/i });
    expect(vi.mocked(produceStory).mock.calls[0].slice(0, 3)).toEqual(['live', 'I went to class.', 2]);
    // Play mode: the left page shows the entry as written, no text box.
    const left = container.querySelector('.diary__leaf--left') as HTMLElement;
    expect(left).toHaveTextContent('I went to class.');
    expect(within(left).queryByRole('textbox')).toBeNull();
  });

  it('in the flow (portrait) the text box stays in the write card with its "Your school day" label', () => {
    withWindow(390, 844);
    const { container } = render(<App repo={fakeRepo()} />);
    const box = screen.getByLabelText(/your school day/i);
    expect(container.querySelector('.write-card')).toContainElement(box);
    expect(container.querySelector('.diary__leaf--left')).not.toContainElement(box);
    expect(container.querySelector('.diary__leaf--left')).toHaveTextContent('Dear diary…');
  });
});

describe('App — a live story streaming in (brief 02e)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('plays from beat 1 while the rest streams, and saves only the full story on "done"', async () => {
    const { produceStory } = await import('./lib/produceStory');
    let finish!: () => void;
    vi.mocked(produceStory).mockImplementationOnce(async (_m, _e, _i, _d, _s, live) => {
      live?.onPartial?.({ title: timeline.title, beats: timeline.beats });
      await new Promise<void>((r) => (finish = r));
      return { ok: true, timeline, source: 'live' };
    });
    const repo = fakeRepo();
    render(<App repo={repo} />);
    fireEvent.change(entryBox(), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));
    expect(await screen.findByRole('heading', { name: /a test day at school/i })).toBeInTheDocument();
    expect(repo.list()).toHaveLength(0); // not saved while it streams
    finish();
    await waitFor(() => expect(repo.list()).toHaveLength(1));
    expect(repo.list()[0].timeline).toEqual(timeline);
  });

  it('a story that broke off keeps its beats, ends with the in-theme line, and is not saved', async () => {
    const { produceStory } = await import('./lib/produceStory');
    vi.mocked(produceStory).mockImplementationOnce(async (_m, _e, _i, _d, _s, live) => {
      live?.onPartial?.({ title: timeline.title, beats: timeline.beats });
      return { ok: false, kind: 'broken', message: 'The ink ran dry.' };
    });
    const repo = fakeRepo();
    const { container } = render(<App repo={repo} />);
    fireEvent.change(entryBox(), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));
    expect(await screen.findByRole('heading', { name: /a test day at school/i })).toBeInTheDocument();
    await waitFor(() => expect(container.querySelector('.diary-broken')).toHaveTextContent('The ink ran dry.'));
    expect(repo.list()).toHaveLength(0);
  });
});

describe('App — a story ended at its last good beat (brief 02e D1)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('a truncated story is a normal ending: saved, and it replays from the Story Bank', async () => {
    const { produceStory } = await import('./lib/produceStory');
    vi.mocked(produceStory).mockImplementationOnce(async (_m, _e, _i, _d, _s, live) => {
      live?.onPartial?.({ title: timeline.title, beats: timeline.beats });
      return { ok: true, timeline, truncated: true, source: 'live' };
    });
    const repo = fakeRepo();
    const { container } = render(<App repo={repo} />);
    fireEvent.change(entryBox(), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));
    await waitFor(() => expect(repo.list()).toHaveLength(1));
    expect(repo.list()[0].timeline).toEqual(timeline);
    expect(container.querySelector('.diary-broken')).toBeNull();
    // Replays like any saved story.
    fireEvent.click(screen.getByRole('button', { name: /reopen a test day at school/i }));
    expect(await screen.findByRole('heading', { name: /a test day at school/i })).toBeInTheDocument();
    expect(container.querySelector('.diary-broken')).toBeNull();
  });

  it('an "unsaved" shortened story stays on the page with a normal ending and is not saved', async () => {
    const { produceStory } = await import('./lib/produceStory');
    vi.mocked(produceStory).mockImplementationOnce(async (_m, _e, _i, _d, _s, live) => {
      live?.onPartial?.({ title: timeline.title, beats: timeline.beats });
      return { ok: true, timeline, truncated: true, unsaved: true, source: 'live' };
    });
    const repo = fakeRepo();
    const { container } = render(<App repo={repo} />);
    fireEvent.change(entryBox(), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));
    expect(await screen.findByRole('heading', { name: /a test day at school/i })).toBeInTheDocument();
    await waitFor(() => expect(container.querySelector('.diary-writing')).toBeNull());
    expect(container.querySelector('.diary-broken')).toBeNull();
    expect(repo.list()).toHaveLength(0);
  });
});

describe('App — the thoughts panel after a story (brief 02f item 6)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('after the story ends, everyone who spoke shows their last thought (not only the last beat)', async () => {
    const two: Timeline = {
      title: 'Two voices',
      beats: [
        { id: 'b1', diaryLines: ['One.'], thoughts: [{ characterId: 'auntie', thought: 'The pot is boiling over.' }], mapEffects: [] },
        { id: 'b2', diaryLines: ['Two.'], thoughts: [{ characterId: 'nurse', thought: 'The scrape will not close.' }], mapEffects: [] },
      ],
      affectedCharacterIds: [],
    };
    const { produceStory } = await import('./lib/produceStory');
    vi.mocked(produceStory).mockImplementationOnce(async () => ({ ok: true, timeline: two, source: 'live' }));
    render(<App repo={fakeRepo()} />);
    fireEvent.change(entryBox(), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));
    expect(await screen.findByRole('heading', { name: /two voices/i })).toBeInTheDocument();
    const panel = await screen.findByRole('group', { name: 'Their thoughts' });
    // No skip button: let the real timers play the two beats out.
    await waitFor(() => expect(panel).toHaveTextContent('The scrape will not close.'), { timeout: 6000 });
    expect(panel).toHaveTextContent('The pot is boiling over.');
  }, 10000);
});

describe('App — who leads (brief 02f item 7)', () => {
  beforeEach(() => vi.clearAllMocks());
  const submit = () => {
    fireEvent.change(entryBox(), { target: { value: 'I went to class.' } });
    fireEvent.click(screen.getByRole('button', { name: /let the diary write back/i }));
  };
  const liveOpts = async () => {
    const { produceStory } = await import('./lib/produceStory');
    await waitFor(() => expect(produceStory).toHaveBeenCalled());
    return vi.mocked(produceStory).mock.calls[0];
  };

  it('"Surprise me" is the default and sends one of the six ids', async () => {
    render(<App repo={fakeRepo()} />);
    const picker = screen.getByRole('radiogroup', { name: 'Who leads tonight?' });
    expect(within(picker).getAllByRole('radio')).toHaveLength(7);
    expect(within(picker).getByRole('radio', { name: 'Surprise me' })).toBeChecked();
    submit();
    const [mode, , , , , live] = await liveOpts();
    expect(mode).toBe('live');
    expect(CHARACTER_IDS).toContain(live?.leadCharacterId);
  });

  it('picking Pim sends "classmate"', async () => {
    render(<App repo={fakeRepo()} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Pim' }));
    submit();
    expect((await liveOpts())[5]?.leadCharacterId).toBe('classmate');
  });

  it('Story Bank dims the picker with "Live AI only" and sends no lead', async () => {
    render(<App repo={fakeRepo()} />);
    fireEvent.click(screen.getByRole('radio', { name: /story bank/i }));
    expect(screen.getByText('Live AI only')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Pim' })).toBeDisabled();
    submit();
    const [mode, , , , , live] = await liveOpts();
    expect(mode).toBe('bank');
    expect(live?.leadCharacterId).toBeUndefined();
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
    expect(regions).toEqual(['The diary', 'Write an entry', 'Story bank']);
  });
});

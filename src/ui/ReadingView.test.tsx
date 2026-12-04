/**
 * Tests the vintage-diary centerpiece behaviours that CI's lint/typecheck/build
 * cannot prove: the soak is driven by the shared `diarySoak` rule (the `--soak`
 * custom property + the soaked-level text alternative), and the persona drawer
 * opens/closes by click and keyboard with the right aria state.
 *
 * Reduced motion is forced on via a matchMedia stub so the reveal lands on its
 * static end-state (phase `done`) with no shimmer/bloom, matching the one
 * reduced-motion gate in effects.css.
 */

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReadingView } from './ReadingView';
import { diarySoak } from '../shared/diarySoak';
import { CAST } from '../shared/cast';
import { scarPlan, splatterPlan } from '../shared/bloodSplatter';
import type { Intensity, Timeline } from '../shared/timeline';

function timelineWithThought(): Timeline {
  return {
    title: 'A quiet day that was not',
    beats: [
      {
        id: 'b1',
        diaryLines: ['Dear diary, today began.'],
        thoughts: [{ characterId: 'teacher', thought: 'Soon, little one.' }],
        mapEffects: [],
      },
    ],
    affectedCharacterIds: ['teacher'],
  };
}

/** Force prefers-reduced-motion so the reveal lands instantly on its end-state. */
function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: reduce && q.includes('reduce'),
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ReadingView — open spiral book (R16)', () => {
  it('splits content: the visitor entry on the LEFT leaf, the story on the RIGHT leaf', () => {
    stubReducedMotion(true);
    const { container } = render(
      <ReadingView
        timeline={timelineWithThought()}
        intensity={2}
        entry={'I went to class.\n\nThen I walked home.'}
      />,
    );
    const left = container.querySelector('.diary__leaf--left') as HTMLElement;
    const right = container.querySelector('.diary__leaf--right') as HTMLElement;
    expect(left).not.toBeNull();
    expect(right).not.toBeNull();
    // The visitor's own entry text is on the LEFT leaf (the "Your entry" page).
    expect(within(left).getByText('Your entry')).toBeInTheDocument();
    expect(within(left).getByText(/I went to class\./)).toBeInTheDocument();
    // The story (the beat's diary line + the title) is on the RIGHT leaf.
    expect(within(right).getByRole('heading', { name: /a quiet day that was not/i })).toBeInTheDocument();
    expect(within(right).getByText(/dear diary, today began\./i)).toBeInTheDocument();
    // The LEFT leaf never shows the story line (no text-over-text / no bleed).
    expect(within(left).queryByText(/dear diary, today began\./i)).not.toBeInTheDocument();
  });

  it('keeps the CSS spiral + gold corner markup (shown only on a non-photo book)', () => {
    stubReducedMotion(true);
    const { container } = render(<ReadingView timeline={timelineWithThought()} intensity={1} />);
    // No photographic backdrop <img> ships (the old journal-spread.png is gone).
    expect(container.querySelector('.diary__backdrop')).toBeNull();
    // The CSS spiral spine + at least one gold corner flourish are present.
    expect(container.querySelector('.diary__spiral')).not.toBeNull();
    expect(container.querySelector('.diary__corner')).not.toBeNull();
  });

  it('offers a real page-turn toggle between the entry and story leaves', () => {
    stubReducedMotion(true);
    render(<ReadingView timeline={timelineWithThought()} intensity={3} entry="hi" />);
    // The single-page (phone) toggle buttons are real, keyboard-operable controls.
    const story = screen.getByRole('button', { name: /^the story$/i });
    const entry = screen.getByRole('button', { name: /^your entry$/i });
    // Default shows the story leaf; clicking flips the aria-pressed state.
    expect(story).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(entry);
    expect(entry).toHaveAttribute('aria-pressed', 'true');
    expect(story).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('ReadingView — vintage diary soak', () => {
  it('sets the --soak custom property from the shared diarySoak rule for each level', () => {
    stubReducedMotion(true);
    for (const level of [1, 2, 3, 4, 5] as Intensity[]) {
      const { container, unmount } = render(
        <ReadingView timeline={timelineWithThought()} intensity={level} />,
      );
      const diary = container.querySelector('.diary') as HTMLElement;
      expect(diary).not.toBeNull();
      expect(diary.style.getPropertyValue('--soak')).toBe(String(diarySoak(level).strength));
      unmount();
    }
  });

  it('uses the brighter blood colour at the high levels (4-5), base blood below', () => {
    stubReducedMotion(true);
    const low = render(<ReadingView timeline={timelineWithThought()} intensity={2} />);
    expect(
      (low.container.querySelector('.diary') as HTMLElement).style.getPropertyValue('--soak-color'),
    ).toBe('var(--blood)');
    low.unmount();

    const high = render(<ReadingView timeline={timelineWithThought()} intensity={5} />);
    expect(
      (high.container.querySelector('.diary') as HTMLElement).style.getPropertyValue('--soak-color'),
    ).toBe('var(--blood-bright)');
  });

  it('lands on the static end-state (data-reveal="done") under reduced motion', () => {
    stubReducedMotion(true);
    const { container } = render(<ReadingView timeline={timelineWithThought()} intensity={3} />);
    expect((container.querySelector('.diary') as HTMLElement).getAttribute('data-reveal')).toBe('done');
  });

  it('exposes a text alternative for the soak level (never colour alone)', () => {
    stubReducedMotion(true);
    render(<ReadingView timeline={timelineWithThought()} intensity={5} />);
    // The soaked label comes from the shared rule; the level is spoken too.
    expect(screen.getByText(`The diary is ${diarySoak(5).label} (level 5).`)).toBeInTheDocument();
  });
});

describe('ReadingView — persona bookmark drawer', () => {
  it('is closed by default and opens on click, toggling aria-expanded', () => {
    stubReducedMotion(true);
    render(<ReadingView timeline={timelineWithThought()} intensity={3} />);
    const tab = screen.getByRole('button', { name: /their thoughts/i });
    expect(tab).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(tab);
    const reopened = screen.getByRole('button', { name: /close thoughts/i });
    expect(reopened).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows all six personas, with the current beat thought and a resting fallback', () => {
    stubReducedMotion(true);
    render(<ReadingView timeline={timelineWithThought()} intensity={3} />);
    fireEvent.click(screen.getByRole('button', { name: /their thoughts/i }));

    const group = screen.getByRole('group', { name: /thinking/i });
    for (const c of CAST) {
      expect(within(group).getByText(c.name)).toBeInTheDocument();
    }
    // The teacher has a thought this beat; it is shown in character.
    expect(within(group).getByText('Soon, little one.')).toBeInTheDocument();
  });

  it('closes on Escape (focus is not trapped)', () => {
    stubReducedMotion(true);
    render(<ReadingView timeline={timelineWithThought()} intensity={3} />);
    fireEvent.click(screen.getByRole('button', { name: /their thoughts/i }));
    expect(screen.getByRole('group', { name: /thinking/i })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: /thinking/i })).not.toBeInTheDocument();
  });
});

describe('ReadingView — the open book in every status (R17)', () => {
  it('empty: the two-leaf book with the date + "Dear diary…" left and a blank right page', () => {
    stubReducedMotion(true);
    const { container } = render(<ReadingView status="empty" intensity={2} />);
    const left = container.querySelector('.diary__leaf--left') as HTMLElement;
    const right = container.querySelector('.diary__leaf--right') as HTMLElement;
    expect(container.querySelector('.diary__spiral')).not.toBeNull();
    expect(left).toHaveTextContent('Dear diary…');
    // The right page waits: no title, no state copy, no story.
    expect(within(right).queryByRole('heading')).not.toBeInTheDocument();
    expect(right.querySelector('.page-state')).toBeNull();
    // No playback controls or persona drawer for a story that does not exist.
    expect(screen.queryByRole('group', { name: /story playback/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /their thoughts/i })).not.toBeInTheDocument();
    // On a narrow book, the leaf with words on it is the one shown.
    expect(screen.getByRole('button', { name: /^your entry$/i })).toHaveAttribute('aria-pressed', 'true');
  });

  it('loading: the entry on the left, the loading copy written on the right page as a status', () => {
    stubReducedMotion(true);
    const { container } = render(<ReadingView status="loading" intensity={3} entry="I ate lunch." />);
    expect(container.querySelector('.diary__leaf--left')).toHaveTextContent('I ate lunch.');
    const right = container.querySelector('.diary__leaf--right') as HTMLElement;
    const status = within(right).getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('the diary is writing back…');
    expect(status).toHaveTextContent('Ink is bleeding onto the page.');
    // Written on the paper, not in a Card box.
    expect(right.querySelector('.card')).toBeNull();
  });

  it('bank-loading and offline: their existing copy on the right page', () => {
    stubReducedMotion(true);
    const bank = render(<ReadingView status="bank-loading" intensity={1} entry="x" />);
    expect(within(bank.container).getByRole('status')).toHaveTextContent('searching the diary’s old pages…');
    bank.unmount();

    render(<ReadingView status="offline" intensity={1} entry="x" />);
    expect(screen.getByRole('status')).toHaveTextContent('You are offline.');
  });

  it('error: the message as an alert on the page, with a working "Try again"', () => {
    stubReducedMotion(true);
    const onRetry = vi.fn();
    render(<ReadingView status="error" intensity={2} entry="x" message="The ink ran dry." onRetry={onRetry} />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('The diary refused to write.');
    expect(alert).toHaveTextContent('The ink ran dry.');
    fireEvent.click(within(alert).getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('a waiting book still carries the soak for its level, with no reveal animation', () => {
    stubReducedMotion(false);
    const { container } = render(<ReadingView status="empty" intensity={4} />);
    const diary = container.querySelector('.diary') as HTMLElement;
    expect(diary.style.getPropertyValue('--soak')).toBe(String(diarySoak(4).strength));
    expect(diary.getAttribute('data-reveal')).toBe('done');
  });

  it('playing: the story plays exactly as before (title, lines, controls, drawer)', () => {
    stubReducedMotion(true);
    render(<ReadingView status="playing" timeline={timelineWithThought()} intensity={3} entry="hi" />);
    expect(screen.getByRole('heading', { name: /a quiet day that was not/i })).toBeInTheDocument();
    expect(screen.getByText(/dear diary, today began\./i)).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /story playback/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /their thoughts/i })).toBeInTheDocument();
  });

  it('puts the source badge (+ note) and the playback controls in one dock, after the book (brief 02)', () => {
    stubReducedMotion(true);
    const { container } = render(
      <ReadingView status="playing" timeline={timelineWithThought()} intensity={3} entry="hi" source="bank" note="the closest saved story (approximate match)." />,
    );
    const dock = container.querySelector('.reading-view__dock') as HTMLElement;
    expect(dock).not.toBeNull();
    expect(within(dock).getByText('Story Bank')).toBeInTheDocument();
    expect(within(dock).getByText('the closest saved story (approximate match).')).toBeInTheDocument();
    expect(within(dock).getByRole('group', { name: /story playback/i })).toBeInTheDocument();
    // The per-leaf pagers stay on their pages, never in the dock.
    expect(dock.querySelector('.diary__pager')).toBeNull();
    const book = container.querySelector('.diary__book') as HTMLElement;
    expect(book.compareDocumentPosition(dock) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('has no dock while the book waits for a story', () => {
    const { container } = render(<ReadingView status="empty" intensity={2} />);
    expect(container.querySelector('.reading-view__dock')).toBeNull();
  });
});

describe('ReadingView — the photo book (brief 01c)', () => {
  it("uses the Owner's blank journal picture as a decorative base under two text areas", () => {
    stubReducedMotion(true);
    const { container } = render(
      <ReadingView status="playing" timeline={timelineWithThought()} intensity={3} entry="I went to class." />,
    );
    const book = container.querySelector('.diary__book') as HTMLElement;
    expect(book).toHaveClass('diary__book--photo');
    const photo = book.querySelector('img.diary__photo') as HTMLImageElement;
    expect(photo).not.toBeNull();
    expect(photo.getAttribute('src')).toBe('/journal-open.webp');
    // Decoration only: empty alt and hidden from assistive tech (the text is real text).
    expect(photo).toHaveAttribute('alt', '');
    expect(photo).toHaveAttribute('aria-hidden', 'true');
    // The soak tints the two page areas only, one span per page, inside the book.
    expect(book.querySelectorAll('.diary__soak')).toHaveLength(2);
    // The text still lives in the two leaves laid over the picture.
    expect(within(book.querySelector('.diary__leaf--left') as HTMLElement).getByText('I went to class.')).toBeInTheDocument();
    expect(within(book.querySelector('.diary__leaf--right') as HTMLElement).getByText(/dear diary, today began\./i)).toBeInTheDocument();
  });
});

describe('ReadingView — blood splatter on the pages (brief 01 Part B)', () => {
  it('splatters both page areas while a story plays at level 2 and up', () => {
    stubReducedMotion(true);
    const { container } = render(<ReadingView status="playing" timeline={timelineWithThought()} intensity={5} />);
    const book = container.querySelector('.diary__book') as HTMLElement;
    const left = book.querySelector('svg.blood-splatter--left') as SVGSVGElement;
    const right = book.querySelector('svg.blood-splatter--right') as SVGSVGElement;
    expect(left).not.toBeNull();
    expect(right).not.toBeNull();
    // Exactly the drops the one rule hands out for one revealed beat.
    const plan = splatterPlan({ intensity: 5, beatsRevealed: 1, seed: 'A quiet day that was not' });
    expect(left.querySelectorAll('g.blood-drop')).toHaveLength(plan.left.length);
    expect(right.querySelectorAll('g.blood-drop')).toHaveLength(plan.right.length);
  });

  it('has no splatter at level 1', () => {
    stubReducedMotion(true);
    const { container } = render(<ReadingView status="playing" timeline={timelineWithThought()} intensity={1} />);
    expect(container.querySelector('.blood-splatter')).toBeNull();
  });

  it('has no splatter while the book waits (empty, loading, error)', () => {
    for (const status of ['empty', 'loading', 'error'] as const) {
      const { container, unmount } = render(<ReadingView status={status} intensity={5} entry="x" />);
      expect(container.querySelector('.blood-splatter')).toBeNull();
      unmount();
    }
  });
});

describe('ReadingView — a live story streaming in (brief 02e)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('under reduced motion, a caught-up streaming story shows the static "writing back" line, decorative (announced once by the loading state)', () => {
    stubReducedMotion(true);
    const { container } = render(<ReadingView timeline={timelineWithThought()} intensity={2} streaming />);
    const writing = container.querySelector('.diary__leaf--right .diary-writing') as HTMLElement;
    expect(writing).toHaveTextContent('the diary is writing back…');
    expect(writing).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('.diary__leaf--right')).toHaveTextContent('Dear diary, today began.');
  });

  it('the loading state before beat 1 is a polite status (one announcement)', () => {
    stubReducedMotion(true);
    render(<ReadingView status="loading" intensity={2} />);
    expect(screen.getByRole('status')).toHaveTextContent('the diary is writing back…');
  });

  it('a story that broke off ends the right page with the in-theme line', () => {
    stubReducedMotion(true);
    const { container } = render(<ReadingView timeline={timelineWithThought()} intensity={2} broken="The ink ran dry." />);
    expect(container.querySelector('.diary-writing')).toBeNull();
    expect(within(container.querySelector('.diary__leaf--right') as HTMLElement).getByRole('alert')).toHaveTextContent('The ink ran dry.');
  });
});


describe('ReadingView — scars from the saved stories (brief 02e item 3)', () => {
  afterEach(() => vi.unstubAllGlobals());
  const scars = [
    { id: 'new', intensity: 3 as Intensity },
    { id: 'old', intensity: 2 as Intensity },
  ];
  const scarNodes = (c: HTMLElement) => c.querySelectorAll('svg.blood-splatter--scars g.blood-scar').length;

  it('shows every saved story\'s drops in every mode, even while the book waits', () => {
    stubReducedMotion(true);
    const { container } = render(<ReadingView status="empty" intensity={1} scars={scars} />);
    const plan = scarPlan(scars);
    expect(scarNodes(container)).toBe(plan.left.length + plan.right.length);
    // At level 1 there is no story splatter, but the scars stay.
    const { container: playing } = render(<ReadingView timeline={timelineWithThought()} intensity={1} scars={scars} />);
    expect(scarNodes(playing)).toBe(5);
    expect(playing.querySelector('g.blood-drop')).toBeNull();
  });

  it('clean pages with no saved stories', () => {
    const { container } = render(<ReadingView status="empty" intensity={2} scars={[]} />);
    expect(container.querySelector('.blood-splatter--scars')).toBeNull();
  });

  it('the story just saved keeps its drops until its playback ends, then they fade in once', async () => {
    stubReducedMotion(true);
    const story = timelineWithThought();
    const { container, rerender } = render(<ReadingView timeline={story} intensity={2} scars={scars} freshScarId="new" streaming />);
    // Still playing (more may arrive): only the older story's drops.
    expect(scarNodes(container)).toBe(2);
    expect(container.querySelector('.blood-scar--fresh')).toBeNull();
    rerender(<ReadingView timeline={story} intensity={2} scars={scars} freshScarId="new" />);
    await waitFor(() => expect(scarNodes(container)).toBe(5), { timeout: 4000 });
    expect(container.querySelectorAll('g.blood-scar--fresh').length).toBe(3);
  });
});

describe('ReadingView: the left page follows a reopened log (brief 05b)', () => {
  const left = (c: HTMLElement) => c.querySelector('.diary__leaf--left') as HTMLElement;
  const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });

  it("shows the log's own entry and date, and switches when another log is opened", () => {
    const { container, rerender } = render(
      <ReadingView status="playing" timeline={timelineWithThought()} intensity={3}
        entry="SECOND ENTRY: the library door." entryDate="2026-11-28T09:00:00.000Z" />,
    );
    expect(left(container)).toHaveTextContent('SECOND ENTRY: the library door.');
    expect(left(container)).toHaveTextContent(fmt(new Date('2026-11-28T09:00:00.000Z')));
    rerender(
      <ReadingView status="playing" timeline={timelineWithThought()} intensity={3}
        entry="FIRST ENTRY: the canteen lights." entryDate="2026-11-20T09:00:00.000Z" />,
    );
    expect(left(container)).toHaveTextContent('FIRST ENTRY: the canteen lights.');
    expect(left(container)).not.toHaveTextContent('SECOND ENTRY');
    expect(left(container)).toHaveTextContent(fmt(new Date('2026-11-20T09:00:00.000Z')));
  });

  it("a new story (no log date) keeps today's date", () => {
    const { container } = render(<ReadingView status="playing" timeline={timelineWithThought()} intensity={3} entry="hi" />);
    expect(left(container)).toHaveTextContent(fmt(new Date()));
  });
});

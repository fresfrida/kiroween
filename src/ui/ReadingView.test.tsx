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

import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReadingView } from './ReadingView';
import { diarySoak } from '../shared/diarySoak';
import { CAST } from '../shared/cast';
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

  it('renders the CSS spiral + gold corners (recreated look, not a baked photo)', () => {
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

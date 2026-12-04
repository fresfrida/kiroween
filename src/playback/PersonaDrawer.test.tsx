import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PersonaDrawer } from './PersonaDrawer';
import { personaRows } from './personaRows';
import { CAST } from '../shared/cast';

const thoughts = [
  { characterId: 'nurse' as const, thought: 'The scrape will not close.' },
  { characterId: 'teacher' as const, thought: 'I remember your name.' },
];
const name = (id: string) => CAST.find((c) => c.id === id)!.name;

describe('PersonaDrawer — panel presentation', () => {
  it('is always open, titled, with the action on top and all six personas', () => {
    render(<PersonaDrawer presentation="panel" thoughts={[]} action={<button type="button">Write another entry</button>} />);
    const panel = screen.getByRole('group', { name: 'Their thoughts' });
    expect(within(panel).getByRole('button', { name: /write another entry/i })).toBeInTheDocument();
    expect(panel.querySelectorAll('.persona-card')).toHaveLength(6);
    // No tab in the panel presentation.
    expect(screen.queryByRole('button', { name: /their thoughts/i })).not.toBeInTheDocument();
  });

  it("lists this beat's speakers first, in the order they speak, and highlights only them", () => {
    const { container } = render(<PersonaDrawer presentation="panel" thoughts={thoughts} />);
    const cards = Array.from(container.querySelectorAll('.persona-card'));
    const names = cards.map((c) => c.querySelector('.persona-card__name')?.textContent);
    // The nurse speaks first in this beat, so she leads (not cast order).
    expect(names.slice(0, 2)).toEqual([name('nurse'), name('teacher')]);
    expect(cards.slice(0, 2).every((c) => c.classList.contains('is-speaking'))).toBe(true);
    expect(cards.slice(2).some((c) => c.classList.contains('is-speaking'))).toBe(false);
    expect(cards[1]).toHaveTextContent('I remember your name.');
    expect(cards[2].querySelector('.persona-card__thought')).toHaveClass('is-resting');
  });
});

describe('PersonaDrawer — drawer presentation', () => {
  it('opens from its tab, shows the same ordered list, and Escape closes it', () => {
    const { container } = render(<PersonaDrawer thoughts={thoughts} />);
    const tab = screen.getByRole('button', { name: /their thoughts/i });
    expect(tab).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(tab);
    expect(tab).toHaveAttribute('aria-expanded', 'true');
    expect(container.querySelector('.persona-card')).toHaveClass('is-speaking');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(tab).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('personaRows — everyone who spoke keeps a thought (brief 02f item 6)', () => {
  const t = (characterId: (typeof CAST)[number]['id'], thought: string) => ({ characterId, thought });
  const earlier = [t('auntie', 'Auntie 1'), t('principal', 'Principal 1'), t('auntie', 'Auntie 2'), t('nurse', 'Nurse 1')];

  it("each card carries the character's LATEST thought so far", () => {
    const rows = personaRows([t('classmate', 'Classmate now')], earlier);
    const by = new Map(rows.map((r) => [r.id, r]));
    expect(by.get('auntie')).toMatchObject({ thought: 'Auntie 2', state: 'earlier' });
    expect(by.get('principal')).toMatchObject({ thought: 'Principal 1', state: 'earlier' });
    expect(by.get('classmate')).toMatchObject({ thought: 'Classmate now', state: 'now' });
    expect(by.get('teacher')).toMatchObject({ thought: undefined, state: 'resting' });
    // A speaker now with an earlier thought shows the new one, lit.
    expect(personaRows([t('auntie', 'Auntie 3')], earlier).find((r) => r.id === 'auntie')).toMatchObject({ thought: 'Auntie 3', state: 'now' });
  });

  it('order: speakers now, then earlier speakers by first spoken, then the rest in cast order (never Mr. Veyle by default)', () => {
    const rows = personaRows([t('classmate', 'now')], earlier);
    const never = CAST.map((c) => c.id).filter((id) => !['classmate', 'auntie', 'principal', 'nurse'].includes(id));
    expect(rows.map((r) => r.id)).toEqual(['classmate', 'auntie', 'principal', 'nurse', ...never]);
    expect(rows).toHaveLength(6);
  });

  it('a lead who is not speaking comes right after the speakers', () => {
    const rows = personaRows([t('classmate', 'now')], earlier, 'janitor');
    expect(rows.map((r) => r.id).slice(0, 3)).toEqual(['classmate', 'janitor', 'auntie']);
    // An unknown lead id is ignored.
    expect(personaRows([], [], 'nobody').map((r) => r.id)).toEqual(CAST.map((c) => c.id));
  });

  it('the ended story: every character who spoke shows their last thought, the panel tags the earlier ones', () => {
    const { container } = render(<PersonaDrawer presentation="panel" thoughts={[t('classmate', 'Last beat')]} earlier={earlier} />);
    const cards = Array.from(container.querySelectorAll('.persona-card'));
    const spoke = cards.filter((c) => !c.querySelector('.persona-card__thought')?.classList.contains('is-resting'));
    expect(spoke).toHaveLength(4);
    expect(container.querySelectorAll('.persona-card.is-earlier')).toHaveLength(3);
    expect(container.querySelectorAll('.persona-card.is-earlier .persona-card__tag')).toHaveLength(3);
    expect(cards[1]).toHaveTextContent('Auntie 2');
  });
});

describe('the card chip (brief 02f item 8)', () => {
  it("every card shows its character's map sprite chip before the name, and the name matches the map label", () => {
    const { container } = render(<PersonaDrawer presentation="panel" thoughts={thoughts} />);
    for (const card of Array.from(container.querySelectorAll('.persona-card'))) {
      const nameEl = card.querySelector('.persona-card__name')!;
      const chip = nameEl.firstElementChild!;
      expect(chip).toHaveClass('char-chip');
      expect(chip).toHaveAttribute('aria-hidden', 'true');
      expect(chip.querySelector('.portrait img')).not.toBeNull(); // the portrait (brief 07), same seam as the map
      expect(CAST.map((c) => c.name)).toContain(nameEl.textContent?.replace(/earlier$/, ''));
    }
  });
});

describe('a thought shows the hidden side: speaking cards are sinister (brief 07b)', () => {
  const faces = (c: HTMLElement) =>
    Array.from(c.querySelectorAll('.persona-card')).map((card) => ({
      speaking: card.classList.contains('is-speaking'),
      earlier: card.classList.contains('is-earlier'),
      face: card.querySelector('.portrait')?.getAttribute('data-face'),
    }));

  it('shows every "now" card sinister and every earlier or resting card normal', () => {
    const earlier = [{ characterId: 'janitor' as const, thought: 'The chain will not hold.' }];
    const { container } = render(<PersonaDrawer presentation="panel" thoughts={thoughts} earlier={earlier} />);
    const rows = faces(container);
    expect(rows.filter((r) => r.speaking)).toHaveLength(2);
    expect(rows.filter((r) => r.earlier)).toHaveLength(1);
    for (const r of rows) expect(r.face).toBe(r.speaking ? 'sinister' : 'normal');
  });

  it('shows no sinister face before anyone thinks', () => {
    const { container } = render(<PersonaDrawer presentation="panel" thoughts={[]} />);
    expect(faces(container).every((r) => r.face === 'normal')).toBe(true);
  });
});

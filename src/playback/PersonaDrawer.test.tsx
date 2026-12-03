import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PersonaDrawer } from './PersonaDrawer';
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

  it("lists this beat's speakers first, in cast order, and highlights only them", () => {
    const { container } = render(<PersonaDrawer presentation="panel" thoughts={thoughts} />);
    const cards = Array.from(container.querySelectorAll('.persona-card'));
    const names = cards.map((c) => c.querySelector('.persona-card__name')?.textContent);
    // teacher comes before nurse in CAST, so it leads.
    expect(names.slice(0, 2)).toEqual([name('teacher'), name('nurse')]);
    expect(cards.slice(0, 2).every((c) => c.classList.contains('is-speaking'))).toBe(true);
    expect(cards.slice(2).some((c) => c.classList.contains('is-speaking'))).toBe(false);
    expect(cards[0]).toHaveTextContent('I remember your name.');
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

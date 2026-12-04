import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { IntensitySelector } from './IntensitySelector';
import { INTENSITY_LABELS } from '../shared/timeline';

describe('IntensitySelector (brief 02f item 5)', () => {
  it('labels the ladder Eerie .. The scariest', () => {
    expect(INTENSITY_LABELS).toEqual({ 1: 'Eerie', 2: 'Creepy', 3: 'Scary', 4: 'Terrifying', 5: 'The scariest' });
  });

  it('the pill reads "5 · The scariest" and each radio names its label', () => {
    render(<IntensitySelector value={5} onChange={vi.fn()} />);
    expect(screen.getByText('5 · The scariest')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Level 1, Eerie' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Level 5, The scariest' })).toBeChecked();
  });

  it('shows the two ends of the scale under the row, hidden from screen readers', () => {
    const { container } = render(<IntensitySelector value={3} onChange={vi.fn()} />);
    const ends = container.querySelector('.intensity__ends');
    expect(ends).toHaveAttribute('aria-hidden', 'true');
    expect([...ends!.children].map((c) => c.textContent)).toEqual(['Eerie', 'The scariest']);
  });

  it('never shows a film rating name', () => {
    const { container } = render(<IntensitySelector value={4} onChange={vi.fn()} />);
    expect(container.textContent).not.toMatch(/\bG\b|PG-13|R21|Mature|18\+/);
  });

  it('says under the row, always and at every level, that levels 4-5 are graphic (brief 12 A4)', () => {
    for (const level of [1, 3, 5] as const) {
      const { unmount } = render(<IntensitySelector value={level} onChange={vi.fn()} />);
      const note = screen.getByText('Levels 4-5: graphic horror and gore');
      expect(note).toBeVisible();
      // Screen readers hear it with the radios.
      expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-describedby', note.id);
      unmount();
    }
  });
});

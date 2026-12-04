import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BackToStory } from './BackToStory';

describe('BackToStory (brief 12 B1): one back control, a button, the drawer look', () => {
  it('is a button named "Back to the story" with a decorative "‹" chevron, no arrow', () => {
    const onClick = vi.fn();
    render(<BackToStory onClick={onClick} />);
    const btn = screen.getByRole('button', { name: 'Back to the story' });
    expect(btn).toHaveClass('back-to-story');
    expect(btn.querySelector('.back-to-story__chevron')).toHaveAttribute('aria-hidden', 'true');
    expect(btn.querySelector('.back-to-story__chevron')).toHaveTextContent('‹');
    expect(btn.textContent).not.toContain('←');
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

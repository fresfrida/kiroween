import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ThoughtLayer } from './ThoughtLayer';

describe('ThoughtLayer (the map card)', () => {
  it('shows the thoughts as a panel under the painting, never floating over it', () => {
    const { container } = render(<ThoughtLayer thoughts={[{ characterId: 'classmate', thought: 'Someone is behind me.' }]} />);
    expect(screen.getByLabelText('Character thoughts')).toHaveTextContent('Someone is behind me.');
    // in the flow under the painting: no absolutely placed layer over the map
    expect(container.querySelector('.thought-layer')).toBeNull();
    for (const b of Array.from(container.querySelectorAll('.thought-bubble'))) expect((b as HTMLElement).style.position).toBe('');
  });

  it('renders nothing without thoughts', () => {
    const { container } = render(<ThoughtLayer thoughts={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

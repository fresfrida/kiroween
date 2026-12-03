import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppShell } from './AppShell';

const shell = (mode?: 'write' | 'play') =>
  render(
    <AppShell
      mode={mode}
      write={<textarea aria-label="entry" defaultValue="kept text" />}
      thoughts={<div data-testid="panel">thoughts panel</div>}
      stage={<div>book</div>}
      aside={<div>map</div>}
      history={<div>bank</div>}
      intensity={2}
      soak={0}
    />,
  );

describe('AppShell modes', () => {
  it('write mode (the default): the write card beside the book, no thoughts panel', () => {
    const { container } = shell();
    expect(container.querySelector('.app-shell')).toHaveAttribute('data-mode', 'write');
    expect(screen.getByRole('region', { name: "Write tonight's entry" })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'entry' })).toBeVisible();
    expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
  });

  it('play mode: the thoughts panel takes the write column; the form stays mounted but hidden', () => {
    const { container } = shell('play');
    expect(container.querySelector('.app-shell')).toHaveAttribute('data-mode', 'play');
    const region = screen.getByRole('region', { name: 'Their thoughts' });
    expect(region).toContainElement(screen.getByTestId('panel'));
    // Hidden, not unmounted: what the visitor typed survives the round trip.
    const entry = container.querySelector('textarea') as HTMLTextAreaElement;
    expect(entry.value).toBe('kept text');
    expect(entry).not.toBeVisible();
    expect(screen.queryByRole('region', { name: "Write tonight's entry" })).not.toBeInTheDocument();
  });
});

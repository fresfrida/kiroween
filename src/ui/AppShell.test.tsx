import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { DiaryEntry } from '../data/historyRepo';
import { AppShell } from './AppShell';
import { HistoryDrawer } from './HistoryDrawer';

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

describe('AppShell Story Bank: stage card vs flow drawer (brief 02)', () => {
  const entry: DiaryEntry = {
    id: 'e1',
    entry: 'The music room was locked.',
    intensity: 3,
    createdAt: '2026-12-03T10:00:00.000Z',
    timeline: { title: 'The locked music room' } as DiaryEntry['timeline'],
  } as DiaryEntry;

  const withWindow = (width: number, height: number) => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
  };
  const original = { w: window.innerWidth, h: window.innerHeight };
  afterEach(() => withWindow(original.w, original.h));

  const bankShell = () =>
    render(
      <AppShell
        write={<div>write</div>}
        stage={<div>book</div>}
        history={<HistoryDrawer entries={[entry]} onOpen={() => {}} onHide={() => {}} />}
        intensity={2}
        soak={0}
      />,
    );

  it('on the stage (landscape) the Story Bank is a card listing the entries inline', () => {
    withWindow(1440, 810);
    const { container } = bankShell();
    expect(container.querySelector('.app-shell')).toHaveAttribute('data-layout', 'stage');
    const bank = screen.getByRole('region', { name: 'Story bank' });
    expect(bank.querySelector('details')).toBeNull();
    expect(within(bank).getByRole('heading', { name: /Story Bank/ })).toBeVisible();
    expect(within(bank).getByRole('button', { name: 'Reopen The locked music room' })).toBeVisible();
  });

  it('in the flow (portrait) the Story Bank stays the pill + drawer panel', () => {
    withWindow(390, 844);
    const { container } = bankShell();
    expect(container.querySelector('.app-shell')).toHaveAttribute('data-layout', 'flow');
    const bank = screen.getByRole('region', { name: 'Story bank' });
    const details = bank.querySelector('details.bank') as HTMLDetailsElement;
    expect(details).not.toBeNull();
    expect(details.open).toBe(false);
    expect(details.querySelector('summary.bank__trigger')).toHaveTextContent('Story Bank');
    expect(details.querySelectorAll('.history__card')).toHaveLength(1);
  });
});

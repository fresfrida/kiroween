import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DiaryEntry } from '../data/historyRepo';
import { AppShell } from './AppShell';
import { HistoryDrawer } from './HistoryDrawer';

const withWindow = (width: number, height: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
};
const original = { w: window.innerWidth, h: window.innerHeight };
afterEach(() => withWindow(original.w, original.h));

const shell = (mode?: 'write' | 'play', extra: Partial<ComponentProps<typeof AppShell>> = {}) =>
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
      {...extra}
    />,
  );

describe('AppShell modes (the portrait flow)', () => {
  it('write mode (the default): the write card under the book, no thoughts panel', () => {
    withWindow(390, 844);
    const { container } = shell();
    expect(container.querySelector('.app-shell')).toHaveAttribute('data-mode', 'write');
    expect(screen.getByRole('region', { name: 'Write an entry' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'entry' })).toBeVisible();
    expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
  });

  it('play mode: the thoughts panel takes the write column; the form stays mounted but hidden', () => {
    withWindow(390, 844);
    const { container } = shell('play');
    expect(container.querySelector('.app-shell')).toHaveAttribute('data-mode', 'play');
    const region = screen.getByRole('region', { name: 'Their thoughts' });
    expect(region).toContainElement(screen.getByTestId('panel'));
    // Hidden, not unmounted: what the visitor typed survives the round trip.
    const entry = container.querySelector('textarea') as HTMLTextAreaElement;
    expect(entry.value).toBe('kept text');
    expect(entry).not.toBeVisible();
    expect(screen.queryByRole('region', { name: 'Write an entry' })).not.toBeInTheDocument();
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

describe('AppShell drawers on the stage (brief 02c)', () => {
  const panel = (container: HTMLElement, id: string) => container.querySelector(`#${id}`) as HTMLElement;

  it('the flow has no drawers or handles', () => {
    withWindow(390, 844);
    const { container } = shell();
    expect(container.querySelector('.drawer-handles')).toBeNull();
    expect(container.querySelector('[data-drawer]')).toBeNull();
  });

  it('write mode: the write drawer is open, the left drawer closed', () => {
    withWindow(1440, 810);
    const { container } = shell('write');
    expect(container.querySelector('.app-shell')).toHaveAttribute('data-layout', 'stage');
    expect(panel(container, 'drawer-write')).toHaveAttribute('data-drawer', 'open');
    expect(panel(container, 'drawer-school')).toHaveAttribute('data-drawer', 'closed');
    expect(panel(container, 'drawer-bank')).toHaveAttribute('data-drawer', 'closed');
    expect(screen.getByRole('button', { name: 'Write an entry' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'School' })).toHaveAttribute('aria-controls', 'drawer-school');
  });

  it('keeps the wordmark h1 as the first heading, visually hidden on the stage only', () => {
    withWindow(1440, 810);
    const { container, unmount } = shell('write');
    const h1 = screen.getByRole('heading', { level: 1, name: 'My Horror Diary' });
    expect(container.querySelector('h1, h2, h3')).toBe(h1);
    expect(h1.closest('header')).toHaveClass('visually-hidden');
    unmount();
    withWindow(390, 844);
    shell('write');
    expect(screen.getByRole('heading', { level: 1, name: 'My Horror Diary' }).closest('header')).not.toHaveClass('visually-hidden');
  });

  it('play mode: the school drawer opens with the map and the thoughts; the write card stays mounted', () => {
    withWindow(1440, 810);
    const onWriteAgain = vi.fn();
    const { container } = shell('play', { onWriteAgain });
    const school = panel(container, 'drawer-school');
    expect(school).toHaveAttribute('data-drawer', 'open');
    expect(within(school).getByText('map')).toBeInTheDocument();
    expect(within(school).getByTestId('panel')).toBeInTheDocument();
    expect(panel(container, 'drawer-write')).toHaveAttribute('data-drawer', 'closed');
    expect((container.querySelector('textarea') as HTMLTextAreaElement).value).toBe('kept text');
    fireEvent.click(screen.getByRole('button', { name: 'New entry' }));
    expect(onWriteAgain).toHaveBeenCalledTimes(1);
  });

  it('the play-mode write handle calls onWriteAgain, and is disabled while a story is being written', () => {
    withWindow(1440, 810);
    const onWriteAgain = vi.fn();
    const { unmount } = shell('play', { onWriteAgain });
    fireEvent.click(screen.getByRole('button', { name: 'New entry' }));
    expect(onWriteAgain).toHaveBeenCalledTimes(1);
    unmount();
    shell('play', { onWriteAgain, writeAgainDisabled: true });
    expect(screen.getByRole('button', { name: 'New entry' })).toBeDisabled();
  });

  it('a handle toggles its drawer and aria-expanded; the visitor choice holds until the mode changes', () => {
    withWindow(1440, 810);
    const { container, rerender } = shell('write');
    const bank = screen.getByRole('button', { name: 'Story Bank' });
    expect(bank).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(bank);
    expect(bank).toHaveAttribute('aria-expanded', 'true');
    expect(panel(container, 'drawer-bank')).toHaveAttribute('data-drawer', 'open');
    fireEvent.click(bank);
    expect(bank).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Write an entry' }));
    expect(panel(container, 'drawer-write')).toHaveAttribute('data-drawer', 'closed');
    // The mode changes: the default for the new mode applies again.
    rerender(
      <AppShell mode="play" write={<textarea aria-label="entry" defaultValue="kept text" />} stage={<div>book</div>}
        aside={<div>map</div>} history={<div>bank</div>} intensity={2} soak={0} />,
    );
    expect(panel(container, 'drawer-school')).toHaveAttribute('data-drawer', 'open');
    // ...and when write mode comes back, its default applies, not the old choice.
    rerender(
      <AppShell mode="write" write={<textarea aria-label="entry" defaultValue="kept text" />} stage={<div>book</div>}
        aside={<div>map</div>} history={<div>bank</div>} intensity={2} soak={0} />,
    );
    expect(panel(container, 'drawer-write')).toHaveAttribute('data-drawer', 'open');
    expect(panel(container, 'drawer-bank')).toHaveAttribute('data-drawer', 'closed');
  });

  it('loading a saved log closes the drawers, from write or play mode; no drawer opens on its own until the visitor opens one (brief 05b)', () => {
    withWindow(1440, 810);
    const props = { write: <textarea aria-label="entry" defaultValue="kept text" />, stage: <div>book</div>, aside: <div>map</div>, history: <div>bank</div>, intensity: 2 as const, soak: 0 };
    // Play mode, the visitor opened the Story Bank, then loads a log.
    const { container, rerender } = render(<AppShell mode="play" {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Story Bank' }));
    expect(panel(container, 'drawer-bank')).toHaveAttribute('data-drawer', 'open');
    rerender(<AppShell mode="play" loadedLog="log-1" {...props} />);
    for (const id of ['drawer-bank', 'drawer-school', 'drawer-write']) expect(panel(container, id)).toHaveAttribute('data-drawer', 'closed');
    // A later re-render (the story playing on) opens nothing.
    rerender(<AppShell mode="play" loadedLog="log-1" {...props} />);
    expect(panel(container, 'drawer-school')).toHaveAttribute('data-drawer', 'closed');
    // The visitor opens one: it opens.
    fireEvent.click(screen.getByRole('button', { name: 'School' }));
    expect(panel(container, 'drawer-school')).toHaveAttribute('data-drawer', 'open');
    // "Write another entry" (a key change) brings the write default back.
    rerender(<AppShell mode="write" loadedLog="log-1" {...props} />);
    expect(panel(container, 'drawer-write')).toHaveAttribute('data-drawer', 'open');
    // Loading a log FROM write mode (the mode turns to play in the same render): still closed, no School drawer.
    rerender(<AppShell mode="play" loadedLog="log-2" {...props} />);
    for (const id of ['drawer-bank', 'drawer-school', 'drawer-write']) expect(panel(container, id)).toHaveAttribute('data-drawer', 'closed');
  });

  it('error and offline: both drawers start closed; the write handle opens the write card; Try again reopens it', () => {
    withWindow(1440, 810);
    const props = { write: <textarea aria-label="entry" />, stage: <div>book</div>, aside: <div>map</div>,
      history: <div>bank</div>, intensity: 2 as const, soak: 0 };
    for (const phase of ['error', 'offline'] as const) {
      const { container, rerender, unmount } = render(<AppShell mode="write" phase={phase} {...props} />);
      expect(panel(container, 'drawer-write')).toHaveAttribute('data-drawer', 'closed');
      expect(panel(container, 'drawer-school')).toHaveAttribute('data-drawer', 'closed');
      expect(panel(container, 'drawer-bank')).toHaveAttribute('data-drawer', 'closed');
      const handle = screen.getByRole('button', { name: 'Write an entry' });
      expect(handle).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(handle);
      expect(panel(container, 'drawer-write')).toHaveAttribute('data-drawer', 'open');
      fireEvent.click(handle);
      // "Try again" (error -> empty): the write default applies again.
      rerender(<AppShell mode="write" phase="empty" {...props} />);
      expect(panel(container, 'drawer-write')).toHaveAttribute('data-drawer', 'open');
      unmount();
    }
  });

  it('"Back to the story" closes the open left panel (School and Story Bank) and returns focus to its handle (brief 02f)', () => {
    withWindow(1440, 810);
    const { container } = shell('play'); // play: the School panel opens by default
    expect(panel(container, 'drawer-school')).toHaveAttribute('data-drawer', 'open');
    const school = screen.getByRole('button', { name: 'School' });
    // The open handle shows a small "x", outside its accessible name.
    expect(school.querySelector('.drawer-handle__x')).toHaveAttribute('aria-hidden', 'true');
    const back = within(panel(container, 'drawer-school')).getByRole('button', { name: 'Back to the story' });
    expect(back).toHaveClass('back-to-story'); // the one shared control (brief 12 B1)
    fireEvent.click(back);
    expect(panel(container, 'drawer-school')).toHaveAttribute('data-drawer', 'closed');
    expect(school).toHaveFocus();
    expect(school.querySelector('.drawer-handle__x')).toBeNull();
    // The Story Bank panel has its own.
    const bank = screen.getByRole('button', { name: 'Story Bank' });
    fireEvent.click(bank);
    fireEvent.click(within(panel(container, 'drawer-bank')).getByRole('button', { name: 'Back to the story' }));
    expect(panel(container, 'drawer-bank')).toHaveAttribute('data-drawer', 'closed');
    expect(bank).toHaveFocus();
    // Only an open panel carries it.
    expect(screen.queryByRole('button', { name: 'Back to the story' })).toBeNull();
  });

  it('Esc closes the drawer that has focus and returns focus to its handle', () => {
    withWindow(1440, 810);
    const { container } = shell('write');
    const entry = container.querySelector('textarea') as HTMLTextAreaElement;
    entry.focus();
    fireEvent.keyDown(entry, { key: 'Escape' });
    expect(panel(container, 'drawer-write')).toHaveAttribute('data-drawer', 'closed');
    expect(screen.getByRole('button', { name: 'Write an entry' })).toHaveFocus();
  });
});

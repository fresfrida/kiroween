import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PlaybackControls } from './PlaybackControls';

const noop = () => {};
const controls = (streaming?: boolean) =>
  render(
    <PlaybackControls
      isPlaying
      atEnd={false}
      index={1}
      total={5}
      onPlay={noop}
      onPause={noop}
      {...(streaming === undefined ? {} : { streaming })}
    />,
  );

describe('PlaybackControls scene counter (brief 03)', () => {
  it('has no Skip button', () => {
    controls();
    expect(screen.queryByRole('button', { name: /skip/i })).toBeNull();
  });

  it('while streaming shows "Scene N" with no total', () => {
    controls(true);
    const pos = screen.getByText(/^Scene/);
    expect(pos.textContent).toBe('Scene 2');
    expect(pos.textContent).not.toContain('of');
    expect(pos.getAttribute('aria-live')).toBe('polite');
  });

  it('once complete shows "Scene N of M"', () => {
    controls(false);
    expect(screen.getByText(/^Scene/).textContent).toBe('Scene 2 of 5');
  });

  it('defaults to complete when the prop is absent', () => {
    controls();
    expect(screen.getByText(/^Scene/).textContent).toBe('Scene 2 of 5');
  });
});

describe('PlaybackControls at the end (R21-4)', () => {
  const ended = (onWriteAgain = vi.fn(), onReplay = vi.fn()) => {
    render(
      <PlaybackControls isPlaying={false} atEnd index={4} total={5} onPlay={noop} onPause={noop} onWriteAgain={onWriteAgain} onReplay={onReplay} />,
    );
    return { onWriteAgain, onReplay };
  };

  it('offers a primary new-entry action and a quieter read-again, and focuses the primary', () => {
    const { onWriteAgain, onReplay } = ended();
    const primary = screen.getByRole('button', { name: 'Write a new entry' });
    expect(document.activeElement).toBe(primary);
    fireEvent.click(primary);
    fireEvent.click(screen.getByRole('button', { name: 'Read it again' }));
    expect(onWriteAgain).toHaveBeenCalledTimes(1);
    expect(onReplay).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /^Ended$/ })).toBeNull();
  });

  it('keeps the old disabled Ended button when no end actions are given', () => {
    render(<PlaybackControls isPlaying={false} atEnd index={4} total={5} onPlay={noop} onPause={noop} />);
    expect(screen.getByRole('button', { name: 'Play story' }).hasAttribute('disabled')).toBe(true);
  });
});

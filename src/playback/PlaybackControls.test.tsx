import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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

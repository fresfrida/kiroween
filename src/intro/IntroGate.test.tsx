import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IntroGate } from './IntroGate';

// App is heavy (story engine, map, fonts). The gate's job is only to swap Intro
// -> App, so we stub App with a sentinel and assert the swap, not App's innards.
vi.mock('../App', () => ({
  App: () => <div data-testid="app-root">the app</div>,
}));

/** Install a matchMedia stub that reports the given reduced-motion preference. */
function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion: reduce') ? reduce : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
    onchange: null,
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('IntroGate', () => {
  it('shows the intro first with a REAL DOM "Open the diary" button, not the app', () => {
    stubReducedMotion(false);
    render(<IntroGate />);

    const btn = screen.getByRole('button', { name: /open the diary/i });
    expect(btn.tagName).toBe('BUTTON'); // real <button>, not image text
    expect(screen.queryByTestId('app-root')).not.toBeInTheDocument();
  });

  it('under prefers-reduced-motion, clicking goes STRAIGHT to the app (no timed animation)', () => {
    stubReducedMotion(true);
    render(<IntroGate />);

    fireEvent.click(screen.getByRole('button', { name: /open the diary/i }));
    // Immediate swap — no fake timers advanced.
    expect(screen.getByTestId('app-root')).toBeInTheDocument();
  });

  it('with motion allowed, the app renders after the turn animation finishes', async () => {
    stubReducedMotion(false);
    vi.useFakeTimers();
    render(<IntroGate />);

    fireEvent.click(screen.getByRole('button', { name: /open the diary/i }));
    // Still on the intro until the turn timer elapses.
    expect(screen.queryByTestId('app-root')).not.toBeInTheDocument();

    vi.advanceTimersByTime(2500);
    vi.useRealTimers();
    await waitFor(() => expect(screen.getByTestId('app-root')).toBeInTheDocument());
  });
});

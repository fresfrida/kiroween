import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IntroGate } from './IntroGate';
import { PLAYBACK_RATE, SKIP_SEEK_MS, STALL_MS, START_TIMEOUT_MS } from './Intro';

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

/** jsdom has no media playback: stub play() / pause(). */
let play: ReturnType<typeof vi.fn>;
beforeEach(() => {
  play = vi.fn(() => Promise.resolve());
  Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: play });
  Object.defineProperty(HTMLMediaElement.prototype, 'pause', { configurable: true, value: vi.fn() });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const video = () => document.querySelector('video.intro__video') as HTMLVideoElement;
const enter = () => fireEvent.click(screen.getByRole('button', { name: /enter here/i }));
const intro = () => document.querySelector('.intro');

describe('IntroGate', () => {
  it('shows the closed diary with a real "Enter here" button and a muted inline video, not the app', () => {
    stubReducedMotion(false);
    render(<IntroGate />);
    const btn = screen.getByRole('button', { name: /enter here/i });
    expect(btn.tagName).toBe('BUTTON');
    expect(screen.queryByTestId('app-root')).not.toBeInTheDocument();
    const v = video();
    expect(v.getAttribute('src')).toBe('/intro-open.mp4');
    expect(v.muted).toBe(true);
    expect(v).toHaveAttribute('playsinline');
    expect(v).not.toHaveAttribute('controls');
    expect(document.querySelector('img.intro__poster')?.getAttribute('src')).toBe('/intro-open-poster.webp');
    // The old turn sequence is gone.
    expect(screen.queryByText(/it turns/i)).not.toBeInTheDocument();
  });

  it('is a title screen: the lockup, the one-line promise and the three steps (brief 02e item 2)', () => {
    stubReducedMotion(false);
    render(<IntroGate />);
    expect(screen.getByRole('heading', { level: 1, name: 'My Horror Diary' })).toBeInTheDocument();
    const promise = screen.getByText('Write your school day. Six characters turn it into a horror story.');
    expect(promise).toBeInTheDocument();
    // Brief 09 item 3: the second sentence starts on its own line, inside the same <p>.
    expect(promise.tagName).toBe('P');
    expect(promise.querySelector('br')).not.toBeNull();
    const steps = screen.getByRole('list');
    expect([...steps.querySelectorAll('li')].map((li) => li.textContent)).toEqual([
      'Write your day',
      'Pick how scary',
      'The diary writes back',
    ]);
    // The button is the one way in, reachable by keyboard.
    const btn = screen.getByRole('button', { name: /enter here/i });
    btn.focus();
    expect(btn).toHaveFocus();
  });

  it('on the click the title screen goes with the button: hidden from the a11y tree, inert', () => {
    stubReducedMotion(false);
    render(<IntroGate />);
    enter();
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /enter here/i })).not.toBeInTheDocument();
    // Still mounted (it fades in CSS), but the plate cannot be pressed again.
    const plate = document.querySelector('.intro__btn') as HTMLButtonElement;
    expect(plate).toBeDisabled();
    expect(document.querySelector('.intro__lockup')).toHaveAttribute('aria-hidden', 'true');
  });

  it('under prefers-reduced-motion, clicking goes STRAIGHT to the app (no video)', () => {
    stubReducedMotion(true);
    render(<IntroGate />);
    enter();
    expect(play).not.toHaveBeenCalled();
    expect(screen.getByTestId('app-root')).toBeInTheDocument();
    expect(intro()).toBeNull();
  });

  it('plays the video on click, shows Skip, and enters the app when it ends', async () => {
    stubReducedMotion(false);
    render(<IntroGate />);
    enter();
    expect(play).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /enter here/i })).not.toBeInTheDocument();
    fireEvent.playing(video());
    expect(screen.getByRole('button', { name: /skip/i })).toBeInTheDocument();
    expect(screen.queryByTestId('app-root')).not.toBeInTheDocument();

    fireEvent.ended(video());
    // The app mounts UNDER the intro for the handoff...
    expect(screen.getByTestId('app-root')).toBeInTheDocument();
    // ...and the intro goes once it has faded (no Web Animations in jsdom).
    await waitFor(() => expect(intro()).toBeNull());
  });

  it('plays the opening video at 1.5x (brief 04 item 1)', () => {
    stubReducedMotion(false);
    render(<IntroGate />);
    enter();
    expect(PLAYBACK_RATE).toBe(1.5);
    expect(video().playbackRate).toBe(1.5);
    expect(video().defaultPlaybackRate).toBe(1.5);
  });

/** Give the jsdom video a known length (jsdom has no media pipeline). */
function setDuration(v: HTMLVideoElement, seconds: number) {
  Object.defineProperty(v, 'duration', { configurable: true, value: seconds });
}

describe('IntroGate — Skip', () => {
  it('seeks to the last frame and hands off from it once it has painted', async () => {
    stubReducedMotion(false);
    render(<IntroGate />);
    enter();
    const v = video();
    fireEvent.playing(v);
    setDuration(v, 8.96);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    expect(v.currentTime).toBeCloseTo(8.91, 2);
    expect(screen.queryByTestId('app-root')).not.toBeInTheDocument();
    fireEvent.seeked(v);
    await waitFor(() => expect(screen.getByTestId('app-root')).toBeInTheDocument());
    // The frame handoff (no Web Animations in jsdom -> it then fades out).
    expect(intro()?.getAttribute('data-phase')).toBe('handoff');
    await waitFor(() => expect(intro()).toBeNull());
  });

  it('never waits on the network: no last frame within the wait -> plain cross-fade', () => {
    stubReducedMotion(false);
    vi.useFakeTimers();
    render(<IntroGate />);
    enter();
    const v = video();
    fireEvent.playing(v);
    setDuration(v, 8.96);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    act(() => {
      vi.advanceTimersByTime(SKIP_SEEK_MS);
    });
    expect(screen.getByTestId('app-root')).toBeInTheDocument();
    expect(intro()?.getAttribute('data-phase')).toBe('leaving');
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(intro()).toBeNull();
  });

  it('with no known length, goes straight in with the cross-fade', async () => {
    stubReducedMotion(false);
    render(<IntroGate />);
    enter();
    fireEvent.playing(video());
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    expect(screen.getByTestId('app-root')).toBeInTheDocument();
    expect(intro()?.getAttribute('data-phase')).toBe('leaving');
    await waitFor(() => expect(intro()).toBeNull());
  });
});

  it('if the video cannot play, the visitor still gets in', async () => {
    stubReducedMotion(false);
    play.mockImplementation(() => Promise.reject(new Error('NotAllowedError')));
    render(<IntroGate />);
    enter();
    await waitFor(() => expect(screen.getByTestId('app-root')).toBeInTheDocument());
    await waitFor(() => expect(intro()).toBeNull());
  });

  it('if the video errors, the visitor still gets in', async () => {
    stubReducedMotion(false);
    render(<IntroGate />);
    enter();
    fireEvent.error(video());
    expect(screen.getByTestId('app-root')).toBeInTheDocument();
    await waitFor(() => expect(intro()).toBeNull());
  });

  it('if the video never starts, the visitor gets in after the start timeout', () => {
    stubReducedMotion(false);
    vi.useFakeTimers();
    play.mockImplementation(() => new Promise(() => {})); // stalls forever
    render(<IntroGate />);
    enter();
    act(() => {
      vi.advanceTimersByTime(START_TIMEOUT_MS - 1);
    });
    expect(screen.queryByTestId('app-root')).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByTestId('app-root')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(intro()).toBeNull();
  });

  it('if the video freezes after it started, the visitor gets in with the fade after STALL_MS (brief 09)', () => {
    stubReducedMotion(false);
    vi.useFakeTimers();
    render(<IntroGate />);
    enter();
    const v = video();
    fireEvent.playing(v);
    // It advances for a while: no exit.
    for (let t = 1; t <= 8; t++) {
      v.currentTime = t * 0.3;
      act(() => {
        vi.advanceTimersByTime(250);
      });
    }
    expect(screen.queryByTestId('app-root')).not.toBeInTheDocument();
    // Then it stops moving (a network stall): not yet before STALL_MS ...
    act(() => {
      vi.advanceTimersByTime(STALL_MS - 250);
    });
    expect(screen.queryByTestId('app-root')).not.toBeInTheDocument();
    // ... and at STALL_MS the app comes in with the plain fade, no frozen frame.
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(screen.getByTestId('app-root')).toBeInTheDocument();
    expect(intro()?.getAttribute('data-phase')).toBe('leaving');
  });

  it('a video that keeps advancing is never cut by the stall watchdog', () => {
    stubReducedMotion(false);
    vi.useFakeTimers();
    render(<IntroGate />);
    enter();
    const v = video();
    fireEvent.playing(v);
    for (let t = 1; t <= 24; t++) {
      v.currentTime = t * 0.25;
      act(() => {
        vi.advanceTimersByTime(250);
      });
    }
    expect(screen.queryByTestId('app-root')).not.toBeInTheDocument();
  });
});

/**
 * Intro — the cinematic FIRST screen that precedes the app.
 *
 * Idle: the owner's closed-diary photo fills the screen (object-fit: cover via a
 * CSS background), warm sunlight flickers very slowly, dust specks drift, and a
 * real <button> "Open the diary" pulses over the lower part of the cover.
 *
 * On click (motion allowed): the warm light drains to a cold blue-purple, a
 * short shake runs, a red "It turns." line fades in, the cover flips open on a
 * 3D rotateY, and ~2.4s later onFinish() routes into the app. Under
 * prefers-reduced-motion the whole animation is SKIPPED — the click calls
 * onFinish() immediately (no flicker, dust, shake or flip).
 *
 * CSS + tiny JS only; no animation libraries. All visuals live in intro.css;
 * this file only owns the phase flag, the finish timer and the dust specks.
 */

import { useEffect, useRef, useState } from 'react';
import './intro.css';

/** Total turn animation budget before we render the app (ms). Matches the sum
 *  of the intro.css keyframe delays+durations (drain/shake -> line -> flip). */
const TURN_MS = 2400;

/** How many dust specks float in the idle state. Small, decorative. */
const SPECK_COUNT = 14;

interface IntroProps {
  /** Called once the intro is finished and the app should render. */
  onFinish: () => void;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Stable per-speck placement/timing, computed once. Pure CSS vars consumed by
 *  the .intro__speck animation; deterministic spread so it never clumps. */
const SPECKS = Array.from({ length: SPECK_COUNT }, (_, i) => ({
  left: `${(i * 97) % 100}%`,
  delay: `${(i * 1.7) % 12}s`,
  dur: `${18 + ((i * 5) % 12)}s`,
  size: `${2 + (i % 3)}px`,
}));

export function Intro({ onFinish }: IntroProps) {
  const [phase, setPhase] = useState<'idle' | 'turning'>('idle');
  // Optional sound toggle — OFF by default. No audio asset is wired: we did not
  // ship a sound because no clearly-free (CC0/public-domain) clip was sourced,
  // so the toggle is inert by design (flipping it plays nothing). It is present
  // per the brief so a licensed clip can be wired in one place later.
  const [sound, setSound] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function open() {
    if (phase === 'turning') return;
    // Reduced motion: skip the whole thing, go straight to the app.
    if (prefersReducedMotion()) {
      onFinish();
      return;
    }
    setPhase('turning');
    timer.current = setTimeout(onFinish, TURN_MS);
  }

  return (
    <section
      className="intro"
      data-phase={phase}
      aria-label="My Horror Diary — opening"
      style={{ ['--intro-cover-src' as string]: 'url("/intro-cover.webp")' }}
    >
      <div className="intro__stage">
        {/* Aged-paper page revealed as the cover flips away. */}
        <div className="intro__page" aria-hidden="true" />
        {/* The cover photo (flips open on turn). */}
        <div className="intro__cover" aria-hidden="true" />
      </div>

      <div className="intro__sun" aria-hidden="true" />
      <div className="intro__cold" aria-hidden="true" />

      <div className="intro__dust" aria-hidden="true">
        {SPECKS.map((s, i) => (
          <span
            key={i}
            className="intro__speck"
            style={{
              left: s.left,
              width: s.size,
              height: s.size,
              ['--dust-delay' as string]: s.delay,
              ['--dust-dur' as string]: s.dur,
            }}
          />
        ))}
      </div>

      {/* Optional sound toggle, OFF by default and inert (no audio wired). */}
      <button
        type="button"
        className="intro__sound"
        aria-pressed={sound}
        onClick={() => setSound((s) => !s)}
      >
        {sound ? 'Sound: on' : 'Sound: off'}
      </button>

      <div className="intro__content">
        {/* Red cue line; only visible (via CSS) during the turn. Announced to
            screen readers only once it matters. */}
        <p className="intro__turnline" aria-hidden={phase === 'idle'}>
          It turns.
        </p>
        <button
          type="button"
          className="intro__btn"
          onClick={open}
          disabled={phase === 'turning'}
        >
          Open the diary
        </button>
      </div>
    </section>
  );
}

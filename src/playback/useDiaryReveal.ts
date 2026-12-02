/**
 * Drives the one-click "magical -> sinister" diary reveal and the static soak
 * end-state. It owns NO ladder of its own: the soak strength and colour come
 * straight from the shared `diarySoak(intensity)` rule (D1), so the diary and
 * the map never drift into two competing blood systems.
 *
 * Behaviour:
 *  - On first mount (or when the intensity CHANGES to a new story), play the
 *    full sequence once: phase `magical` (glow shimmer) -> `sinister` (blood
 *    bloom) -> `done` (static end-state at `--soak: strength`).
 *  - If the intensity changes while already revealed, DO NOT replay the
 *    shimmer: just cross-fade `--soak` to the new level (CSS transitions the
 *    opacity). The phase goes straight to `done`.
 *  - Under reduced motion, land on `done` immediately (no shimmer, no bloom);
 *    the CSS reduced-motion gate also forces the static end-state.
 *
 * The caller spreads `style` onto the `.diary` element (sets `--soak` and
 * `--soak-color`) and reads `phase` for the `data-reveal` attribute.
 */

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Intensity } from '../shared/timeline';
import { diarySoak, type DiarySoak } from '../shared/diarySoak';

/** Soak colour ramps from --blood to --blood-bright as the level rises. */
function soakColor(level: Intensity): string {
  return level >= 4 ? 'var(--blood-bright)' : 'var(--blood)';
}

export type RevealPhase = 'idle' | 'magical' | 'sinister' | 'done';

export interface DiaryReveal {
  phase: RevealPhase;
  soak: DiarySoak;
  /** Spread onto the `.diary` element: sets `--soak` + `--soak-color`. */
  style: CSSProperties;
}

const MAGICAL_MS = 550;
const SINISTER_MS = 800;

export function useDiaryReveal(intensity: Intensity, reducedMotion: boolean): DiaryReveal {
  const [phase, setPhase] = useState<RevealPhase>('idle');
  // Track whether we have already shown the full reveal, and at which level, so
  // a later intensity change cross-fades instead of replaying the shimmer.
  const revealedRef = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    // Clear any in-flight sequence first.
    timers.current.forEach(clearTimeout);
    timers.current = [];

    if (reducedMotion || revealedRef.current) {
      // Reduced motion, or a live level change after the first reveal:
      // cross-fade to the new soak (CSS) with no shimmer.
      revealedRef.current = true;
      setPhase('done');
      return;
    }

    // First reveal for this story: play magical -> sinister -> done.
    setPhase('magical');
    timers.current.push(
      setTimeout(() => setPhase('sinister'), MAGICAL_MS),
      setTimeout(() => {
        setPhase('done');
        revealedRef.current = true;
      }, MAGICAL_MS + SINISTER_MS),
    );

    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [intensity, reducedMotion]);

  const soak = diarySoak(intensity);
  const style = {
    '--soak': String(soak.strength),
    '--soak-color': soakColor(intensity),
  } as CSSProperties;

  return { phase, soak, style };
}

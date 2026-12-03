/**
 * IntroGate — a thin wrapper that shows the cinematic Intro first, then renders
 * the existing <App /> UNCHANGED once the intro finishes.
 *
 * This is the one "flag in the app entry" the brief asks for: a single boolean
 * state. The app that renders after the intro is byte-for-byte the current one —
 * App.tsx is not touched. main.tsx mounts this instead of <App /> directly.
 */

import { useState } from 'react';
import { App } from '../App';
import { Intro } from './Intro';

export function IntroGate() {
  const [introDone, setIntroDone] = useState(false);

  if (!introDone) {
    return <Intro onFinish={() => setIntroDone(true)} />;
  }
  return <App />;
}

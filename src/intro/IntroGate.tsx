/**
 * IntroGate — shows the Intro first, then the existing <App /> UNCHANGED.
 *
 * Three stages: 'intro' (only the intro), 'handoff' (the app is mounted UNDER
 * the intro while the video's last frame shrinks onto the book and fades, and
 * the app's cards fade in — CSS in app.css keys off the intro's data-phase),
 * and 'app' (only the app). The intro is always rendered first so it keeps its
 * place in the tree (and its video) across the handoff.
 */

import { useState } from 'react';
import { App } from '../App';
import { Intro } from './Intro';

type Stage = 'intro' | 'handoff' | 'app';

export function IntroGate() {
  const [stage, setStage] = useState<Stage>('intro');
  return (
    <>
      {stage !== 'app' && (
        <Intro
          onEnter={() => setStage((s) => (s === 'intro' ? 'handoff' : s))}
          onDone={() => setStage('app')}
        />
      )}
      {stage !== 'intro' && <App />}
    </>
  );
}

/**
 * Play / pause controls. Keyboard operable (real buttons,
 * focus-visible from CSS). Presentational: it reports intent upward and shows
 * the current beat position. While the story is still streaming in (brief 03)
 * the total is not known yet, so the counter shows no "of".
 */

import { useEffect, useRef } from 'react';
import { Button } from '../ui/Button';

interface PlaybackControlsProps {
  isPlaying: boolean;
  atEnd: boolean;
  index: number;
  total: number;
  onPlay(): void;
  onPause(): void;
  /** The story has ended: the next move. Both are optional; absent, the dock is as before. */
  onWriteAgain?(): void;
  onReplay?(): void;
  /** The story is still streaming in: show "Scene N" without a total. */
  streaming?: boolean;
}

export function PlaybackControls({
  isPlaying,
  atEnd,
  index,
  total,
  onPlay,
  onPause,
  onWriteAgain,
  onReplay,
  streaming = false,
}: PlaybackControlsProps) {
  const root = useRef<HTMLDivElement>(null);
  const wasEnded = useRef(false);
  const ended = atEnd && Boolean(onWriteAgain);
  // Keyboard: when the story ends, focus lands on the primary action (only if
  // focus was on the dock or nowhere); after "Read it again" it lands on Pause.
  useEffect(() => {
    const active = document.activeElement;
    const free = !active || active === document.body || root.current?.contains(active);
    if (ended && !wasEnded.current && free) root.current?.querySelector<HTMLButtonElement>('.playback-controls__next')?.focus();
    if (!ended && wasEnded.current && free) root.current?.querySelector<HTMLButtonElement>('button')?.focus();
    wasEnded.current = ended;
  }, [ended]);

  return (
    <div className="playback-controls" role="group" aria-label="Story playback" ref={root}>
      {ended ? (
        <span className="playback-controls__end">
          <Button className="playback-controls__next" onClick={onWriteAgain}>
            Write a new entry
          </Button>
          {onReplay && (
            <Button variant="ghost" onClick={onReplay}>
              Read it again
            </Button>
          )}
        </span>
      ) : isPlaying ? (
        <Button onClick={onPause} aria-label="Pause playback">
          Pause
        </Button>
      ) : (
        <Button onClick={onPlay} disabled={atEnd} aria-label="Play story">
          {atEnd ? 'Ended' : 'Play'}
        </Button>
      )}
      <span className="playback-pos" aria-live="polite">
        {streaming ? `Scene ${index + 1}` : `Scene ${Math.min(index + 1, total)} of ${total}`}
      </span>
    </div>
  );
}

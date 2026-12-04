/**
 * Play / pause / skip-animation controls. Keyboard operable (real buttons,
 * focus-visible from CSS). Presentational: it reports intent upward and shows
 * the current beat position. While the story is still streaming in (brief 03)
 * the total is not known yet, so the counter shows no "of".
 */

import { Button } from '../ui/Button';

interface PlaybackControlsProps {
  isPlaying: boolean;
  atEnd: boolean;
  index: number;
  total: number;
  onPlay(): void;
  onPause(): void;
  onSkip(): void;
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
  onSkip,
  streaming = false,
}: PlaybackControlsProps) {
  return (
    <div className="playback-controls" role="group" aria-label="Story playback">
      {isPlaying ? (
        <Button onClick={onPause} aria-label="Pause playback">
          Pause
        </Button>
      ) : (
        <Button onClick={onPlay} disabled={atEnd} aria-label="Play story">
          {atEnd ? 'Ended' : 'Play'}
        </Button>
      )}
      <Button variant="ghost" onClick={onSkip} disabled={atEnd} aria-label="Skip animation">
        Skip animation
      </Button>
      <span className="playback-pos" aria-live="polite">
        {streaming ? `Scene ${index + 1}` : `Scene ${Math.min(index + 1, total)} of ${total}`}
      </span>
    </div>
  );
}

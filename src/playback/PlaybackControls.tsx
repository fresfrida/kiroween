/**
 * Play / pause / skip-animation controls. Keyboard operable (real buttons,
 * focus-visible from CSS). Presentational: it reports intent upward and shows
 * the current beat position.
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
}

export function PlaybackControls({ isPlaying, atEnd, index, total, onPlay, onPause, onSkip }: PlaybackControlsProps) {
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
        Scene {Math.min(index + 1, total)} of {total}
      </span>
    </div>
  );
}

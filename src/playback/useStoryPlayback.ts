/**
 * Story playback hook. Steps through a given Timeline — it holds no story
 * content and generates nothing. Within a beat it reveals diaryLines one at a
 * time, then a surprise step. `play/pause` toggle the timer; `skip` reveals the
 * current beat fully, then jumps to the end on a second call. Under reduced
 * motion, reveal and surprise are instant.
 *
 * ALL timers are cleared on unmount and whenever the timeline changes, so no
 * stray timer fires into a stale beat.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Beat, Timeline } from '../shared/timeline';
import { useReducedMotion } from './useReducedMotion';

export interface Playback {
  beat: Beat | undefined;
  index: number;
  total: number;
  /** How many diaryLines of the current beat are revealed. */
  revealedLines: number;
  isPlaying: boolean;
  isSurprise: boolean;
  atEnd: boolean;
  reducedMotion: boolean;
  play(): void;
  pause(): void;
  skip(): void;
}

const LINE_MS = 1100;
const SURPRISE_MS = 1400;
const BEAT_GAP_MS = 900;

export function useStoryPlayback(timeline: Timeline | null): Playback {
  const reducedMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [revealedLines, setRevealedLines] = useState(0);
  const [isSurprise, setIsSurprise] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const total = timeline?.beats.length ?? 0;
  const beat = timeline?.beats[index];
  const lineCount = beat?.diaryLines.length ?? 0;
  const hasSurprise = Boolean(beat?.surpriseLine);
  const atEnd = total > 0 && index >= total - 1 && revealedLines >= lineCount && (!hasSurprise || isSurprise);

  // Reset whenever the timeline changes; clear any pending timer first.
  useEffect(() => {
    clearTimer();
    setIndex(0);
    setRevealedLines(0);
    setIsSurprise(false);
    setIsPlaying(Boolean(timeline));
  }, [timeline, clearTimer]);

  // Clear on unmount.
  useEffect(() => clearTimer, [clearTimer]);

  // The stepping engine: schedules the next reveal while playing.
  useEffect(() => {
    if (!isPlaying || !timeline || !beat) return;
    clearTimer();

    const step = () => {
      if (revealedLines < lineCount) {
        setRevealedLines((n) => n + 1);
      } else if (hasSurprise && !isSurprise) {
        setIsSurprise(true);
      } else if (index < total - 1) {
        setIndex((i) => i + 1);
        setRevealedLines(0);
        setIsSurprise(false);
      } else {
        setIsPlaying(false);
      }
    };

    if (reducedMotion) {
      // Instant: reveal the whole beat, then advance with a short gap.
      if (revealedLines < lineCount) {
        setRevealedLines(lineCount);
        if (hasSurprise) setIsSurprise(true);
        return;
      }
      if (index < total - 1) {
        timer.current = setTimeout(() => {
          setIndex((i) => i + 1);
          setRevealedLines(0);
          setIsSurprise(false);
        }, BEAT_GAP_MS);
      } else {
        setIsPlaying(false);
      }
      return;
    }

    const delay =
      revealedLines < lineCount ? LINE_MS : hasSurprise && !isSurprise ? SURPRISE_MS : BEAT_GAP_MS;
    timer.current = setTimeout(step, delay);
    return clearTimer;
  }, [isPlaying, timeline, beat, revealedLines, lineCount, hasSurprise, isSurprise, index, total, reducedMotion, clearTimer]);

  const play = useCallback(() => {
    if (timeline) setIsPlaying(true);
  }, [timeline]);

  const pause = useCallback(() => {
    clearTimer();
    setIsPlaying(false);
  }, [clearTimer]);

  const skip = useCallback(() => {
    clearTimer();
    // If the current beat is not fully revealed, reveal it now.
    if (revealedLines < lineCount || (hasSurprise && !isSurprise)) {
      setRevealedLines(lineCount);
      if (hasSurprise) setIsSurprise(true);
      return;
    }
    // Otherwise jump to the end: last beat fully revealed, stop.
    setIndex(total - 1);
    const last = timeline?.beats[total - 1];
    setRevealedLines(last?.diaryLines.length ?? 0);
    setIsSurprise(Boolean(last?.surpriseLine));
    setIsPlaying(false);
  }, [clearTimer, revealedLines, lineCount, hasSurprise, isSurprise, total, timeline]);

  return {
    beat,
    index,
    total,
    revealedLines,
    isPlaying,
    isSurprise,
    atEnd,
    reducedMotion,
    play,
    pause,
    skip,
  };
}

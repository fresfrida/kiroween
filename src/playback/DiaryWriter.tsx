/**
 * Renders the revealed diary lines and the surprise line for the active beat.
 * Presentational: it is told how many lines are revealed and whether the
 * surprise is showing. The ink-blot / flicker treatment on the surprise line is
 * applied only when motion is allowed; CSS also gates it behind
 * prefers-reduced-motion, so the line renders instantly and legibly if reduced.
 */

import type { Beat } from '../shared/timeline';

interface DiaryWriterProps {
  beat: Beat | undefined;
  revealedLines: number;
  isSurprise: boolean;
  reducedMotion: boolean;
}

export function DiaryWriter({ beat, revealedLines, isSurprise, reducedMotion }: DiaryWriterProps) {
  if (!beat) return null;
  const lines = beat.diaryLines.slice(0, revealedLines);
  return (
    <div className="diary-writer" aria-live="polite">
      {lines.map((line, i) => (
        <p key={`${beat.id}-${i}`} className={reducedMotion ? 'diary-line' : 'diary-line diary-line--in'}>
          {line}
        </p>
      ))}
      {isSurprise && beat.surpriseLine && (
        <p className={reducedMotion ? 'diary-surprise' : 'diary-surprise diary-surprise--inky'}>
          {beat.surpriseLine}
        </p>
      )}
    </div>
  );
}

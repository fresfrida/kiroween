/**
 * Renders the diary as it fills top-to-bottom: every beat already played stays
 * on the page and the active beat's lines are appended beneath them, so by the
 * end the whole story reads as one continuous diary entry. Presentational: it is
 * told the full list of beats, which beat is active, how many of its lines are
 * revealed, and whether the surprise (the final gut-punch) is showing.
 *
 * The ink-blot / flicker treatment on the newest arriving line and the surprise
 * line is applied only when motion is allowed; CSS also gates it behind
 * prefers-reduced-motion, so lines render instantly and legibly if reduced.
 * Already-settled lines carry no animation class — only the latest one "writes".
 */

import type { Beat } from '../shared/timeline';

interface DiaryWriterProps {
  beats: Beat[];
  /** Index of the beat currently being written. */
  activeIndex: number;
  /** How many diaryLines of the active beat are revealed. */
  revealedLines: number;
  /** Whether the surprise line (end of the active beat) is showing. */
  isSurprise: boolean;
  reducedMotion: boolean;
}

export interface RenderLine {
  key: string;
  text: string;
  /** True for the single most-recently-revealed line (gets the ink animation). */
  fresh: boolean;
  surprise: boolean;
}

/**
 * Flattens the played-so-far beats into one accumulating list of diary lines.
 * Fully-played beats contribute all their lines (plus surprise if the beat is
 * past); the active beat contributes only its revealed lines and, if shown, its
 * surprise. Only the final revealed item is marked `fresh` so just that line
 * animates; everything above it is settled ink. Exported so the paginator in
 * ReadingView packs the SAME flat list into pages.
 *
 * Keys start with the beat's index: the model may repeat a beat id (02f: with
 * a lead it copied the lead's id into every beat), and the schema does not ask
 * for unique ids, so the id alone is not a key.
 */
export function accumulate(
  beats: Beat[],
  activeIndex: number,
  revealedLines: number,
  isSurprise: boolean,
): RenderLine[] {
  const out: RenderLine[] = [];
  for (let b = 0; b <= activeIndex && b < beats.length; b++) {
    const beat = beats[b];
    const past = b < activeIndex;
    const count = past ? beat.diaryLines.length : revealedLines;
    for (let i = 0; i < count; i++) {
      out.push({ key: `${b}:${beat.id}-${i}`, text: beat.diaryLines[i], fresh: false, surprise: false });
    }
    const showSurprise = beat.surpriseLine && (past || isSurprise);
    if (showSurprise) {
      out.push({ key: `${b}:${beat.id}-surprise`, text: beat.surpriseLine as string, fresh: false, surprise: true });
    }
  }
  // Mark the last item fresh so only the newest line writes in.
  if (out.length > 0) out[out.length - 1].fresh = true;
  return out;
}

export function DiaryWriter({ beats, activeIndex, revealedLines, isSurprise, reducedMotion }: DiaryWriterProps) {
  if (beats.length === 0) return null;
  const lines = accumulate(beats, activeIndex, revealedLines, isSurprise);

  return (
    <div className="diary-writer" aria-live="polite">
      {lines.map((line) =>
        line.surprise ? (
          <p
            key={line.key}
            className={
              !reducedMotion && line.fresh ? 'diary-surprise diary-surprise--inky' : 'diary-surprise'
            }
          >
            {line.text}
          </p>
        ) : (
          <p
            key={line.key}
            className={!reducedMotion && line.fresh ? 'diary-line diary-line--in' : 'diary-line'}
          >
            {line.text}
          </p>
        ),
      )}
    </div>
  );
}

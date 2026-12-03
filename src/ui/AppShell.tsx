/**
 * Website layout shell — the JOURNAL is the full-page HERO that commands the
 * page; everything else defers to it. No app chrome (no tab bar, no phone
 * frame, no narrow centred column).
 *
 * The page is a single vertical hierarchy, not a balanced grid:
 *
 *   hero-slot            <- the DIARY/book, the unmistakable subject. On desktop
 *                           it fills the first view; the page IS the book.
 *   write (quiet band)   <- the one thing you act on: a slim mode + entry strip,
 *                           clearly secondary under the hero.
 *   support: aside+history <- the school map and Past-entries, subordinate — the
 *                           map stays visible but never rivals the book.
 *
 * The book lives in ONE isolated slot (`.app-hero-slot`) so a later task can
 * drop a 3D book component into that same slot behind a feature flag without
 * touching this composition. Hero styling is not scattered; it lives on the
 * slot and its children.
 *
 * `data-intensity` + `--soak` ride the whole page so the landing cover and the
 * map curdle together as the dial turns (the live preview). Columns/placement
 * and the reflow for tablet/phone come from app.css; this only names the
 * regions and carries the live intensity/soak down to them.
 */

import type { CSSProperties, ReactNode } from 'react';
import type { Intensity } from '../shared/timeline';

interface AppShellProps {
  hero: ReactNode;
  write: ReactNode;
  stage: ReactNode;
  aside: ReactNode;
  history: ReactNode;
  /** The level the page reflects now (the dial before submit; the story after). */
  intensity: Intensity;
  /** The 0..1 soak the landing book cover + map curdle to (shared diarySoak). */
  soak: number;
}

export function AppShell({ hero, write, stage, aside, history, intensity, soak }: AppShellProps) {
  const mainStyle = { '--soak': String(soak) } as CSSProperties;
  return (
    <div className="app-shell" data-intensity={intensity} style={mainStyle}>
      <header className="app-hero">{hero}</header>

      {/* THE HERO: the journal, the full-page subject. This is the ONE slot a
          later 3D book swaps into behind a flag — keep the seam clean. */}
      <main className="app-main">
        <section className="app-hero-slot" aria-label="The diary">
          {stage}
        </section>

        {/* Everything below defers to the book: a quiet action band, then the
            subordinate map + past-entries support row. */}
        <section className="app-write" aria-label="Write your diary entry">
          {write}
        </section>

        <div className="app-support">
          <aside className="app-aside" aria-label="School map">
            {aside}
          </aside>
          <aside className="app-history" aria-label="Past entries">
            {history}
          </aside>
        </div>
      </main>
    </div>
  );
}

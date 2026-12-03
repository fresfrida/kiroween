/**
 * Website layout shell — a full-width hero over a width-filling composition, no
 * app chrome (no tab bar, no phone frame, no narrow centred column).
 *
 * The main region is an explicit desktop GRID (see app.css `.app-main`):
 *   stage  aside     <- the diary hero (left) + the PERSISTENT school map rail
 *   write  aside     <- the entry controls as a quiet band UNDER the diary
 *   history history  <- "Past entries" as a full-width shelf under everything
 *
 * The diary (stage) owns the dominant column and the map rail is always on
 * screen, so the page reads as an interactive scene from first paint, never a
 * lone form. `data-intensity` + `--soak` ride the grid so the landing book
 * cover and the map curdle together as the dial turns (the live preview).
 *
 * Columns/placement + the reflow for tablet/phone come from app.css; this only
 * names the regions and carries the live intensity/soak down to them.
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
    <div className="app-shell">
      <header className="app-hero">{hero}</header>
      <main className="app-main" data-intensity={intensity} style={mainStyle}>
        <section className="app-stage" aria-label="The diary">
          {stage}
        </section>
        <aside className="app-aside" aria-label="School map">
          {aside}
        </aside>
        <section className="app-write" aria-label="Write your diary entry">
          {write}
        </section>
        <aside className="app-history" aria-label="Past entries">
          {history}
        </aside>
      </main>
    </div>
  );
}

/**
 * Website layout shell — a full-width hero over a responsive main grid, no app
 * chrome (no tab bar, no phone frame, no narrow centred column). The grid
 * follows the design steering layout table: desktop side-by-side, phone
 * portrait stacked. Columns/placement come from app.css; this only names the
 * regions.
 */

import type { ReactNode } from 'react';

interface AppShellProps {
  hero: ReactNode;
  write: ReactNode;
  stage: ReactNode;
  history: ReactNode;
}

export function AppShell({ hero, write, stage, history }: AppShellProps) {
  return (
    <div className="app-shell">
      <header className="app-hero">{hero}</header>
      <main className="app-main">
        <section className="app-write" aria-label="Write your diary entry">
          {write}
        </section>
        <section className="app-stage" aria-label="Story and school map">
          {stage}
        </section>
        <aside className="app-history" aria-label="History">
          {history}
        </aside>
      </main>
    </div>
  );
}

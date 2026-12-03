/**
 * Website layout shell — a full-width hero over a calm, stacked composition,
 * no app chrome (no tab bar, no phone frame, no narrow centred column).
 *
 * Tier 1 (`.app-stage`): the HERO. The vintage-diary storybook, large and
 * centred-ish, with the school map as a supporting panel beside/below it.
 * Tier 2 (`.app-write`): the entry controls as a secondary BAND under the
 * diary — the "Your school day" box and the mode toggle read as a quieter
 * working strip, not a competing side column.
 * Tier 3 (`.app-history`): "Past entries" as a quiet shelf under everything.
 *
 * Columns/placement come from app.css; this only names and orders the regions.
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
        <section className="app-stage" aria-label="Story and school map">
          {stage}
        </section>
        <section className="app-write" aria-label="Write your diary entry">
          {write}
        </section>
      </main>
      <aside className="app-history" aria-label="Past entries">
        {history}
      </aside>
    </div>
  );
}

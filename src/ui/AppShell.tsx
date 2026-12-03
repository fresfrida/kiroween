/**
 * Website layout shell — a full-width hero over a calm, two-tier composition,
 * no app chrome (no tab bar, no phone frame, no narrow centred column).
 *
 * Tier 1 (`.app-main`): the working surface. A slim control RAIL (`.app-write`)
 * beside the STAGE (`.app-stage`), where the vintage diary is the centrepiece
 * and the school map is a supporting element. Columns/placement come from
 * app.css; this only names the regions.
 *
 * Tier 2 (`.app-history`): "Past entries" as a secondary shelf UNDER the stage,
 * full width but visually quieter — never a fourth column fighting the diary.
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
      </main>
      <aside className="app-history" aria-label="Past entries">
        {history}
      </aside>
    </div>
  );
}

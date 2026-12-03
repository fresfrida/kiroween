/**
 * Website layout shell — an EDITORIAL landing composition. One job per screen
 * band, sequenced top-to-bottom on one shared max-width grid with real
 * whitespace, not four columns competing in a narrow void:
 *
 *   topbar       <- a thin bar: wordmark left, two real anchors right (Write /
 *                   Story Bank) that scroll to bands that exist. No fake tabs.
 *   hero         <- FULL-BLEED cinematic band: the cover art bleeds edge to
 *                   edge; over a scrim, an eyebrow + serif headline + italic
 *                   subtitle + ONE CTA anchor low-left. The CTA scrolls to the
 *                   write band.
 *   write (#write)       <- the compose band: mode toggle + entry + intensity +
 *                           submit, re-skinned as one refined full-width band.
 *   stage        <- story + map as one feature spread (map beside the story on
 *                   desktop, stacked below on phone). The `.app-hero-slot` is
 *                   the ONE seam a later 3D book swaps into behind a flag.
 *   history (#story-bank) <- past entries as the uniform nav-card row.
 *
 * `data-intensity` + `--soak` ride the whole page so the hero art and the map
 * curdle together as the dial turns (the live preview). Columns/placement and
 * the reflow for tablet/phone come from app.css; this only names the regions
 * and carries the live intensity/soak down to them.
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
      {/* Thin top bar: the wordmark left, at most two real anchors right, each
          pointing at an element that exists (the write band / the story bank).
          Static solid-over-hero bar — the safe default; no fake tabs. */}
      <header className="app-topbar">
        <a className="app-topbar__brand" href="#top">
          My Horror Diary
        </a>
        <nav className="app-topbar__nav" aria-label="Primary">
          <a className="app-topbar__link" href="#write">
            Write
          </a>
          <a className="app-topbar__link" href="#story-bank">
            Story Bank
          </a>
        </nav>
      </header>

      {/* THE HERO: full-bleed cinematic band — the cover art bleeds edge to
          edge while its editorial copy stays anchored to the inner column. */}
      <div className="app-hero" id="top">
        {hero}
      </div>

      <main className="app-main">
        {/* WRITE: a refined full-width compose band directly below the hero —
            not a floating card in black. The CTA + "Write" nav land here. */}
        <section className="app-write" id="write" aria-labelledby="app-write-label">
          <p className="app-write__label" id="app-write-label">
            Tonight&rsquo;s entry
          </p>
          {write}
        </section>

        {/* STAGE: story + map read as one magazine feature spread. The map is
            the persistent slot beside the story (stacked below on phone). */}
        <section className="app-stage" aria-label="The diary">
          <div className="app-hero-slot">{stage}</div>
          <aside className="app-aside" aria-label="School map">
            {aside}
          </aside>
        </section>

        {/* STORY BANK: past entries as the uniform nav-card row. */}
        <section className="app-history" id="story-bank" aria-label="Past entries">
          {history}
        </section>
      </main>
    </div>
  );
}

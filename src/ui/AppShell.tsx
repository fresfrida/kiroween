/**
 * The GAME STAGE shell — not an editorial document that scrolls. One immersive
 * frame: a single full-bleed background scene pinned to the viewport, with every
 * region FLOATING as a positioned layer over it (reference grammar: one scene,
 * sprites + banner + "Next Level" button float on top; nothing is a boxed card
 * stacked down a column).
 *
 *   .stage-bg    <- ONE full-bleed scene pinned `position:fixed; inset:0;
 *                   z-index:0`, carrying the journal cover art (cover) warmed /
 *                   darkened to horror mood + the shared `--soak` curdle veil.
 *                   Rendered ONCE here; never torn down between phases, so the
 *                   scene is continuous (that continuity is what sells "game").
 *
 * Floating layers over the scene (each absolute/fixed, z above the scene):
 *   .stage-title   <- wordmark + eyebrow, top-left over a scrim (AA guaranteed).
 *   .stage-bank    <- Story Bank trigger, TOP-RIGHT (the reference's "Next
 *                     Level" slot) — a button that opens a drawer, not a column.
 *   .stage-diary   <- the DIARY, dead centre (slightly high), the dominant
 *                     subject and hero of the frame. Its text area scrolls
 *                     INTERNALLY so the stage frame itself never scrolls.
 *   .stage-write   <- the compose controls (mode toggle + entry + intensity +
 *                     submit), lower third, centred under the diary (the
 *                     reference's bottom instruction banner slot).
 *   .stage-map     <- the required 6-character school map, a corner inset
 *                     (bottom-right / right edge), ALWAYS on screen.
 *
 * Responsive (app.css): desktop >=1280 = full floating stage; tablet / landscape
 * keep the stage but pull the map to a reserved inset and drop it below the
 * diary rather than overlap; phone portrait ABANDONS absolute floating and
 * collapses to a sane vertical order (diary -> write -> intensity -> map -> bank)
 * OVER the backdrop — the illusion downgrades gracefully. No horizontal scroll,
 * no text-over-text at any named width.
 *
 * `data-intensity` + `--soak` ride the whole stage so the scene and the map
 * curdle together as the dial turns. This file only names the regions and the
 * floating slots; the placement/sizing and the phone collapse live in app.css.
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
  /** The 0..1 soak the scene + map curdle to (shared diarySoak). */
  soak: number;
}

export function AppShell({ hero, write, stage, aside, history, intensity, soak }: AppShellProps) {
  const shellStyle = { '--soak': String(soak) } as CSSProperties;
  return (
    <div className="app-shell" data-intensity={intensity} style={shellStyle} id="top">
      {/* THE ONE FULL-BLEED SCENE. Pinned to the viewport on the lowest layer;
          carries the cinematic journal-cover backdrop (warmed/darkened in CSS)
          and the intensity curdle veil. It is NEVER re-rendered per phase, so
          the scene stays continuous as states change over it. The art has a
          real alt; if it fails, the CSS fallback gradient shows behind it (no
          broken <img> box). */}
      <div className="stage-bg" aria-hidden="true">
        <img
          className="stage-bg__art"
          src="/journal-cover.png"
          alt=""
          aria-hidden="true"
          decoding="async"
          fetchPriority="high"
        />
        <span className="stage-bg__scrim" />
        <span className="stage-bg__soak" />
      </div>

      {/* THE STAGE: every region floats over the single scene. On phone this
          same container reflows to a readable vertical column (app.css). */}
      <main className="app-stage-frame">
        {/* Title / wordmark — top-left, small, over its own scrim for AA. The
            wordmark is the stable brand link; the `hero` slot carries the
            eyebrow + headline + CTA copy below it. */}
        <div className="stage-layer stage-title">
          <a className="stage-title__brand" href="#top">
            My Horror Diary
          </a>
          {hero}
        </div>

        {/* Story Bank trigger + drawer — TOP-RIGHT (the "Next Level" slot). */}
        <div className="stage-layer stage-bank">{history}</div>

        {/* THE DIARY — dead centre, the dominant subject. Scrolls internally. */}
        <section className="stage-layer stage-diary" aria-label="The diary">
          {stage}
        </section>

        {/* WRITE controls — lower third, centred under the diary (the banner). */}
        <section className="stage-layer stage-write" aria-label="Write tonight's entry">
          {write}
        </section>

        {/* SCHOOL MAP — the required 6-character map, a corner inset always on
            screen (phone: below the diary, shrunk, never cropped). */}
        <aside className="stage-layer stage-map" aria-label="School map">
          {aside}
        </aside>
      </main>
    </div>
  );
}

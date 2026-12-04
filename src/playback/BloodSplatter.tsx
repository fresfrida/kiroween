/**
 * Blood splatter on ONE diary page, drawn in code (inline SVG). Presentational:
 * it draws exactly the drops `splatterPlan` (src/shared/bloodSplatter.ts) hands
 * it and decides nothing about how much blood a level gets.
 *
 * The SVG covers the page area of the picture (positioned by app.css from the
 * same page-frame custom properties as the soak), sits ABOVE the paper and
 * BELOW the text, is aria-hidden and pointer-events none. Each drop is a main
 * blob with a turbulence-displaced (ragged) edge, a few flung satellites, and
 * for a drip a tapered run down the page. New drops land with a quick scale-in
 * (CSS `.blood-drop`), which the reduced-motion gate in effects.css turns off.
 */

import { useId } from 'react';
import type { Drop } from '../shared/bloodSplatter';

/**
 * The page area's width / height: the picture's gold page frame is 35.5% of
 * 1920px wide by 92.8% of 1080px tall (the --pic-* custom properties), so a
 * viewBox of PAGE_W x 100 keeps every drop round at any page size.
 */
const PAGE_W = Math.round(((0.355 * 1920) / (0.928 * 1080)) * 100 * 100) / 100;

const FILL = {
  blood: 'var(--blood)',
  bright: 'var(--blood-bright)',
  // An old scar: blood dried brown.
  dried: 'color-mix(in srgb, var(--blood) 62%, #3a2414)',
} as const;

interface BloodSplatterProps {
  side: 'left' | 'right';
  drops: Drop[];
  /** 'scars': the saved stories' permanent drops (brief 02e item 3). They do
   *  not land like a story's drops; only `fresh`'s drops fade in, once. */
  variant?: 'story' | 'scars';
  /** The story whose scars just appeared (its playback ended). */
  fresh?: string;
}

export function BloodSplatter({ side, drops, variant = 'story', fresh }: BloodSplatterProps) {
  const filterId = `blood-edge-${useId().replace(/:/g, '')}`;
  if (drops.length === 0) return null;
  // Drop x and radii are % of the page width; y and drip length % of its height.
  const sx = PAGE_W / 100;
  return (
    <svg
      className={`blood-splatter blood-splatter--${side}${variant === 'scars' ? ' blood-splatter--scars' : ''}`}
      viewBox={`0 0 ${PAGE_W} 100`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {/* Ragged, wet edges: a fine noise field displaces each blob's outline. */}
        <filter id={filterId} x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="0.9" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      {drops.map((d, i) => {
        const cx = d.x * sx;
        const cy = d.y;
        const r = d.r * sx;
        const fill = FILL[d.tone];
        const drop =
          variant === 'story' ? 'blood-drop' : fresh && d.key?.startsWith(`${fresh}:`) ? 'blood-scar blood-scar--fresh' : 'blood-scar';
        return (
          <g
            key={d.key ?? i}
            className={drop}
            fill={fill}
            opacity={d.opacity}
            filter={`url(#${filterId})`}
            style={{ transformOrigin: `${cx}px ${cy}px` }}
          >
            <ellipse cx={cx} cy={cy} rx={r} ry={r * 0.92} />
            {d.satellites.map((s, j) => (
              <circle key={j} cx={cx + s.dx * sx} cy={cy + s.dy * sx} r={s.r * sx} />
            ))}
            {d.kind === 'drip' && d.dripLength > 0 && <path d={dripPath(cx, cy, r, d.dripLength)} />}
          </g>
        );
      })}
    </svg>
  );
}

/** A tapered run from the blob down the page, ending in a small bead. */
function dripPath(cx: number, cy: number, r: number, length: number): string {
  const w = r * 0.45;
  const end = cy + length;
  const bead = Math.max(w * 0.9, 0.3);
  return [
    `M ${cx - w} ${cy}`,
    `C ${cx - w} ${cy + length * 0.5} ${cx - w * 0.3} ${end - bead * 2} ${cx - bead} ${end}`,
    `A ${bead} ${bead} 0 1 0 ${cx + bead} ${end}`,
    `C ${cx + w * 0.3} ${end - bead * 2} ${cx + w} ${cy + length * 0.5} ${cx + w} ${cy}`,
    'Z',
  ].join(' ');
}

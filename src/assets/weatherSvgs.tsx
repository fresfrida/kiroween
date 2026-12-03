/**
 * Code-drawn bad-weather atmosphere — the storm behind the toy-block school.
 * NO image files. This is INTENSITY-driven atmosphere, not story data: it reads
 * the chosen level only and never a timeline effect, so it adds nothing to the
 * shared schema.
 *
 *   intensity 1   -> calm, near-clear (a faint overcast wash)
 *   intensity 2-3 -> light rain, dimming sky
 *   intensity 4-5 -> full thunderstorm: dense rain, dark sky, lightning flashes
 *
 * The lightning uses the SAME rate variable as the map `flicker` effect
 * (--fx-rate on .fx-room-flicker; here --storm-rate) so a flash can coincide with a
 * flickering light and the two read as linked. All motion is in effects.css and
 * is disabled under prefers-reduced-motion (static overcast / steady flash-off).
 *
 * Lower map layer, decorative only: pointer-events none, never covers the UI.
 */

import type { Intensity } from '../shared/timeline';

export interface WeatherVisualProps {
  intensity: Intensity;
}

/** Storm parameters derived from intensity in ONE place. */
function stormParams(intensity: Intensity) {
  const rainCount = intensity <= 1 ? 0 : intensity <= 3 ? 24 : 64;
  const skyDark = (intensity - 1) / 4; // 0 at level 1 .. 1 at level 5
  const hasLightning = intensity >= 4;
  const rainOpacity = intensity <= 1 ? 0 : 0.25 + (intensity - 2) * 0.12;
  // Flash cadence quickens with intensity; shared shape with the flicker effect.
  const stormRate = intensity >= 5 ? '2.6s' : '3.8s';
  return { rainCount, skyDark, hasLightning, rainOpacity, stormRate };
}

/** Deterministic pseudo-random so SSR/tests are stable (no Math.random). */
function seeded(i: number, salt: number): number {
  const x = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function WeatherSvg({ intensity }: WeatherVisualProps) {
  const { rainCount, skyDark, hasLightning, rainOpacity, stormRate } = stormParams(intensity);
  const W = 600;
  const H = 240;
  const label =
    intensity <= 1
      ? 'calm overcast sky'
      : intensity <= 3
        ? 'light rain over the school'
        : 'a thunderstorm with lightning over the school';

  return (
    <svg
      className="weather"
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={label}
      style={{ ['--storm-rate' as string]: stormRate }}
    >
      {/* Darkening sky wash — opacity grows with intensity. */}
      <rect x={0} y={0} width={W} height={H} fill="#060509" opacity={0.15 + skyDark * 0.55} />
      {/* Storm clouds: darker band near the top, heavier at high intensity. */}
      <rect x={0} y={0} width={W} height={H * 0.45} fill="#0a0812" opacity={0.2 + skyDark * 0.5} />

      {/* Lightning flash overlay (level 4-5 only); strobe gated in CSS. */}
      {hasLightning && (
        <g className="weather__lightning" pointerEvents="none">
          <rect x={0} y={0} width={W} height={H} fill="var(--glow)" opacity={0.5} />
          <polyline
            points="300,0 320,70 290,80 330,160 310,160 350,240"
            fill="none"
            stroke="#fff"
            strokeWidth={3}
            opacity={0.9}
          />
        </g>
      )}

      {/* Rain streaks — a static field; the whole group animates falling in CSS. */}
      {rainCount > 0 && (
        <g className="weather__rain" stroke="var(--toy-blue)" strokeWidth={1.2} opacity={rainOpacity} pointerEvents="none">
          {Array.from({ length: rainCount }, (_, i) => {
            const x = seeded(i, 1) * W;
            const y = seeded(i, 2) * H;
            const len = 8 + seeded(i, 3) * (intensity >= 4 ? 16 : 8);
            return <line key={i} x1={x} y1={y} x2={x - 3} y2={y + len} />;
          })}
        </g>
      )}
    </svg>
  );
}

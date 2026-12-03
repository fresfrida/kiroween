/**
 * Coded SVG/CSS effect primitives. Each takes a `strength` (0..1 from
 * effectRules) and a `label` (its text alternative) and draws itself in viewBox
 * units anchored at (x, y). Decorative only: pointer-events none so they never
 * block the UI. All motion is guarded by `prefers-reduced-motion` in effects.css.
 */

interface EffectProps {
  x: number;
  y: number;
  strength: number;
  label: string;
}

/** A spreading stain: grime at low strength, blood pooling at high. */
export function Bloodstain({ x, y, strength, label }: EffectProps) {
  const r = 10 + strength * 26;
  const color = strength >= 0.5 ? 'var(--blood-bright)' : strength >= 0.3 ? 'var(--blood)' : '#4a3b2a';
  return (
    <g className="fx fx-fade" pointerEvents="none" aria-hidden="false">
      <title>{label}</title>
      <ellipse cx={x} cy={y + 24} rx={r} ry={r * 0.5} fill={color} opacity={0.35 + strength * 0.45} />
      <ellipse cx={x + r * 0.5} cy={y + 30} rx={r * 0.4} ry={r * 0.22} fill={color} opacity={0.3 + strength * 0.4} />
      {strength >= 0.6 && (
        <rect x={x - 1} y={y + 24} width={2} height={r * 0.9} fill={color} opacity={0.7} className="fx-drip" />
      )}
    </g>
  );
}

/** A room light that stutters; steady dim under reduced motion (CSS gated). */
export function FlickerLight({ x, y, strength, label }: EffectProps) {
  return (
    <g className="fx fx-flicker" style={{ ['--fx-rate' as string]: `${1.2 - strength}s` }} pointerEvents="none">
      <title>{label}</title>
      <circle cx={x} cy={y - 34} r={8 + strength * 4} fill="var(--toy-yellow)" opacity={0.5 + strength * 0.4} />
      <circle cx={x} cy={y - 34} r={16 + strength * 10} fill="var(--toy-yellow)" opacity={0.12 + strength * 0.12} />
    </g>
  );
}

/**
 * The room's light stutters: a near-black veil over the whole room that pulses
 * (faster as it strengthens). It is drawn UNDER the figures, so the figure in
 * its cold window light stays readable while the room goes dark around it.
 * Reduced motion: a steady dim (effects.css). Room-sized, not slot-relative.
 */
export function RoomFlicker({
  room,
  strength,
  label,
}: {
  room: { x: number; y: number; w: number; h: number };
  strength: number;
  label: string;
}) {
  return (
    <g className="fx fx-room-flicker" style={{ ['--fx-rate' as string]: `${1.4 - strength * 0.8}s` }} pointerEvents="none">
      <title>{label}</title>
      <rect x={room.x} y={room.y} width={room.w} height={room.h} rx={8} fill="var(--map-dark)" />
    </g>
  );
}

/** X-X "kaput" eyes floating above a character, drained ring. */
export function KaputEyes({ x, y, strength, label }: EffectProps) {
  const s = 4 + strength * 3;
  return (
    <g className="fx fx-fade" stroke="var(--ink)" strokeWidth={2.4} strokeLinecap="round" pointerEvents="none">
      <title>{label}</title>
      <line x1={x - 12 - s} y1={y - 46 - s} x2={x - 12 + s} y2={y - 46 + s} />
      <line x1={x - 12 + s} y1={y - 46 - s} x2={x - 12 - s} y2={y - 46 + s} />
      <line x1={x + 12 - s} y1={y - 46 - s} x2={x + 12 + s} y2={y - 46 + s} />
      <line x1={x + 12 + s} y1={y - 46 - s} x2={x + 12 - s} y2={y - 46 + s} />
    </g>
  );
}

/**
 * Story-driven storm localised over one room: rain streaks, and a lightning
 * bolt once the storm is strong. Tonally neutral weather, distinct from the
 * global intensity-driven atmosphere layer (weatherSvgs) — this one is named by
 * the timeline's mapEffects for a specific room/character. Motion (rain fall,
 * lightning flash) is in effects.css and is disabled under reduced motion.
 */
export function Storm({ x, y, strength, label }: EffectProps) {
  // Rain count and reach scale with strength; a small, room-sized cloud.
  const drops = Math.round(5 + strength * 9);
  const cloudW = 54;
  const top = y - 40;
  return (
    <g className="fx fx-storm" pointerEvents="none">
      <title>{label}</title>
      {/* storm cloud */}
      <ellipse cx={x} cy={top} rx={cloudW / 2} ry={10 + strength * 3} fill="#1a1622" opacity={0.55 + strength * 0.35} />
      <ellipse cx={x - 14} cy={top + 3} rx={16} ry={9} fill="#211c2e" opacity={0.5 + strength * 0.3} />
      <ellipse cx={x + 16} cy={top + 3} rx={14} ry={8} fill="#211c2e" opacity={0.5 + strength * 0.3} />
      {/* rain streaks (the group falls in CSS; steady under reduced motion) */}
      <g className="fx-storm-rain" stroke="var(--toy-blue)" strokeWidth={1.1} opacity={0.35 + strength * 0.4}>
        {Array.from({ length: drops }, (_, i) => {
          const dx = x - cloudW / 2 + (i / Math.max(1, drops - 1)) * cloudW;
          const y0 = top + 10;
          const len = 7 + strength * 7;
          return <line key={i} x1={dx} y1={y0} x2={dx - 2} y2={y0 + len} />;
        })}
      </g>
      {/* lightning bolt once the storm is strong (reduced-motion: steady, no flash) */}
      {strength >= 0.6 && (
        <polyline
          className="fx-storm-bolt"
          points={`${x + 4},${top + 6} ${x - 4},${y - 6} ${x + 3},${y - 6} ${x - 6},${y + 10}`}
          fill="none"
          stroke="var(--toy-yellow)"
          strokeWidth={2}
          opacity={0.85}
        />
      )}
    </g>
  );
}

/** The boiler-room locked door cracking open, glow leaking at high strength. */
export function LockedDoorCracks({ x, y, strength, label }: EffectProps) {
  const open = strength >= 0.7;
  return (
    <g className="fx fx-fade" pointerEvents="none">
      <title>{label}</title>
      <rect x={x - 14} y={y - 20} width={28} height={44} rx={3} fill="#1a1622" stroke="#3a3350" strokeWidth={2} />
      <path
        d={`M${x} ${y - 20} L${x + 2} ${y} L${x - 2} ${y + 12} L${x + 1} ${y + 24}`}
        stroke={open ? 'var(--glow)' : 'var(--ink-dim)'}
        strokeWidth={open ? 2.5 : 1.3}
        fill="none"
        opacity={0.5 + strength * 0.5}
      />
      {open && <rect x={x - 12} y={y - 18} width={10} height={40} fill="var(--glow)" opacity={0.25} />}
    </g>
  );
}

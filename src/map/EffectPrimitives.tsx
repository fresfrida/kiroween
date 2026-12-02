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

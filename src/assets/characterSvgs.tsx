/**
 * Code-drawn SVG for each cast member — toy-block minifig style. No image
 * files. Each is a self-contained <g>-less SVG sized to a 100x140 viewBox so
 * the map can place it at any slot size. Colours come from design tokens.
 *
 * A character "goes kaput" (X-X eyes) when the map passes `kaput`; a `drained`
 * strength desaturates the toy colour. These props come from the effect rules,
 * never hardcoded per character.
 */

import type { CharacterId } from '../shared/cast';

export interface CharacterVisualProps {
  /** True when kaputEyes is active for this character this beat. */
  kaput?: boolean;
  /** 0..1 — how drained/desaturated (from effect strength). */
  drained?: number;
  /** True when this character is highlighted as affected this beat. */
  affected?: boolean;
}

/** Eyes: normal dots, or X-X when kaput. */
function Eyes({ kaput }: { kaput?: boolean }) {
  if (kaput) {
    return (
      <g stroke="var(--ink)" strokeWidth={3} strokeLinecap="round">
        <line x1={34} y1={58} x2={44} y2={68} />
        <line x1={44} y1={58} x2={34} y2={68} />
        <line x1={56} y1={58} x2={66} y2={68} />
        <line x1={66} y1={58} x2={56} y2={68} />
      </g>
    );
  }
  return (
    <g fill="#1a1622">
      <circle cx={39} cy={63} r={4} />
      <circle cx={61} cy={63} r={4} />
    </g>
  );
}

/** A blocky minifig body with a head, a torso and a colour accent. */
function Minifig({
  bodyColor,
  headColor,
  kaput,
  drained = 0,
  affected,
  accent,
}: CharacterVisualProps & { bodyColor: string; headColor: string; accent: string }) {
  const opacity = 1 - drained * 0.45;
  return (
    <svg viewBox="0 0 100 140" width="100%" height="100%" role="presentation" style={{ opacity }}>
      {affected && (
        <ellipse cx={50} cy={120} rx={40} ry={9} fill="var(--glow)" opacity={0.35} />
      )}
      {/* legs */}
      <rect x={32} y={104} width="14" height="26" rx={3} fill={bodyColor} />
      <rect x={54} y={104} width="14" height="26" rx={3} fill={bodyColor} />
      {/* torso */}
      <rect x={28} y={74} width="44" height="36" rx={6} fill={bodyColor} />
      <rect x={28} y={74} width="44" height="12" rx={6} fill={accent} />
      {/* head */}
      <rect x={30} y={40} width="40" height="34" rx={10} fill={headColor} />
      <Eyes kaput={kaput} />
      {/* mouth: neutral toy smile, becomes a flat line when drained */}
      <path
        d={drained > 0.5 ? 'M40 81 H60' : 'M40 79 Q50 86 60 79'}
        stroke="#1a1622"
        strokeWidth={2.5}
        fill="none"
        strokeLinecap="round"
      />
      {affected && (
        <rect x={28} y={38} width="44" height="74" rx={12} fill="none" stroke="var(--glow)" strokeWidth={2} opacity={0.8} />
      )}
    </svg>
  );
}

/** Per-character colour recipes — toy-bright, distinct silhouettes by accent. */
const RECIPE: Record<CharacterId, { body: string; head: string; accent: string }> = {
  teacher: { body: 'var(--toy-blue)', head: '#f1cda0', accent: 'var(--toy-yellow)' },
  principal: { body: '#3a4a63', head: '#e9c49a', accent: 'var(--ink-dim)' },
  janitor: { body: 'var(--toy-green)', head: '#d9b48a', accent: '#6b5a44' },
  classmate: { body: 'var(--toy-yellow)', head: '#f1cda0', accent: 'var(--toy-red)' },
  auntie: { body: 'var(--toy-red)', head: '#f0c69c', accent: 'var(--toy-yellow)' },
  nurse: { body: '#e8e6ef', head: '#f1cda0', accent: 'var(--toy-blue)' },
};

/** Build the SVG component for one cast id. */
export function makeCharacterSvg(id: CharacterId) {
  const recipe = RECIPE[id];
  function CharacterSvg(props: CharacterVisualProps) {
    return <Minifig {...props} bodyColor={recipe.body} headColor={recipe.head} accent={recipe.accent} />;
  }
  CharacterSvg.displayName = `CharacterSvg(${id})`;
  return CharacterSvg;
}

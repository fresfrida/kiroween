/**
 * One toy-block character placed at a room slot. Presentational: it receives
 * the cast entry, whether it is affected, and whether its eyes go kaput plus a
 * drain strength. The visual itself resolves through the ASSET SEAM
 * (getCharacterVisual) — this component never imports a specific SVG, so an
 * image-file variant swaps in with no change here.
 */

import type { Character } from '../shared/cast';
import { getCharacterVisual } from '../assets/assetSource';

interface MapCharacterProps {
  character: Character;
  /** Centre of the room slot in viewBox units. */
  x: number;
  y: number;
  affected: boolean;
  kaput: boolean;
  drained: number;
}

const SLOT_W = 44;
const SLOT_H = 62;

export function MapCharacter({ character, x, y, affected, kaput, drained }: MapCharacterProps) {
  const Visual = getCharacterVisual(character.id as Parameters<typeof getCharacterVisual>[0]);
  return (
    <g>
      <foreignObject x={x - SLOT_W / 2} y={y - SLOT_H / 2} width={SLOT_W} height={SLOT_H} pointerEvents="none">
        <div style={{ width: '100%', height: '100%' }} aria-hidden="true">
          <Visual affected={affected} kaput={kaput} drained={drained} />
        </div>
      </foreignObject>
      <text x={x} y={y + SLOT_H / 2 + 10} fontSize={9} textAnchor="middle" fontFamily="var(--font-ui)" fill="var(--ink-dim)">
        {character.name}
      </text>
    </g>
  );
}

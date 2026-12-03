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

/**
 * The figure's box around the slot centre, in viewBox units: as large as
 * SLOT_REACH (mapFocus.ts) allows. The visual is a 100x140 picture, so the box
 * keeps that shape; its top sits at the reach's top (slot - 60) and its bottom
 * leaves room for the name under it.
 */
const FIG_TOP = -60;
const FIG_H = 101;
const FIG_W = Math.round((FIG_H * 100) / 140); // 72
/** The name: baseline under the figure, on an opaque backing (>= 4.5:1). */
const NAME_SIZE = 9;
const NAME_BASELINE = 52;
const NAME_PAD_X = 3;
/** The drift test's own text estimate (~0.6em a character), so the backing always covers the text. */
const nameHalfWidth = (name: string) => (name.length * NAME_SIZE * 0.6) / 2 + NAME_PAD_X;

export function MapCharacter({ character, x, y, affected, kaput, drained }: MapCharacterProps) {
  const Visual = getCharacterVisual(character.id as Parameters<typeof getCharacterVisual>[0]);
  const half = nameHalfWidth(character.name);
  return (
    <g className="map-character">
      {/* The faint, COLD window light the figure stands in, so it reads on the
          dark painting without warming it (gradient defined in MapSvg). */}
      <ellipse className="map-character__light" cx={x} cy={y + 2} rx={30} ry={40} fill="url(#map-window-light)" />
      {/* The figure, with a crisp dark outline (filter defined in MapSvg). */}
      <foreignObject
        className="map-character__figure"
        x={x - FIG_W / 2}
        y={y + FIG_TOP}
        width={FIG_W}
        height={FIG_H}
        pointerEvents="none"
      >
        <div style={{ width: '100%', height: '100%', filter: 'url(#map-figure-outline)' }} aria-hidden="true">
          <Visual affected={affected} kaput={kaput} drained={drained} />
        </div>
      </foreignObject>
      <rect
        className="map-character__name-bg"
        x={x - half}
        y={y + NAME_BASELINE - NAME_SIZE - 1}
        width={half * 2}
        height={NAME_SIZE + 4}
        rx={3}
        fill="var(--map-name-bg)"
      />
      <text x={x} y={y + NAME_BASELINE} fontSize={NAME_SIZE} textAnchor="middle" fontFamily="var(--font-ui)" fill="var(--map-name-ink)">
        {character.name}
      </text>
    </g>
  );
}

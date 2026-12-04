/**
 * One toy-block character placed at a room slot. Presentational: it receives
 * the cast entry, whether it is affected, and whether its eyes go kaput plus a
 * drain strength. The visual itself resolves through the ASSET SEAM
 * (getCharacterVisual) — this component never imports a specific SVG, so an
 * image-file variant swaps in with no change here.
 */

import type { Character } from '../shared/cast';
import { getCharacterVisual } from '../assets/assetSource';
import { labelBox, labelSizes, type LabelSizes } from './mapLabels';

interface MapCharacterProps {
  character: Character;
  /** Centre of the room slot in viewBox units. */
  x: number;
  y: number;
  affected: boolean;
  kaput: boolean;
  drained: number;
  /** 1 / the camera's scale: the label keeps its on-screen size while zoomed. */
  labelScale?: number;
  /** The room's name, shown smaller under the character's name while zoomed. */
  room?: string;
  /** The label's font sizes for the map's drawn width (mapLabels.labelSizes). */
  sizes?: LabelSizes;
  /** Show the name label. At rest the map shows faces only: a name wider than its room cannot sit under the face without covering a neighbour. */
  showName?: boolean;
}

/**
 * The figure's box around the slot centre, in viewBox units: as large as
 * SLOT_REACH (mapFocus.ts) allows. The visual is a 100x140 picture, so the box
 * keeps that shape; its top sits at the reach's top (slot - 60).
 */
const FIG_TOP = -60;
const FIG_H = 101;
const FIG_W = Math.round((FIG_H * 100) / 140); // 72

export function MapCharacter({ character, x, y, affected, kaput, drained, labelScale = 1, room, sizes = labelSizes(), showName = true }: MapCharacterProps) {
  const Visual = getCharacterVisual(character.id as Parameters<typeof getCharacterVisual>[0]);
  const box = labelBox(character.name, sizes, room);
  const cx = x;
  const top = y + box.y;
  // Scale about the label's top centre, the point that stays under the figure.
  const transform = labelScale === 1 ? undefined : `translate(${cx}px, ${top}px) scale(${labelScale}) translate(${-cx}px, ${-top}px)`;
  return (
    <g className="map-character">
      {/* The name stays the accessible name and a tooltip when the label is hidden. */}
      <title>{character.name}</title>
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
      {/* One label per character (brief 02f item 8): the CAST name in Cinzel
          caps on an opaque backing (>= 4.5:1), the room under it while zoomed. */}
      {showName && (
      <g className="map-character__label" style={transform ? { transform } : undefined}>
        <rect
          className="map-character__name-bg"
          x={cx + box.x}
          y={top}
          width={box.w}
          height={box.h}
          rx={4}
          fill="var(--map-name-bg)"
        />
        <text
          className="map-character__name"
          x={cx}
          y={y + box.nameBaseline}
          fontSize={sizes.name}
          textAnchor="middle"
          fontFamily="var(--font-title)"
          fill="var(--map-name-ink)"
        >
          {character.name}
        </text>
        {room && box.roomBaseline !== undefined && (
          <text
            className="map-character__room"
            x={cx}
            y={y + box.roomBaseline}
            fontSize={sizes.room}
            textAnchor="middle"
            fontFamily="var(--font-body)"
            fill="var(--map-name-ink)"
          >
            {room}
          </text>
        )}
      </g>
      )}
    </g>
  );
}

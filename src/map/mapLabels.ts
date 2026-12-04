/**
 * The figures' name labels on the school map (brief 02f item 8): one label per
 * character, the name from CAST in Cinzel capitals, exactly as on the thought
 * cards. Pure geometry, no React.
 *
 * Label sizes are set in layout px (the stage's design px) and turned into
 * viewBox units from the map's measured layout width, so a name is 13 px
 * whatever size the School panel draws the map at (360 tall in write mode,
 * 280 in play mode): >= 12 screen px at 1440 x 810. While the camera zooms,
 * SchoolMap scales each label by 1 / the camera's scale, so it keeps that
 * size; then the room's name shows smaller (12 px) under it.
 */

import { MAP_VIEWBOX } from '../assets/mapGeometry';

/** The name and the room line, layout px. */
export const NAME_PX = 13;
export const ROOM_PX = 12;
/** The map's layout width before it is measured (the write-mode School panel). */
export const DEFAULT_MAP_PX = 311;
/** Width budgets, em per character, just above what Chromium measures (Cinzel bold caps with tracking <= 0.753; the book serif <= 0.61). */
export const NAME_EM = 0.78;
export const ROOM_EM = 0.64;
/** The label's top, below the figure's box (MapCharacter: top -60, height 101). */
export const LABEL_TOP = 43;

export interface LabelSizes {
  /** Font sizes and padding, viewBox units. */
  name: number;
  room: number;
  padX: number;
  padY: number;
}

/** Label sizes in viewBox units for a map drawn `mapPx` layout px wide. */
export function labelSizes(mapPx: number = DEFAULT_MAP_PX): LabelSizes {
  const unit = MAP_VIEWBOX.width / (mapPx > 0 ? mapPx : DEFAULT_MAP_PX);
  return { name: NAME_PX * unit, room: ROOM_PX * unit, padX: 3 * unit, padY: 1.5 * unit };
}

export interface LabelBox {
  /** Left, top, width, height relative to the figure's slot centre. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Baselines of the name and (when shown) the room line, relative to the slot. */
  nameBaseline: number;
  roomBaseline?: number;
}

/** The label's backing box around one figure: wide and tall enough for its lines. */
export function labelBox(name: string, sizes: LabelSizes, room?: string): LabelBox {
  const nameW = name.length * sizes.name * NAME_EM;
  const roomW = room ? room.length * sizes.room * ROOM_EM : 0;
  const w = Math.max(nameW, roomW) + 2 * sizes.padX;
  const nameBaseline = LABEL_TOP + sizes.padY + sizes.name * 0.8;
  const roomBaseline = room ? nameBaseline + sizes.room * 1.05 : undefined;
  const bottom = (roomBaseline ?? nameBaseline) + (room ? sizes.room : sizes.name) * 0.25 + sizes.padY;
  return { x: -w / 2, y: LABEL_TOP, w, h: bottom - LABEL_TOP, nameBaseline, roomBaseline };
}

export interface PlacedLabel {
  id: string;
  name: string;
  /** The figure's slot centre, viewBox units. */
  x: number;
  y: number;
}

type Rect = { x: number; y: number; w: number; h: number };
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The shift that keeps [left, left + w] inside the map's width (0 when it fits). */
function clampShift(left: number, w: number): number {
  if (left < 0) return -left;
  const over = left + w - MAP_VIEWBOX.width;
  return over > 0 ? -over : 0;
}

/**
 * Where each overview label goes (02f item 8): kept inside the map's width,
 * and a label that overlaps one above it moves down just clear of it. Nothing
 * is ever truncated. Returns each id's shift from its default place.
 */
export function layoutLabels(labels: readonly PlacedLabel[], sizes: LabelSizes): Map<string, { dx: number; dy: number }> {
  const placed: Rect[] = [];
  const out = new Map<string, { dx: number; dy: number }>();
  for (const l of [...labels].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const b = labelBox(l.name, sizes);
    const left = l.x + b.x;
    const dx = clampShift(left, b.w);
    const box = { x: left + dx, y: l.y + b.y, w: b.w, h: b.h };
    let dy = 0;
    for (let moved = true; moved; ) {
      moved = false;
      for (const p of placed) {
        if (overlap({ ...box, y: box.y + dy }, p)) {
          dy = p.y + p.h + sizes.padY * 2 - box.y;
          moved = true;
        }
      }
    }
    out.set(l.id, { dx, dy });
    placed.push({ ...box, y: box.y + dy });
  }
  return out;
}

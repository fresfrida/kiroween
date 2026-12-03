/**
 * The ONE school-map geometry, on the Owner's painting (public/school-map.webp).
 *
 * MAP_VIEWBOX is the picture itself, 1 unit = 1 picture pixel, and MAP_ROOMS
 * are rects on the building. Every room is large enough to hold a character
 * slot plus everything drawn around it (SLOT_REACH in src/map/mapFocus.ts;
 * MapSvg.test.tsx checks it). Ids and names are the cast's mapPositionIds.
 *
 *   Principal's Office = the clock tower
 *   Classroom = left wing, upper floors   | Sickbay = right wing, upper floors
 *   Back Row  = left wing, ground floor   | Canteen = right wing, ground floor
 *   Boiler Room = a basement strip at street level under the right wing (grate)
 */

export interface MapRoom {
  id: string;
  name: string;
  /** Rect in viewBox units (= picture pixels). */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The picture, and the viewBox: 820x950 picture pixels. */
export const MAP_PICTURE_SRC = '/school-map.webp';
export const MAP_VIEWBOX = { width: 820, height: 950 } as const;

/** The six rooms, keyed to the cast's mapPositionId. ONE source of placement. */
export const MAP_ROOMS: readonly MapRoom[] = [
  { id: 'map.classroom', name: 'Classroom', x: 60, y: 380, w: 200, h: 178 },
  { id: 'map.backRow', name: 'Back Row', x: 60, y: 598, w: 200, h: 120 },
  { id: 'map.office', name: "Principal's Office", x: 305, y: 40, w: 150, h: 290 },
  { id: 'map.sickbay', name: 'Sickbay', x: 460, y: 380, w: 260, h: 178 },
  { id: 'map.canteen', name: 'Canteen', x: 460, y: 598, w: 260, h: 120 },
  { id: 'map.boilerRoom', name: 'Boiler Room', x: 460, y: 762, w: 260, h: 120 },
] as const;

/** The sky above the roofline (the teal tint, where a storm reads). */
export const MAP_SKY_BAND_H = 330;

/** Centre of a room's character slot, in viewBox units. */
export function roomSlot(room: MapRoom): { x: number; y: number } {
  return { x: room.x + room.w / 2, y: room.y + room.h / 2 };
}

/** Name plates: one rule for every room — centred just under it. */
export const PLATE = { gap: 3, h: 36, fontSize: 24, padX: 12 } as const;
export function roomPlate(room: MapRoom): { x: number; y: number; w: number; h: number } {
  // ~0.58em per character of the UI face, plus padding.
  const w = Math.round(room.name.length * PLATE.fontSize * 0.58 + 2 * PLATE.padX);
  return { x: room.x + room.w / 2 - w / 2, y: room.y + room.h + PLATE.gap, w, h: PLATE.h };
}

/**
 * The map CAMERA: which part of the school map to frame for the active beat.
 *
 * Pure geometry, no React. The rooms in play are the ones the active beat's
 * `mapEffects` name (through each character's `mapPositionId`) — never the
 * thoughts, which can name the whole cast and arrive later in the beat. No
 * effects means the whole map.
 *
 * The frame is the union of each active room's rect, everything drawn around
 * its character slot (SLOT_REACH: the character, its name, every effect
 * primitive) and the room's name plate, plus a little padding, grown to the
 * map's own shape and kept inside the map. SchoolMap turns it into a CSS transform; the SVG and its
 * viewBox never change.
 */

import { MAP_ROOMS, MAP_VIEWBOX, roomPlate, roomSlot } from '../assets/mapGeometry';
import { getCharacter } from '../shared/cast';
import type { MapEffect } from '../shared/timeline';

export interface MapBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const FULL_MAP: MapBox = { x: 0, y: 0, w: MAP_VIEWBOX.width, h: MAP_VIEWBOX.height };

/**
 * How far the drawing around a character slot reaches from the slot centre, in
 * viewBox units. It covers:
 *  - the character (MapCharacter's 44x62 slot: x +-22, y +-31);
 *  - (its name label is not in here: it keeps one on-screen size, scaled by
 *    1 / the camera, and mapFocus.test checks it stays inside the frame);
 *  - every effect primitive at full strength (flicker glow to y-60, the
 *    bloodstain pool to x+-36 and its drip to y+56.4, storm cloud and kaput
 *    eyes to y-53).
 * mapFocus.test.tsx draws each primitive and fails if one grows past this.
 */
export const SLOT_REACH = { left: -44, right: 44, top: -60, bottom: 57 } as const;

/** Breathing room around the framed rooms, viewBox units. */
export const FOCUS_PAD = 12;

/** Below this zoom the move is too small to read as a camera: show the whole map. */
export const MIN_ZOOM = 1.15;

/** The rooms the active beat's map effects happen in, in order, no repeats. */
export function focusRoomIds(mapEffects: readonly MapEffect[]): string[] {
  const ids: string[] = [];
  for (const e of mapEffects) {
    const id = getCharacter(e.characterId)?.mapPositionId;
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

/** The part of the map to show for these rooms (the whole map for none). */
export function focusBox(roomIds: readonly string[]): MapBox {
  const rooms = MAP_ROOMS.filter((r) => roomIds.includes(r.id));
  if (rooms.length === 0) return FULL_MAP;

  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const r of rooms) {
    const s = roomSlot(r);
    x0 = Math.min(x0, r.x, s.x + SLOT_REACH.left);
    y0 = Math.min(y0, r.y, s.y + SLOT_REACH.top);
    x1 = Math.max(x1, r.x + r.w, s.x + SLOT_REACH.right);
    // ...and its name plate under it (at its full-map height: zoomed, the plate
    // is smaller, so it always fits).
    const p = roomPlate(r);
    y1 = Math.max(y1, r.y + r.h, s.y + SLOT_REACH.bottom, p.y + p.h);
  }
  x0 -= FOCUS_PAD;
  y0 -= FOCUS_PAD;
  x1 += FOCUS_PAD;
  y1 += FOCUS_PAD;

  // Grow the short side so the frame has the map's own shape (no stretching).
  const { width: W, height: H } = MAP_VIEWBOX;
  const aspect = W / H;
  let w = x1 - x0;
  let h = y1 - y0;
  if (w / h < aspect) w = h * aspect;
  else h = w / aspect;
  if (W / w < MIN_ZOOM) return FULL_MAP;

  // Centre on the rooms, then slide back inside the map.
  const x = clamp((x0 + x1) / 2 - w / 2, 0, W - w);
  const y = clamp((y0 + y1) / 2 - h / 2, 0, H - h);
  return { x: round(x), y: round(y), w: round(w), h: round(h) };
}

/**
 * How much the camera magnifies the map to show `box`: the ONE camera scale.
 * The transform uses it, and the name plates divide by it so they keep the
 * same on-screen size at any zoom.
 */
export function cameraScale(box: MapBox): number {
  return round(MAP_VIEWBOX.width / box.w, 4);
}

/**
 * The CSS transform that shows `box` in the map's frame (transform-origin 0 0):
 * move the box's corner to the origin, then scale it up to fill. Always the same
 * two functions, so a CSS transition eases between any two frames.
 */
export function cameraTransform(box: MapBox): string {
  const s = cameraScale(box);
  const tx = round((-box.x / MAP_VIEWBOX.width) * 100, 3);
  const ty = round((-box.y / MAP_VIEWBOX.height) * 100, 3);
  return `scale(${s}) translate(${tx}%, ${ty}%)`;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

function round(n: number, places = 2): number {
  const f = 10 ** places;
  return Math.round(n * f) / f + 0; // + 0 turns -0 into 0
}

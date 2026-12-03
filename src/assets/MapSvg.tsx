/**
 * The school map: the Owner's painting of the school at night (graded dark
 * grey, public/school-map.webp) with the six rooms placed ON the building. It
 * never moves and never changes scene; rooms keep fixed positions.
 *
 * ONE geometry: MAP_VIEWBOX is the picture itself, 1 unit = 1 picture pixel, and
 * MAP_ROOMS are rects on it. Every room is large enough to hold a character
 * slot plus everything drawn around it (SLOT_REACH in src/map/mapFocus.ts;
 * MapSvg.test.tsx checks it). Rooms are transparent areas of the painting, not
 * boxes: an idle room shows only its name plate, just under it.
 *
 *   Principal's Office = the clock tower
 *   Classroom = left wing, upper floors   | Sickbay = right wing, upper floors
 *   Back Row  = left wing, ground floor   | Canteen = right wing, ground floor
 *   Boiler Room = a basement strip at street level under the right wing (grate)
 *
 * This is the base map only (picture, sky tint, grate, plates). Characters,
 * effects and the active-room outline are overlaid by SchoolMap so the single
 * map stays presentational.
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

export function MapSvg({ children }: { children?: React.ReactNode }) {
  const { width: W, height: H } = MAP_VIEWBOX;
  const boiler = MAP_ROOMS.find((r) => r.id === 'map.boilerRoom');
  return (
    <svg
      className="map-svg"
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="School map: a painting of the school at night with six rooms"
      style={{ display: 'block' }}
    >
      <defs>
        {/* The faint cold window light each figure stands in (MapCharacter). */}
        <radialGradient id="map-window-light">
          <stop offset="0%" stopColor="var(--map-window-light)" stopOpacity={0.42} />
          <stop offset="60%" stopColor="var(--map-window-light)" stopOpacity={0.14} />
          <stop offset="100%" stopColor="var(--map-window-light)" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="map-sky-tint" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--map-sky)" stopOpacity={0.7} />
          <stop offset="100%" stopColor="var(--map-sky)" stopOpacity={0} />
        </linearGradient>
      </defs>

      {/* Ground under the picture (only seen if the picture fails to load). */}
      <rect x={0} y={0} width={W} height={H} fill="var(--map-ground)" />
      <image href={MAP_PICTURE_SRC} x={0} y={0} width={W} height={H} preserveAspectRatio="none" aria-hidden="true" />
      {/* Dark teal over the sky band, fading into the roofline. */}
      <rect className="map-sky" x={0} y={0} width={W} height={MAP_SKY_BAND_H} fill="url(#map-sky-tint)" />

      {/* The boiler room's basement grate, behind its figure. */}
      {boiler && <BoilerGrate room={boiler} />}

      {children}

      {/* Plates last, so effects never hide a room's name. */}
      {MAP_ROOMS.map((r) => {
        const p = roomPlate(r);
        return (
          <g key={r.id} className="map-plate">
            <rect x={p.x} y={p.y} width={p.w} height={p.h} rx={6} fill="var(--map-plate)" stroke="var(--map-plate-edge)" strokeWidth={1.5} />
            <text
              x={p.x + p.w / 2}
              y={p.y + p.h / 2}
              dominantBaseline="central"
              textAnchor="middle"
              fontSize={PLATE.fontSize}
              fontFamily="var(--font-ui)"
              fill="var(--map-plate-ink)"
            >
              {r.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** A low basement window with bars across the boiler room. Tokens only. */
function BoilerGrate({ room }: { room: MapRoom }) {
  const s = roomSlot(room);
  const x0 = room.x + 18;
  const x1 = room.x + room.w - 18;
  const y0 = s.y - 26;
  const h = 52;
  const bars = [];
  for (let x = x0 + 12; x < x1; x += 14) bars.push(x);
  return (
    <g className="map-grate" aria-hidden="true">
      <rect x={x0} y={y0} width={x1 - x0} height={h} rx={4} fill="var(--map-dark)" opacity={0.55} stroke="var(--map-grate)" strokeWidth={2} />
      {bars.map((x) => (
        <line key={x} x1={x} y1={y0 + 2} x2={x} y2={y0 + h - 2} stroke="var(--map-grate)" strokeWidth={2.5} />
      ))}
    </g>
  );
}

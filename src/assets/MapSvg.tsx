/**
 * Code-drawn SVG school schematic — a blocky toy-block floorplan. No image
 * files. It never moves and never changes scene; rooms keep fixed positions.
 * The `viewBox` makes it crisp and scalable; the SchoolMap places characters
 * and effects on top using the shared position table (MAP_SLOTS).
 *
 * This is the base map only (walls, rooms, labels). Characters and effects are
 * overlaid by SchoolMap so the single map stays presentational.
 */

export interface MapRoom {
  id: string;
  name: string;
  /** Rect in viewBox units. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The six rooms, keyed to the cast's mapPositionId. ONE source of placement. */
export const MAP_ROOMS: readonly MapRoom[] = [
  { id: 'map.classroom', name: 'Classroom', x: 20, y: 20, w: 170, h: 120 },
  { id: 'map.backRow', name: 'Back Row', x: 20, y: 150, w: 170, h: 70 },
  { id: 'map.office', name: "Principal's Office", x: 210, y: 20, w: 150, h: 95 },
  { id: 'map.sickbay', name: 'Sickbay', x: 210, y: 125, w: 150, h: 95 },
  { id: 'map.canteen', name: 'Canteen', x: 380, y: 20, w: 200, h: 120 },
  { id: 'map.boilerRoom', name: 'Boiler Room', x: 380, y: 150, w: 200, h: 70 },
] as const;

export const MAP_VIEWBOX = { width: 600, height: 240 } as const;

/** Centre of a room's character slot, in viewBox units. */
export function roomSlot(room: MapRoom): { x: number; y: number } {
  return { x: room.x + room.w / 2, y: room.y + room.h / 2 };
}

export function MapSvg({ children }: { children?: React.ReactNode }) {
  return (
    <svg
      viewBox={`0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`}
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="School floorplan with six rooms"
      style={{ display: 'block' }}
    >
      {/* ground */}
      <rect x={0} y={0} width={MAP_VIEWBOX.width} height={MAP_VIEWBOX.height} rx={14} fill="var(--surface-raised)" />
      {MAP_ROOMS.map((r) => (
        <g key={r.id}>
          <rect
            x={r.x}
            y={r.y}
            width={r.w}
            height={r.h}
            rx={8}
            fill="var(--surface)"
            stroke="#3a3350"
            strokeWidth={2}
          />
          {/* toy-block roof strip */}
          <rect x={r.x} y={r.y} width={r.w} height={10} rx={6} fill="#2c2638" />
          <text
            x={r.x + 8}
            y={r.y + 26}
            fontSize={11}
            fontFamily="var(--font-ui)"
            fill="var(--ink-dim)"
          >
            {r.name}
          </text>
        </g>
      ))}
      {children}
    </svg>
  );
}

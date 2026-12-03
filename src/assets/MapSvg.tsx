/**
 * The school map: the Owner's painting of the school at night (graded dark
 * grey, public/school-map.webp) with the six rooms placed ON the building. It
 * never moves and never changes scene; rooms keep fixed positions.
 *
 * The ONE geometry (picture size, rooms, slots, plates) lives in
 * mapGeometry.ts. Rooms are transparent areas of the painting, not boxes: an
 * idle room shows only its name plate, just under it.
 *
 * This is the base map only (picture, sky tint, grate, plates). Characters,
 * effects and the active-room outline are overlaid by SchoolMap so the single
 * map stays presentational.
 */

import { MAP_PICTURE_SRC, MAP_ROOMS, MAP_SKY_BAND_H, MAP_VIEWBOX, PLATE, roomPlate, roomSlot, type MapRoom } from './mapGeometry';

export interface MapVisualProps {
  children?: React.ReactNode;
  /**
   * The name plates under the camera: `scale` is 1 / the camera's scale, so a
   * plate keeps the same on-screen size at any zoom (anchored at its top
   * centre, just under its room); `rooms`, when given, are the only rooms whose
   * plates show (the frame's focus while zoomed). Default: every plate, 1:1.
   */
  plates?: { scale: number; rooms?: readonly string[] };
}

export function MapSvg({ children, plates }: MapVisualProps) {
  const { width: W, height: H } = MAP_VIEWBOX;
  const plateScale = plates?.scale ?? 1;
  const plateRooms = plates?.rooms ? MAP_ROOMS.filter((r) => plates.rooms?.includes(r.id)) : MAP_ROOMS;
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
        {/* The intensity's red edge (the old card vignette), drawn by SchoolMap
            over the camera's frame, UNDER the figures. */}
        <radialGradient id="map-vignette" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.55" stopColor="var(--atmos-edge, transparent)" stopOpacity={0} />
          <stop offset="1" stopColor="var(--atmos-edge, transparent)" stopOpacity={1} />
        </radialGradient>
        {/* A crisp dark outline round each figure: its shape grown 2.5 units,
            filled dark, drawn under it (MapCharacter). */}
        <filter id="map-figure-outline" x="-15%" y="-15%" width="130%" height="130%">
          <feMorphology in="SourceAlpha" operator="dilate" radius={2.5} result="grown" />
          <feFlood style={{ floodColor: 'var(--map-figure-edge)' }} result="edge" />
          <feComposite in="edge" in2="grown" operator="in" result="outline" />
          <feMerge>
            <feMergeNode in="outline" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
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

      {/* Plates last, so effects never hide a room's name. Plates sit clear of
          every room (MapSvg.test), so they never cover a figure. */}
      {plateRooms.map((r) => {
        const p = roomPlate(r);
        const cx = p.x + p.w / 2;
        const transform = plateScale === 1 ? undefined : `translate(${cx}px, ${p.y}px) scale(${plateScale}) translate(${-cx}px, ${-p.y}px)`;
        return (
          <g key={r.id} className="map-plate" style={transform ? { transform } : undefined}>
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

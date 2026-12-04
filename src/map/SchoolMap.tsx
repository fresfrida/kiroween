/**
 * The single school map. Presentational: it takes the active beat's mapEffects
 * and the timeline's affectedCharacterIds and renders ONLY what they name. No
 * story logic, no fetching. The base map resolves through the ASSET SEAM
 * (getMapVisual); characters through MapCharacter (also seam-backed). Effects
 * are drawn by the effect primitives, scaled by the shared effectRules helper.
 *
 * Camera: the map frames the rooms the active beat's effects happen in (see
 * mapFocus.ts) by a CSS transform on a wrapper inside a clipped frame; the SVG
 * and its viewBox never change. No effects -> the whole map. The move eases
 * over 600ms and is instant under reduced motion (effects.css).
 *
 * Layering: this whole map sits on a low z-index layer (set by the app CSS);
 * decorative effects use pointer-events:none so the UI above is never blocked.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { CAST, getCharacter } from '../shared/cast';
import type { Intensity, MapEffect } from '../shared/timeline';
import { effectState } from '../shared/effectRules';
import { getMapVisual } from '../assets/assetSource';
import { MAP_ROOMS, MAP_VIEWBOX, roomSlot } from '../assets/mapGeometry';
import { MapCharacter } from './MapCharacter';
import { DEFAULT_MAP_PX, labelSizes, layoutLabels } from './mapLabels';
import { FULL_MAP, cameraScale, cameraTransform, focusBox, focusRoomIds } from './mapFocus';
import { Bloodstain, KaputEyes, LockedDoorCracks, RoomFlicker, Storm } from './EffectPrimitives';

interface SchoolMapProps {
  intensity: Intensity;
  mapEffects: MapEffect[];
  affectedCharacterIds: string[];
}

const SLOT_BY_POSITION = Object.fromEntries(MAP_ROOMS.map((r) => [r.id, roomSlot(r)]));
const ROOM_BY_POSITION = Object.fromEntries(MAP_ROOMS.map((r) => [r.id, r]));
/** Every figure's label anchor (brief 02f item 8). */
const LABEL_ANCHORS = CAST.flatMap((c) => {
  const slot = SLOT_BY_POSITION[c.mapPositionId];
  return slot ? [{ id: c.id, name: c.name, x: slot.x, y: slot.y }] : [];
});

/** The map's drawn layout width (design px on the stage; unaffected by the
 *  stage's scale transform), so labels keep one on-screen size. */
function useMapWidth(ref: RefObject<HTMLDivElement | null>): number {
  const [w, setW] = useState(DEFAULT_MAP_PX);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (el.offsetWidth > 0) setW(el.offsetWidth);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

/**
 * Effects that lie on the floor of the room, drawn UNDER the figures so the
 * figure and its name stay on top (the blood pools at its feet; the cracked
 * door stands beside it). Every other effect is drawn OVER the figures: kaput
 * eyes sit on the eyes, the storm hangs above.
 */
const UNDER_FIGURES: ReadonlySet<MapEffect['effect']> = new Set(['bloodstain', 'lockedDoorCracks']);

/** Corner radius of a room's outline and of its hole in the spotlight scrim. */
const ROOM_RX = 8;

/**
 * The spotlight: the whole painting with a hole for each active room (even-odd
 * fill; rooms never overlap, MapSvg.test). Rounded holes match the outline.
 */
function spotlightPath(rooms: readonly { x: number; y: number; w: number; h: number }[]): string {
  const { width: W, height: H } = MAP_VIEWBOX;
  const r = ROOM_RX;
  const holes = rooms.map(
    ({ x, y, w, h }) =>
      `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}` +
      `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`,
  );
  return [`M0 0H${W}V${H}H0Z`, ...holes].join('');
}

export function SchoolMap({ intensity, mapEffects, affectedCharacterIds }: SchoolMapProps) {
  const MapVisual = getMapVisual();
  const mapRef = useRef<HTMLDivElement>(null);
  const mapPx = useMapWidth(mapRef);
  const sizes = useMemo(() => labelSizes(mapPx), [mapPx]);
  const shifts = useMemo(() => layoutLabels(LABEL_ANCHORS, sizes), [sizes]);
  const affected = new Set(affectedCharacterIds);
  const effectsByChar = new Map(mapEffects.map((e) => [e.characterId, e.effect]));
  const activeRooms = focusRoomIds(mapEffects);
  const focus = focusBox(activeRooms);
  const zoomed = focus !== FULL_MAP;
  const lit = activeRooms.flatMap((id) => (ROOM_BY_POSITION[id] ? [ROOM_BY_POSITION[id]] : []));
  // Rooms whose light stutters this beat (drawn under the figures).
  const flickers = mapEffects.flatMap((e) => {
    if (e.effect !== 'flicker') return [];
    const room = ROOM_BY_POSITION[getCharacter(e.characterId)?.mapPositionId ?? ''];
    const state = effectState('flicker', intensity);
    return room && state.visible ? [{ key: `${e.characterId}-flicker`, room, state }] : [];
  });

  // Effects: draw only what this beat names, each gated+scaled by the rules,
  // in ONE mapping; each is then layered under or over the figures.
  const drawn = mapEffects.flatMap((e) => {
    const character = getCharacter(e.characterId);
    if (!character) return [];
    const slot = SLOT_BY_POSITION[character.mapPositionId];
    if (!slot) return [];
    const state = effectState(e.effect, intensity);
    if (!state.visible) return [];
    const common = { x: slot.x, y: slot.y, strength: state.strength, label: state.label };
    const key = `${e.characterId}-${e.effect}`;
    let node: ReactNode = null;
    switch (e.effect) {
      case 'bloodstain':
        node = <Bloodstain key={key} {...common} />;
        break;
      case 'flicker':
        return []; // drawn under the figures, over the whole room (RoomFlicker)
      case 'kaputEyes':
        node = <KaputEyes key={key} {...common} />;
        break;
      case 'lockedDoorCracks':
        node = <LockedDoorCracks key={key} {...common} />;
        break;
      case 'storm':
        node = <Storm key={key} {...common} />;
        break;
      default:
        return [];
    }
    return [{ node, under: UNDER_FIGURES.has(e.effect) }];
  });
  const under = drawn.filter((d) => d.under).map((d) => d.node);
  const over = drawn.filter((d) => !d.under).map((d) => d.node);

  return (
    <div
      ref={mapRef}
      className="school-map"
      style={{ zIndex: 'var(--z-map)', ['--map-w' as string]: MAP_VIEWBOX.width, ['--map-h' as string]: MAP_VIEWBOX.height }}
    >
      <div
        className="school-map__camera"
        style={{ transform: cameraTransform(focus), aspectRatio: `${MAP_VIEWBOX.width} / ${MAP_VIEWBOX.height}` }}
      >
        {/* No room plates (brief 02f item 8): the map reads as the six
            characters. A zoomed room's name shows under its character's name. */}
        <MapVisual plates={{ scale: 1, rooms: [] }}>
          {/* Everything from here to the figures tints the PAINTING only: the
              figures and their names are drawn after it, never washed. */}

          {/* Spotlight (play mode): the painting goes dark except the active
              rooms. No active room (landing, write mode) -> no scrim. */}
          {lit.length > 0 && (
            <path className="map-spotlight" d={spotlightPath(lit)} fillRule="evenodd" fill="var(--map-scrim)" pointerEvents="none" />
          )}

          {/* The intensity's red edge, over the camera's frame so it reads unzoomed. */}
          <rect className="map-vignette" x={focus.x} y={focus.y} width={focus.w} height={focus.h} fill="url(#map-vignette)" pointerEvents="none" />

          {/* The active rooms: a thin pale outline (idle rooms show only their plate). */}
          {lit.map((r) => (
            <rect key={r.id} className="map-room--active" x={r.x} y={r.y} width={r.w} height={r.h} rx={ROOM_RX} fill="none" stroke="var(--map-room-active)" strokeWidth={3} />
          ))}

          {flickers.map(({ key, room, state }) => (
            <RoomFlicker key={key} room={room} strength={state.strength} label={state.label} />
          ))}

          {/* Effects on the room's floor: under the figures (blood, the cracked door). */}
          {under}

          {CAST.map((c) => {
            const slot = SLOT_BY_POSITION[c.mapPositionId];
            const framed = zoomed && activeRooms.includes(c.mapPositionId);
            if (!slot) return null;
            const effect = effectsByChar.get(c.id);
            const kaput = effect === 'kaputEyes' && effectState('kaputEyes', intensity).visible;
            const drained = kaput ? effectState('kaputEyes', intensity).strength : 0;
            return (
              <MapCharacter
                key={c.id}
                character={c}
                x={slot.x}
                y={slot.y}
                affected={affected.has(c.id)}
                kaput={kaput}
                drained={drained}
                labelScale={1 / cameraScale(focus)}
                room={framed ? ROOM_BY_POSITION[c.mapPositionId]?.name : undefined}
                sizes={sizes}
                shift={zoomed ? undefined : shifts.get(c.id)}
              />
            );
          })}

          {/* Effects that float above the figures (kaput eyes, storm). */}
          {over}
        </MapVisual>
      </div>
    </div>
  );
}

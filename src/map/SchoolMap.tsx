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

import { CAST, getCharacter } from '../shared/cast';
import type { Intensity, MapEffect } from '../shared/timeline';
import { effectState } from '../shared/effectRules';
import { getMapVisual } from '../assets/assetSource';
import { MAP_ROOMS, MAP_VIEWBOX, roomSlot } from '../assets/mapGeometry';
import { MapCharacter } from './MapCharacter';
import { cameraTransform, focusBox, focusRoomIds } from './mapFocus';
import { Bloodstain, KaputEyes, LockedDoorCracks, RoomFlicker, Storm } from './EffectPrimitives';

interface SchoolMapProps {
  intensity: Intensity;
  mapEffects: MapEffect[];
  affectedCharacterIds: string[];
}

const SLOT_BY_POSITION = Object.fromEntries(MAP_ROOMS.map((r) => [r.id, roomSlot(r)]));
const ROOM_BY_POSITION = Object.fromEntries(MAP_ROOMS.map((r) => [r.id, r]));

export function SchoolMap({ intensity, mapEffects, affectedCharacterIds }: SchoolMapProps) {
  const MapVisual = getMapVisual();
  const affected = new Set(affectedCharacterIds);
  const effectsByChar = new Map(mapEffects.map((e) => [e.characterId, e.effect]));
  const activeRooms = focusRoomIds(mapEffects);
  const focus = focusBox(activeRooms);
  // Rooms whose light stutters this beat (drawn under the figures).
  const flickers = mapEffects.flatMap((e) => {
    if (e.effect !== 'flicker') return [];
    const room = ROOM_BY_POSITION[getCharacter(e.characterId)?.mapPositionId ?? ''];
    const state = effectState('flicker', intensity);
    return room && state.visible ? [{ key: `${e.characterId}-flicker`, room, state }] : [];
  });

  return (
    <div
      className="school-map"
      style={{ zIndex: 'var(--z-map)', ['--map-w' as string]: MAP_VIEWBOX.width, ['--map-h' as string]: MAP_VIEWBOX.height }}
    >
      <div
        className="school-map__camera"
        style={{ transform: cameraTransform(focus), aspectRatio: `${MAP_VIEWBOX.width} / ${MAP_VIEWBOX.height}` }}
      >
        <MapVisual>
          {/* The active rooms: a thin pale outline (idle rooms show only their plate). */}
          {activeRooms.map((id) => {
            const r = ROOM_BY_POSITION[id];
            return r ? (
              <rect key={id} className="map-room--active" x={r.x} y={r.y} width={r.w} height={r.h} rx={8} fill="none" stroke="var(--map-room-active)" strokeWidth={3} />
            ) : null;
          })}

          {flickers.map(({ key, room, state }) => (
            <RoomFlicker key={key} room={room} strength={state.strength} label={state.label} />
          ))}

          {CAST.map((c) => {
            const slot = SLOT_BY_POSITION[c.mapPositionId];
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
              />
            );
          })}

          {/* Effects: draw only what this beat names, each gated+scaled by the rules. */}
          {mapEffects.map((e) => {
            const character = getCharacter(e.characterId);
            if (!character) return null;
            const slot = SLOT_BY_POSITION[character.mapPositionId];
            if (!slot) return null;
            const state = effectState(e.effect, intensity);
            if (!state.visible) return null;
            const common = { x: slot.x, y: slot.y, strength: state.strength, label: state.label };
            const key = `${e.characterId}-${e.effect}`;
            switch (e.effect) {
              case 'bloodstain':
                return <Bloodstain key={key} {...common} />;
              case 'flicker':
                return null; // drawn under the figures, over the whole room (above)
              case 'kaputEyes':
                return <KaputEyes key={key} {...common} />;
              case 'lockedDoorCracks':
                return <LockedDoorCracks key={key} {...common} />;
              case 'storm':
                return <Storm key={key} {...common} />;
              default:
                return null;
            }
          })}
        </MapVisual>
      </div>
    </div>
  );
}

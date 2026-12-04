import { describe, expect, it } from 'vitest';
import { CAST } from '../shared/cast';
import { MAP_ROOMS, MAP_VIEWBOX, roomSlot } from '../assets/mapGeometry';
import { DEFAULT_MAP_PX, labelBox, labelSizes, layoutLabels, NAME_PX, ROOM_PX } from './mapLabels';

const anchors = CAST.map((c) => {
  const slot = roomSlot(MAP_ROOMS.find((r) => r.id === c.mapPositionId)!);
  return { id: c.id, name: c.name, x: slot.x, y: slot.y };
});

/** Each label's final box in viewBox units. */
function boxes(mapPx: number) {
  const sizes = labelSizes(mapPx);
  const shifts = layoutLabels(anchors, sizes);
  return anchors.map((a) => {
    const b = labelBox(a.name, sizes);
    const s = shifts.get(a.id)!;
    return { id: a.id, x: a.x + b.x + s.dx, y: a.y + b.y + s.dy, w: b.w, h: b.h };
  });
}

describe('map labels (brief 02f item 8)', () => {
  it('the name is 13 px and the room line 12 px on screen whatever width the map is drawn at', () => {
    for (const px of [DEFAULT_MAP_PX, 242, 324]) {
      const s = labelSizes(px);
      expect((s.name * px) / MAP_VIEWBOX.width).toBeCloseTo(NAME_PX);
      expect((s.room * px) / MAP_VIEWBOX.width).toBeCloseTo(ROOM_PX);
    }
    expect(NAME_PX).toBeGreaterThanOrEqual(12);
    expect(ROOM_PX).toBeLessThan(NAME_PX);
  });

  // 311: write mode at 1440 x 810; 242: play mode (280 tall); 324: the portrait flow.
  it.each([DEFAULT_MAP_PX, 242, 324])('at %i px every label stays on the map and no two overlap', (px) => {
    const all = boxes(px);
    for (const b of all) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(MAP_VIEWBOX.width + 1e-9);
      expect(b.y + b.h).toBeLessThanOrEqual(MAP_VIEWBOX.height);
    }
    for (const a of all)
      for (const b of all)
        if (a !== b) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, `${a.id} / ${b.id}`).toBe(false);
  });

  it('two labels that would collide are nudged apart, never truncated', () => {
    const sizes = labelSizes();
    const shifts = layoutLabels(
      [
        { id: 'a', name: 'Nurse Halloway', x: 400, y: 300 },
        { id: 'b', name: 'Principal Oorde', x: 420, y: 310 },
      ],
      sizes,
    );
    const a = labelBox('Nurse Halloway', sizes);
    expect(shifts.get('a')).toEqual({ dx: 0, dy: 0 });
    expect(300 + a.y + a.h).toBeLessThanOrEqual(310 + a.y + shifts.get('b')!.dy);
  });

  it('a label near the edge moves inward to stay whole', () => {
    const sizes = labelSizes();
    const shift = layoutLabels([{ id: 'edge', name: 'Nurse Halloway', x: 10, y: 300 }], sizes).get('edge')!;
    expect(10 + labelBox('Nurse Halloway', sizes).x + shift.dx).toBe(0);
  });
});

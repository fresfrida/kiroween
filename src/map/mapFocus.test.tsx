import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { MAP_ROOMS, MAP_VIEWBOX, roomSlot } from '../assets/mapGeometry';
import { CAST } from '../shared/cast';
import type { MapEffect } from '../shared/timeline';
import { MapCharacter } from './MapCharacter';
import { Bloodstain, KaputEyes, LockedDoorCracks, RoomFlicker, Storm } from './EffectPrimitives';
import { labelBox, labelSizes } from './mapLabels';
import { FOCUS_PAD, FULL_MAP, MIN_ZOOM, SLOT_REACH, cameraScale, cameraTransform, focusBox, focusRoomIds, type MapBox } from './mapFocus';

const ASPECT = MAP_VIEWBOX.width / MAP_VIEWBOX.height;
const room = (id: string) => MAP_ROOMS.find((r) => r.id === id)!;

/** The frame holds the room rect and the slot's reach (as far as the map goes). */
function expectFrames(box: MapBox, id: string) {
  const r = room(id);
  const s = roomSlot(r);
  expect(box.x).toBeLessThanOrEqual(Math.max(0, Math.min(r.x, s.x + SLOT_REACH.left)));
  expect(box.y).toBeLessThanOrEqual(Math.max(0, Math.min(r.y, s.y + SLOT_REACH.top)));
  expect(box.x + box.w).toBeGreaterThanOrEqual(Math.min(MAP_VIEWBOX.width, Math.max(r.x + r.w, s.x + SLOT_REACH.right)));
  expect(box.y + box.h).toBeGreaterThanOrEqual(Math.min(MAP_VIEWBOX.height, Math.max(r.y + r.h, s.y + SLOT_REACH.bottom)));
}
function expectInsideMap(box: MapBox) {
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.w).toBeLessThanOrEqual(MAP_VIEWBOX.width + 0.01);
  expect(box.y + box.h).toBeLessThanOrEqual(MAP_VIEWBOX.height + 0.01);
}

describe('focusRoomIds', () => {
  it("takes each effect's character room once, in order, and skips unknown characters", () => {
    expect(
      focusRoomIds([
        { characterId: 'nurse', effect: 'bloodstain' },
        // An id outside the cast (e.g. from a malformed story) is ignored.
        { characterId: 'ghost' as MapEffect['characterId'], effect: 'flicker' },
        { characterId: 'nurse', effect: 'flicker' },
        { characterId: 'classmate', effect: 'kaputEyes' },
      ]),
    ).toEqual(['map.sickbay', 'map.backRow']);
  });
  it('is empty with no effects', () => {
    expect(focusRoomIds([])).toEqual([]);
  });
});

describe('focusBox', () => {
  it('shows the whole map with no rooms (or only unknown ones)', () => {
    expect(focusBox([])).toEqual(FULL_MAP);
    expect(focusBox(['map.nowhere'])).toEqual(FULL_MAP);
  });

  it.each(MAP_ROOMS.map((r) => r.id))('frames %s alone, zoomed in, at the map shape, inside the map', (id) => {
    const box = focusBox([id]);
    expect(MAP_VIEWBOX.width / box.w).toBeGreaterThanOrEqual(MIN_ZOOM);
    expect(box.w / box.h).toBeCloseTo(ASPECT, 1);
    expectFrames(box, id);
    expectInsideMap(box);
  });

  it('frames two rooms together', () => {
    const box = focusBox(['map.classroom', 'map.sickbay']);
    expect(box.w / box.h).toBeCloseTo(ASPECT, 1);
    expectFrames(box, 'map.classroom');
    expectFrames(box, 'map.sickbay');
    expectInsideMap(box);
  });

  it('falls back to the whole map when the rooms span it', () => {
    // The tower and the basement span the picture top to bottom: a zoom under
    // MIN_ZOOM would be a barely-there nudge, so the whole map instead.
    expect(focusBox(['map.office', 'map.boilerRoom'])).toEqual(FULL_MAP);
  });

  it('pads the rooms', () => {
    const box = focusBox(['map.office']);
    const r = room('map.office');
    expect(box.x).toBeLessThanOrEqual(r.x - FOCUS_PAD);
  });
});

describe('cameraTransform', () => {
  it('is the identity for the whole map', () => {
    expect(cameraTransform(FULL_MAP)).toBe('scale(1) translate(0%, 0%)');
  });
  it('scales up and moves the frame corner to the origin', () => {
    const { width: W, height: H } = MAP_VIEWBOX;
    expect(cameraTransform({ x: W / 4, y: H / 4, w: W / 2, h: H / 2 })).toBe('scale(2) translate(-25%, -25%)');
  });
});

/* ---- SLOT_REACH must cover everything drawn around a slot ---------------- */

/** The bounding box of every shape SVG draws, relative to (0, 0), stroke included. */
function drawnExtent(node: ReactElement) {
  const { container, unmount } = render(<svg>{node}</svg>);
  const e = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  const add = (x: number, y: number, pad = 0) => {
    e.left = Math.min(e.left, x - pad);
    e.right = Math.max(e.right, x + pad);
    e.top = Math.min(e.top, y - pad);
    e.bottom = Math.max(e.bottom, y + pad);
  };
  const num = (el: Element, a: string) => Number(el.getAttribute(a) ?? 0);
  const stroke = (el: Element) => {
    // stroke-width may sit on the shape or on a parent group.
    for (let n: Element | null = el; n; n = n.parentElement) {
      const w = n.getAttribute('stroke-width');
      if (w) return Number(w) / 2;
    }
    return 0;
  };
  for (const el of Array.from(container.querySelectorAll('svg *'))) {
    // Inside the character's foreignObject is its own picture in its own units;
    // the foreignObject box itself is what lands on the map.
    if (el.parentElement?.closest('foreignObject')) continue;
    const p = stroke(el);
    switch (el.tagName.toLowerCase()) {
      case 'ellipse':
        add(num(el, 'cx') - num(el, 'rx'), num(el, 'cy') - num(el, 'ry'), p);
        add(num(el, 'cx') + num(el, 'rx'), num(el, 'cy') + num(el, 'ry'), p);
        break;
      case 'circle':
        add(num(el, 'cx') - num(el, 'r'), num(el, 'cy') - num(el, 'r'), p);
        add(num(el, 'cx') + num(el, 'r'), num(el, 'cy') + num(el, 'r'), p);
        break;
      case 'rect':
      case 'foreignobject':
        add(num(el, 'x'), num(el, 'y'), p);
        add(num(el, 'x') + num(el, 'width'), num(el, 'y') + num(el, 'height'), p);
        break;
      case 'line':
        add(num(el, 'x1'), num(el, 'y1'), p);
        add(num(el, 'x2'), num(el, 'y2'), p);
        break;
      case 'polyline':
      case 'path': {
        // Absolute M/L commands and point lists: every number pair is a vertex.
        const src = el.getAttribute('points') ?? el.getAttribute('d') ?? '';
        const n = (src.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
        for (let i = 0; i + 1 < n.length; i += 2) add(n[i], n[i + 1], p);
        break;
      }
      case 'text': {
        // Name label: centred, ~0.6em per character wide, baseline at y.
        const size = num(el, 'font-size');
        const half = ((el.textContent ?? '').length * size * 0.6) / 2;
        add(num(el, 'x') - half, num(el, 'y') - size);
        add(num(el, 'x') + half, num(el, 'y') + size * 0.3);
        break;
      }
    }
  }
  unmount();
  return e;
}

function expectWithinReach(e: ReturnType<typeof drawnExtent>) {
  expect(e.left).toBeGreaterThanOrEqual(SLOT_REACH.left);
  expect(e.right).toBeLessThanOrEqual(SLOT_REACH.right);
  expect(e.top).toBeGreaterThanOrEqual(SLOT_REACH.top);
  expect(e.bottom).toBeLessThanOrEqual(SLOT_REACH.bottom);
}

describe('SLOT_REACH covers every drawing around a slot', () => {
  const primitives = { Bloodstain, KaputEyes, LockedDoorCracks, Storm };
  it.each(Object.entries(primitives))('%s at every strength', (_name, Primitive) => {
    for (const strength of [0, 0.3, 0.6, 0.7, 1]) {
      expectWithinReach(drawnExtent(<Primitive x={0} y={0} strength={strength} label="x" />));
    }
  });

  it.each(MAP_ROOMS.map((r) => [r.name, r] as const))('RoomFlicker covers exactly its room (%s)', (_name, r) => {
    const { container } = render(
      <svg>
        <RoomFlicker room={r} strength={1} label="x" />
      </svg>,
    );
    const rects = container.querySelectorAll('rect');
    expect(rects).toHaveLength(1);
    const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(rects[0].getAttribute(k)));
    expect({ x, y, w, h }).toEqual({ x: r.x, y: r.y, w: r.w, h: r.h });
  });

  it.each(CAST.map((c) => [c.name, c] as const))('%s: the character (its label is checked against the frame below)', (_name, c) => {
    const { container, unmount } = render(
      <svg>
        <MapCharacter character={c} x={0} y={0} affected kaput drained={1} />
      </svg>,
    );
    const fo = container.querySelector('foreignObject')!;
    const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(fo.getAttribute(k)));
    unmount();
    expectWithinReach({ left: x, right: x + w, top: y, bottom: y + h });
  });
});

describe('zoomed, each framed label (name + room line, scaled by 1 / the camera) stays inside the frame (02f item 8)', () => {
  // 311: write mode; 242: play mode (the School panel's map is 280 tall).
  it.each(CAST.flatMap((c) => [311, 242].map((px) => [c.name, px, c] as const)))('%s at %i px', (_n, px, c) => {
    const room = MAP_ROOMS.find((r) => r.id === c.mapPositionId)!;
    const slot = roomSlot(room);
    const frame = focusBox([room.id]);
    const k = cameraScale(frame);
    const b = labelBox(c.name, labelSizes(px), room.name);
    const top = slot.y + b.y;
    expect(slot.x + b.x / k).toBeGreaterThanOrEqual(frame.x);
    expect(slot.x - b.x / k).toBeLessThanOrEqual(frame.x + frame.w);
    expect(top + b.h / k).toBeLessThanOrEqual(frame.y + frame.h);
  });
});

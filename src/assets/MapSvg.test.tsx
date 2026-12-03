import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MapSvg } from './MapSvg';
import { MAP_PICTURE_SRC, MAP_ROOMS, MAP_VIEWBOX, roomPlate, roomSlot } from './mapGeometry';
import { SLOT_REACH } from '../map/mapFocus';
import { CAST } from '../shared/cast';

type Box = { x: number; y: number; w: number; h: number };
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (a: Box) => a.x >= 0 && a.y >= 0 && a.x + a.w <= MAP_VIEWBOX.width && a.y + a.h <= MAP_VIEWBOX.height;

describe('the school map geometry (one geometry on the painting)', () => {
  it('has one room per cast mapPositionId, ids unchanged', () => {
    expect(MAP_ROOMS.map((r) => r.id).sort()).toEqual(CAST.map((c) => c.mapPositionId).sort());
  });

  it.each(MAP_ROOMS.map((r) => [r.name, r] as const))('%s holds its slot plus SLOT_REACH, inside the picture', (_n, r) => {
    const s = roomSlot(r);
    expect(s.x + SLOT_REACH.left).toBeGreaterThanOrEqual(r.x);
    expect(s.x + SLOT_REACH.right).toBeLessThanOrEqual(r.x + r.w);
    expect(s.y + SLOT_REACH.top).toBeGreaterThanOrEqual(r.y);
    expect(s.y + SLOT_REACH.bottom).toBeLessThanOrEqual(r.y + r.h);
    expect(inside(r)).toBe(true);
  });

  it('rooms never overlap each other', () => {
    for (const a of MAP_ROOMS) for (const b of MAP_ROOMS) if (a !== b) expect(overlaps(a, b)).toBe(false);
  });

  it("each plate sits inside the picture and clear of every room and every other plate", () => {
    for (const r of MAP_ROOMS) {
      const p = roomPlate(r);
      expect(inside(p)).toBe(true);
      for (const o of MAP_ROOMS) expect(overlaps(p, o)).toBe(false);
      for (const o of MAP_ROOMS) if (o !== r) expect(overlaps(p, roomPlate(o))).toBe(false);
    }
  });
});

describe('MapSvg', () => {
  it('draws the painting as a decorative image filling the viewBox, and a plate per room', () => {
    const { container, getByRole } = render(<MapSvg />);
    const svg = getByRole('img', { name: /school map/i });
    expect(svg.getAttribute('viewBox')).toBe(`0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`);
    const image = container.querySelector('image') as SVGImageElement;
    expect(image.getAttribute('href')).toBe(MAP_PICTURE_SRC);
    expect(image).toHaveAttribute('aria-hidden', 'true');
    expect(image.getAttribute('width')).toBe(String(MAP_VIEWBOX.width));
    expect(image.getAttribute('height')).toBe(String(MAP_VIEWBOX.height));
    const plates = Array.from(container.querySelectorAll('.map-plate text')).map((t) => t.textContent);
    expect(plates.sort()).toEqual(MAP_ROOMS.map((r) => r.name).sort());
  });
});

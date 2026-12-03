/**
 * Brief 01h item 14, "a school you can see": the spotlight, the red edge under
 * the figures, the plates under the camera, the figures' outline and names.
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SchoolMap } from './SchoolMap';
import { MapCharacter } from './MapCharacter';
import { cameraScale, focusBox } from './mapFocus';
import { MAP_ROOMS, MAP_VIEWBOX, roomPlate } from '../assets/mapGeometry';
import { CAST } from '../shared/cast';
import type { MapEffect } from '../shared/timeline';

const draw = (mapEffects: MapEffect[]) =>
  render(<SchoolMap intensity={5} mapEffects={mapEffects} affectedCharacterIds={mapEffects.map((e) => e.characterId)} />).container;

/** Document order inside the map picture: earlier = painted under. */
const order = (c: HTMLElement) => {
  const all = Array.from(c.querySelectorAll('svg.map-svg *'));
  return (el: Element | null) => all.indexOf(el!);
};

describe('the spotlight (play mode)', () => {
  it('darkens the painting with a hole for each active room, under every figure', () => {
    const c = draw([
      { characterId: 'classmate', effect: 'kaputEyes' },
      { characterId: 'janitor', effect: 'flicker' },
    ]);
    const scrim = c.querySelector('.map-spotlight')!;
    expect(scrim).toBeTruthy();
    expect(scrim.getAttribute('fill')).toBe('var(--map-scrim)');
    expect(scrim.getAttribute('fill-rule')).toBe('evenodd');
    // the whole picture, then one rounded hole per active room
    expect((scrim.getAttribute('d') ?? '').match(/M/g)).toHaveLength(3);
    const at = order(c);
    for (const fo of Array.from(c.querySelectorAll('foreignObject'))) expect(at(scrim)).toBeLessThan(at(fo));
  });

  it('is not drawn when no room is active (landing, write mode)', () => {
    expect(draw([]).querySelector('.map-spotlight')).toBeNull();
  });
});

describe('the red edge', () => {
  it("covers the camera's frame and is drawn under every figure and name", () => {
    const effects: MapEffect[] = [{ characterId: 'nurse', effect: 'bloodstain' }];
    const c = draw(effects);
    const edge = c.querySelector('.map-vignette')!;
    const box = focusBox(['map.sickbay']);
    expect(['x', 'y', 'width', 'height'].map((k) => Number(edge.getAttribute(k)))).toEqual([box.x, box.y, box.w, box.h]);
    expect(edge.getAttribute('fill')).toBe('url(#map-vignette)');
    const at = order(c);
    for (const t of Array.from(c.querySelectorAll('.map-character text'))) expect(at(edge)).toBeLessThan(at(t));
    for (const fo of Array.from(c.querySelectorAll('foreignObject'))) expect(at(edge)).toBeLessThan(at(fo));
  });
});

describe('the plates under the camera', () => {
  it('show every room at 1:1 on the whole map', () => {
    const plates = draw([]).querySelectorAll('.map-plate');
    expect(plates).toHaveLength(MAP_ROOMS.length);
    for (const p of Array.from(plates)) expect((p as SVGElement).style.transform).toBe('');
  });

  it("zoomed, show only the framed rooms, scaled by 1 / the camera's scale", () => {
    const c = draw([{ characterId: 'classmate', effect: 'bloodstain' }]);
    const plates = Array.from(c.querySelectorAll('.map-plate'));
    expect(plates.map((p) => p.textContent)).toEqual(['Back Row']);
    const k = 1 / cameraScale(focusBox(['map.backRow']));
    expect((plates[0] as SVGElement).style.transform).toContain(`scale(${k})`);
  });
});

describe('a figure on the map', () => {
  it.each(CAST.map((c) => [c.name, c] as const))('%s: outlined, and its name sits on an opaque backing wider than the text', (_n, ch) => {
    const { container } = render(
      <svg>
        <MapCharacter character={ch} x={0} y={0} affected={false} kaput={false} drained={0} />
      </svg>,
    );
    const fo = container.querySelector('foreignObject')!;
    expect(Number(fo.getAttribute('width'))).toBeGreaterThan(44);
    expect((fo.firstElementChild as HTMLElement).style.filter).toBe('url(#map-figure-outline)');
    const bg = container.querySelector('.map-character__name-bg')!;
    const text = container.querySelector('text')!;
    expect(bg.getAttribute('fill')).toBe('var(--map-name-bg)');
    expect(text.getAttribute('fill')).toBe('var(--map-name-ink)');
    // the backing is painted first and spans the text (the ~0.6em estimate)
    const all = Array.from(container.querySelectorAll('svg *'));
    expect(all.indexOf(bg)).toBeLessThan(all.indexOf(text));
    const size = Number(text.getAttribute('font-size'));
    const half = (ch.name.length * size * 0.6) / 2;
    expect(Number(bg.getAttribute('x'))).toBeLessThanOrEqual(-half);
    expect(Number(bg.getAttribute('x')) + Number(bg.getAttribute('width'))).toBeGreaterThanOrEqual(half);
    const baseline = Number(text.getAttribute('y'));
    expect(Number(bg.getAttribute('y'))).toBeLessThanOrEqual(baseline - size);
    expect(Number(bg.getAttribute('y')) + Number(bg.getAttribute('height'))).toBeGreaterThanOrEqual(baseline + size * 0.3);
  });
});

describe('the camera frame holds each active room plate', () => {
  const plateInside = (ids: readonly string[]) => {
    const box = focusBox(ids);
    for (const id of ids) {
      const p = roomPlate(MAP_ROOMS.find((r) => r.id === id)!);
      expect(box.y + box.h).toBeGreaterThanOrEqual(Math.min(MAP_VIEWBOX.height, p.y + p.h));
    }
  };
  it.each(MAP_ROOMS.map((r) => r.id))('%s alone', (id) => plateInside([id]));
  const pairs = MAP_ROOMS.flatMap((a, i) => MAP_ROOMS.slice(i + 1).map((b) => [a.id, b.id] as const));
  it.each(pairs)('%s + %s', (a, b) => plateInside([a, b]));
});

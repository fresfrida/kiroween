/**
 * Brief 01h item 14, "a school you can see": the spotlight, the red edge under
 * the figures, the figures' outline and names (02f item 8: no room plates).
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

describe('one label per character (brief 02f item 8)', () => {
  it('the overview shows the six names from CAST, no room plates', () => {
    const c = draw([]);
    expect(c.querySelectorAll('.map-plate')).toHaveLength(0);
    expect(Array.from(c.querySelectorAll('.map-character__name')).map((t) => t.textContent)).toEqual(CAST.map((ch) => ch.name));
    expect(c.querySelectorAll('.map-character__room')).toHaveLength(0);
    for (const t of Array.from(c.querySelectorAll('.map-character__name'))) expect(t.getAttribute('font-family')).toBe('var(--font-title)');
  });

  it("zoomed, the framed room's name shows under its character's name, the label scaled by 1 / the camera's scale", () => {
    const c = draw([{ characterId: 'classmate', effect: 'bloodstain' }]);
    expect(c.querySelectorAll('.map-plate')).toHaveLength(0);
    const rooms = Array.from(c.querySelectorAll('.map-character__room'));
    expect(rooms.map((r) => r.textContent)).toEqual(['Back Row']);
    const label = rooms[0].parentElement as unknown as SVGElement;
    expect(label.querySelector('.map-character__name')?.textContent).toBe('Pim');
    const k = 1 / cameraScale(focusBox(['map.backRow']));
    expect(label.style.transform).toContain(`scale(${k})`);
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
    const text = container.querySelector('.map-character__name')!;
    expect(bg.getAttribute('fill')).toBe('var(--map-name-bg)');
    expect(text.getAttribute('fill')).toBe('var(--map-name-ink)');
    expect(text.textContent).toBe(ch.name);
    // the backing is painted first and spans the text (Cinzel caps, <= 0.753em a letter measured)
    const all = Array.from(container.querySelectorAll('svg *'));
    expect(all.indexOf(bg)).toBeLessThan(all.indexOf(text));
    const size = Number(text.getAttribute('font-size'));
    const half = (ch.name.length * size * 0.753) / 2;
    expect(Number(bg.getAttribute('x'))).toBeLessThanOrEqual(-half);
    expect(Number(bg.getAttribute('x')) + Number(bg.getAttribute('width'))).toBeGreaterThanOrEqual(half);
    const baseline = Number(text.getAttribute('y'));
    expect(Number(bg.getAttribute('y'))).toBeLessThanOrEqual(baseline - size * 0.75);
    expect(Number(bg.getAttribute('y')) + Number(bg.getAttribute('height'))).toBeGreaterThanOrEqual(baseline + size * 0.2);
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

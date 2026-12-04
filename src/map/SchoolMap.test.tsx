import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SchoolMap } from './SchoolMap';
import { cameraTransform, focusBox } from './mapFocus';
import { MAP_VIEWBOX } from '../assets/mapGeometry';

describe('SchoolMap', () => {
  it('renders only the effects a beat names, and gated by intensity', () => {
    // nurse -> bloodstain (floor 2). At intensity 5 it is visible with its label.
    render(
      <SchoolMap
        intensity={5}
        mapEffects={[{ characterId: 'nurse', effect: 'bloodstain' }]}
        affectedCharacterIds={['nurse']}
      />,
    );
    expect(screen.getByText(/blood pooling/i)).toBeInTheDocument();
  });

  it('does not render an effect below its intensity floor', () => {
    // kaputEyes floor is 4; at intensity 2 it must not render.
    render(
      <SchoolMap
        intensity={2}
        mapEffects={[{ characterId: 'auntie', effect: 'kaputEyes' }]}
        affectedCharacterIds={['auntie']}
      />,
    );
    expect(screen.queryByText(/eyes/i)).not.toBeInTheDocument();
  });

  it('draws blood and the cracked door UNDER the figures, kaput eyes and the storm OVER them', () => {
    // At intensity 5 every effect is visible. One of each, on four characters.
    const { container } = render(
      <SchoolMap
        intensity={5}
        mapEffects={[
          { characterId: 'principal', effect: 'bloodstain' },
          { characterId: 'janitor', effect: 'lockedDoorCracks' },
          { characterId: 'auntie', effect: 'kaputEyes' },
          { characterId: 'classmate', effect: 'storm' },
        ]}
        affectedCharacterIds={[]}
      />,
    );
    // Document order: every drawn thing, flattened, so "before" means "painted under".
    const all = Array.from(container.querySelectorAll('svg.map-svg *'));
    const at = (el: Element) => all.indexOf(el);
    const figures = Array.from(container.querySelectorAll('foreignObject')).map(at);
    // Each figure's name is the <text> in the figure's own group (hidden when the map is at rest).
    const names = Array.from(container.querySelectorAll('foreignObject')).flatMap((fo) => {
      const t = fo.parentElement!.querySelector('text');
      return t ? [at(t)] : [];
    });
    const effect = (label: RegExp) => {
      const title = Array.from(container.querySelectorAll('.fx > title')).find((t) => label.test(t.textContent ?? ''));
      expect(title, String(label)).toBeTruthy();
      return at(title!.parentElement!);
    };
    const firstFigure = Math.min(...figures, ...names);
    const lastFigure = Math.max(...figures, ...names);
    expect(effect(/blood pooling/)).toBeLessThan(firstFigure);
    expect(effect(/locked door cracked/)).toBeLessThan(firstFigure);
    expect(effect(/eyes X-ed out/)).toBeGreaterThan(lastFigure);
    expect(effect(/storm breaking/)).toBeGreaterThan(lastFigure);
  });

  it('renders the school map picture with its label', () => {
    render(<SchoolMap intensity={1} mapEffects={[]} affectedCharacterIds={[]} />);
    expect(screen.getByRole('img', { name: /school map/i })).toBeInTheDocument();
  });

  it('frames the rooms the beat names with a CSS camera, and the whole map with none', () => {
    const calm = render(<SchoolMap intensity={3} mapEffects={[]} affectedCharacterIds={[]} />);
    const cam = calm.container.querySelector('.school-map__camera') as HTMLElement;
    expect(cam.style.transform).toBe('scale(1) translate(0%, 0%)');
    // The map SVG itself is untouched: same viewBox, inside the camera.
    expect(cam.querySelector('svg')?.getAttribute('viewBox')).toBe(`0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`);
    // The camera keeps the picture's own shape.
    expect(cam.style.aspectRatio).toBe(`${MAP_VIEWBOX.width} / ${MAP_VIEWBOX.height}`);
    calm.unmount();

    const { container } = render(
      <SchoolMap intensity={3} mapEffects={[{ characterId: 'nurse', effect: 'bloodstain' }]} affectedCharacterIds={['nurse']} />,
    );
    const zoomed = container.querySelector('.school-map__camera') as HTMLElement;
    expect(zoomed.style.transform).toBe(cameraTransform(focusBox(['map.sickbay'])));
    expect(zoomed.style.transform).not.toBe('scale(1) translate(0%, 0%)');
  });
});

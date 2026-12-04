import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { activeAssetSource, getCharacterVisual, imageAssetSource } from './assetSource';
import { CHARACTER_IDS } from '../shared/cast';
import { KAPUT_GRAYSCALE, portraitUrl } from './characterImages';

const faceOf = (c: HTMLElement) => c.querySelector('.portrait')?.getAttribute('data-face');

describe('image asset source (brief 07)', () => {
  it('is the active source, for every cast member', () => {
    expect(activeAssetSource).toBe(imageAssetSource);
    for (const id of CHARACTER_IDS) {
      const Visual = getCharacterVisual(id);
      const { container, unmount } = render(<Visual />);
      const imgs = [...container.querySelectorAll('img')].map((i) => i.getAttribute('src'));
      expect(imgs).toEqual([portraitUrl(id, 'normal'), portraitUrl(id, 'sinister')]);
      unmount();
    }
  });

  it('shows the normal face by default, with decorative images', () => {
    const Visual = getCharacterVisual('teacher');
    const { container } = render(<Visual />);
    expect(faceOf(container)).toBe('normal');
    expect(portraitUrl('teacher', 'normal')).toMatch(/portraits\/teacher-normal\.webp$/);
    for (const img of container.querySelectorAll('img')) expect(img.getAttribute('alt')).toBe('');
    expect((container.querySelector('.portrait') as HTMLElement).style.filter).toBe('');
  });

  it('turns sinister when affected, when told sinister, and when kaput (plus a strong desaturate)', () => {
    const Visual = getCharacterVisual('nurse');
    expect(faceOf(render(<Visual affected />).container)).toBe('sinister');
    expect(faceOf(render(<Visual sinister />).container)).toBe('sinister');
    const kaput = render(<Visual kaput />).container;
    expect(faceOf(kaput)).toBe('sinister');
    expect((kaput.querySelector('.portrait') as HTMLElement).style.filter).toBe(`grayscale(${KAPUT_GRAYSCALE})`);
  });

  it('greys a drained character by the same amount, without turning it', () => {
    const Visual = getCharacterVisual('janitor');
    const { container } = render(<Visual drained={0.4} />);
    expect(faceOf(container)).toBe('normal');
    expect((container.querySelector('.portrait') as HTMLElement).style.filter).toBe('grayscale(0.4)');
  });

  it('falls back to the code-drawn SVG figure when an image fails to load', () => {
    const Visual = getCharacterVisual('auntie');
    const { container } = render(<Visual affected />);
    fireEvent.error(container.querySelector('.portrait__img--sinister')!);
    expect(container.querySelector('.portrait')).toBeNull();
    expect(container.querySelector('svg')).not.toBeNull();
  });
});

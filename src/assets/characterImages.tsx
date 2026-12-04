/**
 * Image-file portraits for each cast member (brief 07): the Owner's drawn faces,
 * cropped by scripts/crop-portraits.py into public/portraits/<id>-normal.webp
 * and <id>-sinister.webp.
 *
 * The portrait shows the normal face by default and the sinister face when the
 * character has turned. It maps the existing figure props:
 *   - affected  -> sinister
 *   - drained   -> CSS grayscale by the same amount (0..1)
 *   - kaput     -> sinister plus a strong desaturate
 *   - sinister  -> sinister (the thoughts panel's newest card, brief 07 item 3)
 *
 * Both faces are stacked and cross-faded (400 ms; at once under
 * prefers-reduced-motion, see .portrait in app.css), so the swap never waits on
 * a download. Each image is decorative (alt=""): the name is already on screen
 * next to it. If either image fails to load, the code-drawn SVG figure shows.
 */

import { useState } from 'react';
import type { ComponentType } from 'react';
import type { CharacterId } from '../shared/cast';
import type { CharacterVisualProps } from './characterSvgs';

export interface PortraitVisualProps extends CharacterVisualProps {
  /** Show the sinister face (the thoughts panel's newest card). */
  sinister?: boolean;
}

/** How grey a kaput character turns (strong desaturate). */
export const KAPUT_GRAYSCALE = 0.85;

/** Public URL of one portrait file. */
export function portraitUrl(id: CharacterId, face: 'normal' | 'sinister'): string {
  return `${import.meta.env.BASE_URL}portraits/${id}-${face}.webp`;
}

/** Build the portrait component for one cast id, with the SVG figure as its fallback. */
export function makeCharacterImage(id: CharacterId, Fallback: ComponentType<CharacterVisualProps>) {
  function CharacterImage({ kaput, drained = 0, affected, sinister }: PortraitVisualProps) {
    const [failed, setFailed] = useState(false);
    if (failed) return <Fallback kaput={kaput} drained={drained} affected={affected} />;

    const turned = Boolean(sinister || affected || kaput);
    const grey = kaput ? Math.max(KAPUT_GRAYSCALE, drained) : Math.min(1, Math.max(0, drained));
    const onError = () => setFailed(true);
    return (
      <span
        className="portrait"
        data-face={turned ? 'sinister' : 'normal'}
        style={grey > 0 ? { filter: `grayscale(${grey})` } : undefined}
      >
        <img className="portrait__img portrait__img--normal" src={portraitUrl(id, 'normal')} alt="" draggable={false} onError={onError} />
        <img className="portrait__img portrait__img--sinister" src={portraitUrl(id, 'sinister')} alt="" draggable={false} onError={onError} />
      </span>
    );
  }
  CharacterImage.displayName = `CharacterImage(${id})`;
  return CharacterImage;
}

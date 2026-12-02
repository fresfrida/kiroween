/**
 * ASSET SEAM — the ONE indirection every visual resolves through.
 *
 * Call sites never import a specific SVG. They ask this module for a character
 * or map visual and get back a React component. Today the only source is the
 * code-drawn SVG; to ship an image-file variant LATER, add an `imageAssetSource`
 * implementing `AssetSource` and swap `activeAssetSource` here — zero changes at
 * any call site (the SchoolMap, MapCharacter, etc. keep calling
 * `getCharacterVisual` / `getMapVisual`).
 *
 * Swap points (the whole seam):
 *   - getCharacterVisual(id) -> component for one cast member
 *   - getMapVisual()         -> component for the base school map
 *   - activeAssetSource      -> the implementation selected at build time
 */

import type { ComponentType } from 'react';
import type { CharacterId } from '../shared/cast';
import { CHARACTER_IDS } from '../shared/cast';
import { makeCharacterSvg, type CharacterVisualProps } from './characterSvgs';
import { MapSvg } from './MapSvg';

export type CharacterVisual = ComponentType<CharacterVisualProps>;
export type MapVisual = ComponentType<{ children?: React.ReactNode }>;

/** The contract an asset source fulfils. An image-file variant implements this. */
export interface AssetSource {
  getCharacterVisual(id: CharacterId): CharacterVisual;
  getMapVisual(): MapVisual;
}

/** Default source: code-drawn SVG. Built once per id so the map renders fast. */
const svgCharacters: Record<CharacterId, CharacterVisual> = Object.fromEntries(
  CHARACTER_IDS.map((id) => [id, makeCharacterSvg(id)]),
) as Record<CharacterId, CharacterVisual>;

export const svgAssetSource: AssetSource = {
  getCharacterVisual: (id) => svgCharacters[id],
  getMapVisual: () => MapSvg,
};

/**
 * The active source. Swap this line (or make it build-env driven) to replace
 * every visual with an image-file variant — no call site changes.
 */
export const activeAssetSource: AssetSource = svgAssetSource;

/** Resolve one character's visual component. */
export function getCharacterVisual(id: CharacterId): CharacterVisual {
  return activeAssetSource.getCharacterVisual(id);
}

/** Resolve the base map visual component. */
export function getMapVisual(): MapVisual {
  return activeAssetSource.getMapVisual();
}

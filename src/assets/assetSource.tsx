/**
 * ASSET SEAM — the ONE indirection every visual resolves through.
 *
 * Call sites never import a specific SVG. They ask this module for a character
 * or map visual and get back a React component. Two sources: the code-drawn SVG
 * (`svgAssetSource`) and the Owner's portraits (`imageAssetSource`, brief 07),
 * which is active. The portraits fall back to the SVG figure if an image fails
 * to load, and the map and weather stay code-drawn. Call sites (the SchoolMap,
 * MapCharacter, CharacterChip) keep calling `getCharacterVisual` / `getMapVisual`.
 *
 * Swap points (the whole seam):
 *   - getCharacterVisual(id) -> component for one cast member
 *   - getMapVisual()         -> component for the base school map
 *   - getWeatherVisual()     -> component for the intensity-driven weather layer
 *   - activeAssetSource      -> the implementation selected at build time
 */

import type { ComponentType } from 'react';
import type { CharacterId } from '../shared/cast';
import { CHARACTER_IDS } from '../shared/cast';
import { makeCharacterSvg } from './characterSvgs';
import { makeCharacterImage, type PortraitVisualProps } from './characterImages';
import { MapSvg, type MapVisualProps } from './MapSvg';
import { WeatherSvg, type WeatherVisualProps } from './weatherSvgs';

export type CharacterVisual = ComponentType<PortraitVisualProps>;
export type MapVisual = ComponentType<MapVisualProps>;
export type WeatherVisual = ComponentType<WeatherVisualProps>;

/** The contract an asset source fulfils. An image-file variant implements this. */
export interface AssetSource {
  getCharacterVisual(id: CharacterId): CharacterVisual;
  getMapVisual(): MapVisual;
  getWeatherVisual(): WeatherVisual;
}

/** Default source: code-drawn SVG. Built once per id so the map renders fast. */
const svgCharacters: Record<CharacterId, CharacterVisual> = Object.fromEntries(
  CHARACTER_IDS.map((id) => [id, makeCharacterSvg(id)]),
) as Record<CharacterId, CharacterVisual>;

export const svgAssetSource: AssetSource = {
  getCharacterVisual: (id) => svgCharacters[id],
  getMapVisual: () => MapSvg,
  getWeatherVisual: () => WeatherSvg,
};

/** Image source (brief 07): the Owner's portraits, with the SVG figure as fallback. */
const imageCharacters: Record<CharacterId, CharacterVisual> = Object.fromEntries(
  CHARACTER_IDS.map((id) => [id, makeCharacterImage(id, svgCharacters[id])]),
) as Record<CharacterId, CharacterVisual>;

export const imageAssetSource: AssetSource = {
  getCharacterVisual: (id) => imageCharacters[id],
  getMapVisual: () => MapSvg,
  getWeatherVisual: () => WeatherSvg,
};

/**
 * The active source. Swap this line (or make it build-env driven) to replace
 * every visual with an image-file variant — no call site changes.
 */
export const activeAssetSource: AssetSource = imageAssetSource;

/** Resolve one character's visual component. */
export function getCharacterVisual(id: CharacterId): CharacterVisual {
  return activeAssetSource.getCharacterVisual(id);
}

/** Resolve the base map visual component. */
export function getMapVisual(): MapVisual {
  return activeAssetSource.getMapVisual();
}

/** Resolve the intensity-driven weather-layer visual component. */
export function getWeatherVisual(): WeatherVisual {
  return activeAssetSource.getWeatherVisual();
}

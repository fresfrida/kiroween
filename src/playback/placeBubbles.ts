/**
 * The ONE place the thought-bubble overlap rules live. Resolves each thought's
 * anchor from its character's mapPositionId, detects overlap between bubbles and
 * against the viewport edges, and decides whether to float bubbles over the map
 * or stack them in a panel below it. Components call this and render the result;
 * no overlap maths is scattered in components.
 *
 * Returns `mode: 'stack'` on narrow or landscape-short viewports, or when any
 * two floating bubbles (or a bubble and the edge) would collide. Otherwise
 * `mode: 'float'` with resolved pixel positions.
 */

import { getCharacter } from '../shared/cast';

export interface BubbleThought {
  characterId: string;
  thought: string;
}

export interface SlotPositions {
  /** mapPositionId -> fractional position (0..1) within the map box. */
  [mapPositionId: string]: { fx: number; fy: number };
}

export interface Viewport {
  width: number;
  height: number;
  orientation: 'portrait' | 'landscape';
}

export interface FloatItem {
  characterId: string;
  thought: string;
  /** Pixel position within the map box. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export type BubblePlacement = { mode: 'float'; items: FloatItem[] } | { mode: 'stack' };

const BUBBLE_W = 150;
const BUBBLE_H = 58;
const NARROW_W = 760; // below this, stack
const SHORT_LANDSCAPE_H = 520; // short landscape -> stack

function overlaps(a: FloatItem, b: FloatItem): boolean {
  return !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
}

export function placeBubbles(
  thoughts: BubbleThought[],
  positions: SlotPositions,
  viewport: Viewport,
): BubblePlacement {
  if (thoughts.length === 0) return { mode: 'float', items: [] };

  // Narrow or short-landscape screens always stack below the map.
  if (viewport.width < NARROW_W) return { mode: 'stack' };
  if (viewport.orientation === 'landscape' && viewport.height < SHORT_LANDSCAPE_H) {
    return { mode: 'stack' };
  }

  const items: FloatItem[] = [];
  for (const t of thoughts) {
    const character = getCharacter(t.characterId);
    const slot = character ? positions[character.mapPositionId] : undefined;
    if (!slot) continue;
    // Anchor above the character slot, clamped inside the map box.
    let x = slot.fx * viewport.width - BUBBLE_W / 2;
    let y = slot.fy * viewport.height - BUBBLE_H - 8;
    x = Math.max(0, Math.min(x, viewport.width - BUBBLE_W));
    y = Math.max(0, Math.min(y, viewport.height - BUBBLE_H));
    items.push({ characterId: t.characterId, thought: t.thought, x, y, w: BUBBLE_W, h: BUBBLE_H });
  }

  // If any two float bubbles collide, stack them all (simpler, no jitter).
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (overlaps(items[i], items[j])) return { mode: 'stack' };
    }
  }

  return { mode: 'float', items };
}

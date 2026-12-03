/**
 * Places all active thought bubbles for the current beat. Measures its own box,
 * asks `placeBubbles` whether to float or stack, and renders accordingly. In
 * stack mode it renders a panel BELOW the map (never floating over the story).
 *
 * The overlap/stack decision is entirely in placeBubbles; this component only
 * measures the viewport and renders the returned layout.
 */

import { useEffect, useRef, useState } from 'react';
import type { Thought } from '../shared/timeline';
import { MAP_ROOMS, roomSlot, MAP_VIEWBOX } from '../assets/mapGeometry';
import { placeBubbles, type SlotPositions, type Viewport } from './placeBubbles';
import { ThoughtBubble } from './ThoughtBubble';

interface ThoughtLayerProps {
  thoughts: Thought[];
}

/** Fractional slot positions (0..1) derived once from the map viewBox. */
const SLOT_POSITIONS: SlotPositions = Object.fromEntries(
  MAP_ROOMS.map((r) => {
    const s = roomSlot(r);
    return [r.id, { fx: s.x / MAP_VIEWBOX.width, fy: s.y / MAP_VIEWBOX.height }];
  }),
);

export function ThoughtLayer({ thoughts }: ThoughtLayerProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport>({ width: 0, height: 0, orientation: 'landscape' });

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setViewport({ width: w, height: h, orientation: w >= h ? 'landscape' : 'portrait' });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const placement = placeBubbles(thoughts, SLOT_POSITIONS, viewport);

  return (
    <>
      {/* Floating layer sits over the map; pointer-events none via CSS. */}
      <div className="thought-layer" ref={ref} aria-hidden={placement.mode === 'stack'}>
        {placement.mode === 'float' &&
          placement.items.map((it) => (
            <ThoughtBubble
              key={it.characterId}
              characterId={it.characterId}
              thought={it.thought}
              mode="float"
              style={{ left: it.x, top: it.y }}
            />
          ))}
      </div>

      {/* Stack mode: a panel below the map (rendered when float would collide). */}
      {placement.mode === 'stack' && thoughts.length > 0 && (
        <div className="thought-panel" aria-label="Character thoughts">
          {thoughts.map((t) => (
            <ThoughtBubble key={t.characterId} characterId={t.characterId} thought={t.thought} mode="stack" />
          ))}
        </div>
      )}
    </>
  );
}

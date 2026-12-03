/**
 * BloodSplatter draws exactly the drops it is given, as decoration only.
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BloodSplatter } from './BloodSplatter';
import { splatterPlan, type Drop } from '../shared/bloodSplatter';

const drip: Drop = { x: 10, y: 20, r: 3, kind: 'drip', opacity: 0.6, tone: 'bright', satellites: [{ dx: 4, dy: -2, r: 0.5 }], dripLength: 12 };
const plain: Drop = { x: 90, y: 95, r: 2, kind: 'drop', opacity: 0.5, tone: 'blood', satellites: [], dripLength: 0 };

describe('BloodSplatter', () => {
  it('draws nothing when there are no drops', () => {
    const { container } = render(<BloodSplatter side="left" drops={[]} />);
    expect(container.querySelector('svg')).toBeNull();
  });

  it('is a decorative, non-focusable SVG for one page', () => {
    const { container } = render(<BloodSplatter side="right" drops={[plain]} />);
    const svg = container.querySelector('svg') as SVGSVGElement;
    expect(svg).toHaveClass('blood-splatter', 'blood-splatter--right');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect(svg.getAttribute('preserveAspectRatio')).toBe('none');
  });

  it('draws one group per drop with its blob, satellites, drip and opacity', () => {
    const { container } = render(<BloodSplatter side="left" drops={[drip, plain]} />);
    const groups = container.querySelectorAll('g.blood-drop');
    expect(groups).toHaveLength(2);
    const [g1, g2] = Array.from(groups);
    expect(g1.getAttribute('fill')).toBe('var(--blood-bright)');
    expect(g1.getAttribute('opacity')).toBe('0.6');
    expect(g1.querySelectorAll('ellipse')).toHaveLength(1);
    expect(g1.querySelectorAll('circle')).toHaveLength(1);
    expect(g1.querySelectorAll('path')).toHaveLength(1);
    expect(g2.getAttribute('fill')).toBe('var(--blood)');
    expect(g2.querySelectorAll('circle, path')).toHaveLength(0);
    // Every drop uses the ragged-edge filter defined in this SVG.
    const id = container.querySelector('filter')?.getAttribute('id');
    expect(g1.getAttribute('filter')).toBe(`url(#${id})`);
  });

  it('draws the full L5 plan for a page', () => {
    const plan = splatterPlan({ intensity: 5, beatsRevealed: 10, seed: 'x' });
    const { container } = render(<BloodSplatter side="left" drops={plan.left} />);
    expect(container.querySelectorAll('g.blood-drop')).toHaveLength(plan.left.length);
  });
});

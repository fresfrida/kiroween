import { render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useBookPages, type BookItem } from './useBookPages';

// jsdom has no layout: give the page body a layout height (clientHeight, layout
// px) and every measured line a SCREEN height of 40px x the stage scale, the
// way a CSS transform: scale() reports it.
const ITEMS: BookItem[] = Array.from({ length: 7 }, (_, i) => ({ key: `l${i}`, text: `line ${i}` }));

function Probe({ scale, onPages }: { scale: number; onPages: (n: number[]) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { pages } = useBookPages(ITEMS, ref, 0);
  onPages(pages.map((p) => p.length));
  return <div ref={ref} style={{ ['--stage-scale' as string]: String(scale) }} />;
}

function pagesAt(scale: number) {
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(130); // 3 lines of 40 fit
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ height: 40 * scale, width: 300 * scale, top: 0, left: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect,
  );
  let last: number[] = [];
  render(<Probe scale={scale} onPages={(n) => (last = n)} />);
  return last;
}

afterEach(() => vi.restoreAllMocks());

describe('useBookPages under the stage scale', () => {
  it('paginates the same story the same way at every scale (layout px on both sides)', () => {
    const atOne = pagesAt(1);
    expect(atOne).toEqual([3, 3, 1]);
    expect(pagesAt(0.75)).toEqual(atOne);
    expect(pagesAt(1.333)).toEqual(atOne);
  });
});

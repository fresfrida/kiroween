/**
 * Pagination for the open diary book: packs a list of text items into PAGES
 * that each fit a measured page-body height, so diary text NEVER overflows a
 * page and NEVER has to shrink below its readable size. When a page fills, the
 * caller turns/fades to the next page instead of clipping or scaling down.
 *
 * It measures the real rendered height of each item (the handwritten lines wrap,
 * so their height is only known after layout) with a hidden mirror node that has
 * the SAME width and type styles as the page body, then greedily fills pages:
 * an item that would overflow the current page starts a new page. A single item
 * taller than a whole page still gets its own page (it cannot be split without
 * shrinking, which the brief forbids) — the page then scrolls that one item as a
 * last resort rather than clipping it.
 *
 * Pure measurement + packing; it owns no story content and no timers.
 */

import { useLayoutEffect, useRef, useState } from 'react';

export interface BookItem {
  key: string;
  text: string;
  /** Styling hint so the mirror matches (e.g. the bold surprise line). */
  variant?: 'line' | 'surprise' | 'label' | 'date';
}

export interface Paged {
  /** Items grouped into pages, in order. Always at least one (possibly empty). */
  pages: BookItem[][];
}

/**
 * @param items     the ordered items to paginate (date/label/lines/surprise).
 * @param bodyRef   the live page-body element; its width + font drive wrapping.
 * @param deps      extra reflow triggers (e.g. a resize tick) the caller passes.
 */
export function useBookPages(
  items: BookItem[],
  bodyRef: React.RefObject<HTMLElement | null>,
  resizeTick: number,
): Paged {
  const [pages, setPages] = useState<BookItem[][]>([items]);
  const mirrorRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) {
      setPages(items.length ? [items] : [[]]);
      return;
    }

    // Build (once) a hidden mirror sharing the body's box so wrapped-line
    // heights match what the user will see. It lives in the body so it inherits
    // the same font metrics and width.
    let mirror = mirrorRef.current;
    if (!mirror) {
      mirror = document.createElement('div');
      mirror.setAttribute('aria-hidden', 'true');
      mirror.style.position = 'absolute';
      mirror.style.visibility = 'hidden';
      mirror.style.pointerEvents = 'none';
      mirror.style.left = '-99999px';
      mirror.style.top = '0';
      mirrorRef.current = mirror;
    }
    mirror.style.width = `${body.clientWidth}px`;
    body.appendChild(mirror);

    const styles = getComputedStyle(body);
    const padTop = parseFloat(styles.paddingTop) || 0;
    const padBottom = parseFloat(styles.paddingBottom) || 0;
    const available = Math.max(0, body.clientHeight - padTop - padBottom);
    // On the fixed desktop stage the whole page is CSS-scaled (brief 01i):
    // clientHeight above is LAYOUT px, getBoundingClientRect below is SCREEN
    // px. Divide by the stage scale so both are layout px and the same story
    // paginates the same at every window size. Off the stage it is 1.
    const scale = parseFloat(styles.getPropertyValue('--stage-scale')) || 1;

    // Measure each item's rendered height by rendering it alone in the mirror.
    function measure(item: BookItem): number {
      const el = document.createElement('p');
      el.className = classFor(item.variant);
      el.textContent = item.text;
      mirror!.appendChild(el);
      const h = el.getBoundingClientRect().height / scale;
      // Include the item's own vertical margins (collapse-safe enough here).
      const m = getComputedStyle(el);
      const total = h + (parseFloat(m.marginTop) || 0) + (parseFloat(m.marginBottom) || 0);
      mirror!.removeChild(el);
      return total;
    }

    const out: BookItem[][] = [];
    let current: BookItem[] = [];
    let used = 0;
    for (const item of items) {
      const h = measure(item);
      if (current.length > 0 && used + h > available) {
        out.push(current);
        current = [];
        used = 0;
      }
      current.push(item);
      used += h;
    }
    if (current.length || out.length === 0) out.push(current);

    body.removeChild(mirror);
    setPages(out);
    // items identity + width/tick drive reflow.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serialize(items), resizeTick]);

  return { pages };
}

/** The page-body class each item maps to, matching app.css. */
function classFor(variant: BookItem['variant']): string {
  switch (variant) {
    case 'surprise':
      return 'diary-surprise';
    case 'label':
      return 'diary__page-label';
    case 'date':
      return 'diary__date';
    default:
      return 'diary-line';
  }
}

/** Cheap stable key for the items list so the effect only reruns on change. */
function serialize(items: BookItem[]): string {
  let s = '';
  for (const it of items) s += it.key + '|' + it.variant + '|' + it.text.length + ';';
  return s;
}

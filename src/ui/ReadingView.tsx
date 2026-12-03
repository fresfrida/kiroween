/**
 * Reading view — the DIARY, rendered as a real OPEN SPIRAL two-page book
 * (parchment pages, a gold wire-o spiral down the centre gutter, gold corners,
 * soft shadow). It owns the playback hook for the given timeline and composes
 * the two pages, the persona drawer and the controls. The school MAP is NOT
 * here: it is its own region ABOVE this one in normal flow (AppShell), driven by
 * the same playback via `onBeatChange`, so there is ONE map on the page.
 *
 * Content split (owner's R16 spec):
 *   LEFT page  — the diary DATE + the visitor's own raw ENTRY (static).
 *   RIGHT page — the story as it writes live (accumulating beats), then the
 *                SURPRISE line last.
 *
 * Pagination (hard invariant): text NEVER overflows a page and NEVER shrinks
 * below a readable size. `useBookPages` measures the real page-body height and
 * packs lines into pages; when a page fills the book TURNS/FADES to the next
 * page. The right page auto-advances to the newest page as the story grows.
 * Under reduced motion the turn is instant (CSS gate), and the story + surprise
 * render instantly (the existing playback `reducedMotion` drives that).
 *
 * Responsive: phone portrait shows ONE page at a time with a real page-turn
 * button; landscape + tablet + desktop show BOTH pages side by side. The
 * decorations (spiral, corners, soak) sit BELOW the text and never cover it.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Intensity, MapEffect, Thought, Timeline } from '../shared/timeline';
import { useStoryPlayback, type Playback } from '../playback/useStoryPlayback';
import { useDiaryReveal } from '../playback/useDiaryReveal';
import { accumulate } from '../playback/DiaryWriter';
import { useBookPages, type BookItem } from '../playback/useBookPages';
import { PersonaDrawer } from '../playback/PersonaDrawer';
import { PlaybackControls } from '../playback/PlaybackControls';
import { Badge } from './Badge';
import type { StorySource } from '../data/storyApi';

interface ReadingViewProps {
  timeline: Timeline;
  intensity: Intensity;
  /** The visitor's own raw entry, shown on the LEFT page of the open spread. */
  entry?: string;
  /** The lifted playback (App drives the one map rail from it). Optional. */
  playback?: Playback;
  /** Which mode produced this story (badge). Carried outside the Timeline. */
  source?: StorySource;
  /** In-theme note explaining an approximate Story-Bank match, if any. */
  note?: string;
  /** Lifts the active beat's map effects + thoughts up to the map region. */
  onBeatChange?(active: { mapEffects: MapEffect[]; thoughts: Thought[] }): void;
}

const NOOP = () => {};

const SOURCE_LABEL: Record<StorySource, string> = {
  live: 'Live AI',
  bank: 'Story Bank',
};

/** A friendly diary date for the left page (no timezone drama — local date). */
function diaryDate(): string {
  return new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
}

export function ReadingView({
  timeline,
  intensity,
  entry,
  playback,
  source,
  note,
  onBeatChange = NOOP,
}: ReadingViewProps) {
  const ownPlayback = useStoryPlayback(playback ? null : timeline);
  const pb = playback ?? ownPlayback;
  const reveal = useDiaryReveal(intensity, pb.reducedMotion);
  const beat = pb.beat;
  const lineCount = beat?.diaryLines.length ?? 0;
  const thoughtsRevealed = pb.isSurprise || pb.revealedLines >= lineCount;

  // Feed the map region with this beat's effects + thoughts (one map on page).
  useEffect(() => {
    onBeatChange({
      mapEffects: beat?.mapEffects ?? [],
      thoughts: thoughtsRevealed ? beat?.thoughts ?? [] : [],
    });
  }, [onBeatChange, beat, thoughtsRevealed]);

  // --- Pagination plumbing ------------------------------------------------
  // A resize tick reflows the pages when the book box changes size (container
  // query / orientation change). ResizeObserver on each page body.
  const [resizeTick, setResizeTick] = useState(0);
  const leftBodyRef = useRef<HTMLDivElement>(null);
  const rightBodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Guard: ResizeObserver is absent in non-browser test envs (jsdom). Without
    // it the pagination simply does not reflow on resize, which is fine there.
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setResizeTick((t) => t + 1));
    if (leftBodyRef.current) ro.observe(leftBodyRef.current);
    if (rightBodyRef.current) ro.observe(rightBodyRef.current);
    return () => ro.disconnect();
  }, []);

  // LEFT page items: the date + the visitor's raw entry, split on blank lines so
  // paragraphs paginate cleanly. Static — it never grows during playback.
  const leftItems: BookItem[] = useMemo(() => {
    const text = entry?.trim() || 'Dear diary…';
    const paras = text.split(/\n{2,}/).map((p) => p.replace(/\n/g, ' ').trim()).filter(Boolean);
    const items: BookItem[] = [{ key: 'date', text: diaryDate(), variant: 'date' }];
    paras.forEach((p, i) => items.push({ key: `entry-${i}`, text: p, variant: 'line' }));
    return items;
  }, [entry]);

  // RIGHT page items: the accumulating story lines + surprise, as a flat list
  // (the same flattening the live writer uses), so pagination packs exactly what
  // is revealed. Fresh/surprise flags drive the per-line ink animation in CSS.
  const flat = accumulate(timeline.beats, pb.index, pb.revealedLines, pb.isSurprise);
  const rightItems: BookItem[] = flat.map((l) => ({
    key: l.key,
    text: l.text,
    variant: l.surprise ? 'surprise' : 'line',
  }));

  const left = useBookPages(leftItems, leftBodyRef, resizeTick);
  const right = useBookPages(rightItems, rightBodyRef, resizeTick);

  // Which page of each side is showing. The right side auto-advances to its
  // newest page as the story grows; both sides are user-navigable (the phone
  // page-turn button + the spread pager).
  const [leftPage, setLeftPage] = useState(0);
  const [rightPage, setRightPage] = useState(0);
  // On a narrow book only one leaf shows; default to the story so live writing
  // is visible. On a wide book both show (CSS ignores this).
  const [visibleLeaf, setVisibleLeaf] = useState<'left' | 'right'>('right');
  const lastRightCount = right.pages.length;
  useEffect(() => {
    // Keep the freshest story page in view as pages are added/removed.
    setRightPage(lastRightCount - 1);
  }, [lastRightCount, flat.length]);
  // Clamp if a reflow shrank the page count.
  useEffect(() => {
    setLeftPage((p) => Math.min(p, left.pages.length - 1));
  }, [left.pages.length]);

  const freshKey = flat.length ? flat[flat.length - 1].key : null;

  return (
    <div className="reading-view" data-intensity={intensity}>
      <section
        className="reading-view__story diary"
        data-reveal={reveal.phase}
        style={reveal.style}
      >
        {/* Decorative layers BELOW the text: soak blotches + one-time shimmer.
            The parchment, spiral and gold corners are drawn in CSS on the book
            and its pages (see app.css), never as an <img> with baked-in text. */}
        <div className="diary__soak" aria-hidden="true" />
        <div className="diary__shimmer" aria-hidden="true" />

        {/* Text alternative for the soak level — never colour alone. */}
        <p className="visually-hidden" aria-live="polite">
          {`The diary is ${reveal.soak.label} (level ${intensity}).`}
        </p>

        {source && (
          <p className="reading-view__meta">
            <Badge tone={source === 'bank' ? 'glow' : 'neutral'}>{SOURCE_LABEL[source]}</Badge>
            {note && <span className="reading-view__note">{note}</span>}
          </p>
        )}

        {/* On a NARROW book (phone portrait) only ONE leaf shows at a time; this
            control flips between the entry leaf and the story leaf. On a wide
            book both leaves show and this control is hidden by CSS. The story
            leaf is the default so the live writing is visible first. */}
        <div className="diary__spread-toggle" role="group" aria-label="Which page">
          <button
            type="button"
            className="diary__turn diary__turn--wide"
            data-active={visibleLeaf === 'left'}
            aria-pressed={visibleLeaf === 'left'}
            onClick={() => setVisibleLeaf('left')}
          >
            Your entry
          </button>
          <button
            type="button"
            className="diary__turn diary__turn--wide"
            data-active={visibleLeaf === 'right'}
            aria-pressed={visibleLeaf === 'right'}
            onClick={() => setVisibleLeaf('right')}
          >
            The story
          </button>
        </div>

        {/* THE OPEN BOOK: two parchment leaves + a gold spiral spine between. */}
        <div
          className="diary__book"
          data-left-page={leftPage}
          data-right-page={rightPage}
          data-visible-leaf={visibleLeaf}
        >
          {/* LEFT leaf — the date + the visitor's own plain entry. */}
          <div className="diary__leaf diary__leaf--left">
            <span className="diary__corner diary__corner--tl" aria-hidden="true" />
            <span className="diary__corner diary__corner--bl" aria-hidden="true" />
            <h3 className="diary__page-label">Your entry</h3>
            <div className="diary__body" ref={leftBodyRef}>
              {renderPage(left.pages[leftPage] ?? [], null)}
            </div>
            <PageFooter
              page={leftPage}
              total={left.pages.length}
              onPrev={() => setLeftPage((p) => Math.max(0, p - 1))}
              onNext={() => setLeftPage((p) => Math.min(left.pages.length - 1, p + 1))}
              label="entry"
            />
          </div>

          {/* CENTRE — the gold wire-o spiral, drawn in CSS. Decorative. */}
          <div className="diary__spiral" aria-hidden="true">
            <span className="diary__spiral-gutter" />
          </div>

          {/* RIGHT leaf — the story as it writes live, then the surprise. */}
          <div className="diary__leaf diary__leaf--right">
            <span className="diary__corner diary__corner--tr" aria-hidden="true" />
            <span className="diary__corner diary__corner--br" aria-hidden="true" />
            <h2 className="reading-view__title">{timeline.title}</h2>
            <div className="diary__body" ref={rightBodyRef} aria-live="polite">
              {renderPage(right.pages[rightPage] ?? [], freshKey, pb.reducedMotion)}
            </div>
            <PageFooter
              page={rightPage}
              total={right.pages.length}
              onPrev={() => setRightPage((p) => Math.max(0, p - 1))}
              onNext={() => setRightPage((p) => Math.min(right.pages.length - 1, p + 1))}
              label="story"
            />
          </div>
        </div>

        <PlaybackControls
          isPlaying={pb.isPlaying}
          atEnd={pb.atEnd}
          index={pb.index}
          total={pb.total}
          onPlay={pb.play}
          onPause={pb.pause}
          onSkip={pb.skip}
        />

        <PersonaDrawer thoughts={pb.beat?.thoughts ?? []} />
      </section>
    </div>
  );
}

/** Render one page's items, animating only the freshest story line. */
function renderPage(items: BookItem[], freshKey: string | null, reducedMotion = true) {
  return items.map((item) => {
    const isFresh = !reducedMotion && item.key === freshKey;
    if (item.variant === 'surprise') {
      return (
        <p key={item.key} className={isFresh ? 'diary-surprise diary-surprise--inky' : 'diary-surprise'}>
          {item.text}
        </p>
      );
    }
    if (item.variant === 'date') {
      return (
        <p key={item.key} className="diary__date">
          {item.text}
        </p>
      );
    }
    return (
      <p key={item.key} className={isFresh ? 'diary-line diary-line--in' : 'diary-line'}>
        {item.text}
      </p>
    );
  });
}

/** The per-leaf page-turn control (the phone-portrait tappable control; it is
 *  also usable on wider screens). Hidden when a leaf has a single page. */
function PageFooter({
  page,
  total,
  onPrev,
  onNext,
  label,
}: {
  page: number;
  total: number;
  onPrev(): void;
  onNext(): void;
  label: string;
}) {
  if (total <= 1) return null;
  return (
    <div className="diary__pager">
      <button
        type="button"
        className="diary__turn"
        onClick={onPrev}
        disabled={page <= 0}
        aria-label={`Previous ${label} page`}
      >
        ‹
      </button>
      <span className="diary__pageno" aria-live="polite">
        Page {page + 1} / {total}
      </span>
      <button
        type="button"
        className="diary__turn"
        onClick={onNext}
        disabled={page >= total - 1}
        aria-label={`Next ${label} page`}
      >
        ›
      </button>
    </div>
  );
}

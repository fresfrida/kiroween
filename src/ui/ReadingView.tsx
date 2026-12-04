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
 *
 * Every phase (R17): the open book is the hero in EVERY app phase, not only
 * while a story plays. `status` says what the right page holds:
 *   'empty'                     — a blank page waiting (left: date + "Dear diary…")
 *   'loading' | 'bank-loading'  — the loading copy, written on the paper
 *   'offline' | 'error'         — the offline/error copy (+ "Try again"), on the paper
 *   'playing'                   — the story, exactly as before (needs `timeline`)
 * The playback controls, persona drawer and source badge only exist while a
 * story plays; the reveal (shimmer/bloom) only runs for a playing story.
 */

import { useContext, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import type { Intensity, MapEffect, Thought, Timeline } from '../shared/timeline';
import { useStoryPlayback, type Playback } from '../playback/useStoryPlayback';
import { useDiaryReveal } from '../playback/useDiaryReveal';
import { accumulate } from '../playback/DiaryWriter';
import { useBookPages, type BookItem } from '../playback/useBookPages';
import { PersonaDrawer } from '../playback/PersonaDrawer';
import { BloodSplatter } from '../playback/BloodSplatter';
import { scarPlan, splatterPlan, type ScarStory } from '../shared/bloodSplatter';
import { PlaybackControls } from '../playback/PlaybackControls';
import { Badge } from './Badge';
import { PageState, STATE_COPY } from './states';
import type { StorySource } from '../data/storyApi';
import { EntrySlotContext } from './useStageScale';

/** What the open book is showing right now (one per App phase). */
export type ReadingStatus = 'empty' | 'loading' | 'bank-loading' | 'offline' | 'error' | 'playing';

interface ReadingViewProps {
  /** Which phase the book is in. Defaults to 'playing' when a timeline is given. */
  status?: ReadingStatus;
  /** The story to play. Required (and only used) when status is 'playing'. */
  timeline?: Timeline;
  intensity: Intensity;
  /** The visitor's own raw entry, shown on the LEFT page of the open spread. */
  entry?: string;
  /** A reopened log's createdAt (ISO): the left page's date. Absent: today (brief 05b). */
  entryDate?: string;
  /** At the end of the story: start a new entry (App's write-again). */
  onWriteAgain?(): void;
  /** The lifted playback (App drives the one map rail from it). Optional. */
  playback?: Playback;
  /** Which mode produced this story (badge). Carried outside the Timeline. */
  source?: StorySource;
  /** In-theme note explaining an approximate Story-Bank match, if any. */
  note?: string;
  /** The lead the visitor chose (brief 02f item 7): first in the thoughts when not speaking. */
  leadId?: string;
  /** Lifts the active beat's map effects + thoughts up to the map region. */
  onBeatChange?(active: { mapEffects: MapEffect[]; thoughts: Thought[]; earlier: Thought[] }): void;
  /** The error message written on the page in the 'error' status. */
  message?: string;
  /** "Try again" on the page in the 'error' status. */
  onRetry?(): void;
  /** A live story still streaming in (brief 02e): when playback has caught up,
   *  the right page shows the diary still writing. */
  streaming?: boolean;
  /** The live story broke off after some beats: this in-theme line ends the
   *  right page once the shown beats have played. */
  broken?: string;
  /** The saved stories, newest first: each leaves permanent drops in the page
   *  margins (brief 02e item 3). Derived from the history every render. */
  scars?: readonly ScarStory[];
  /** The story just saved and still playing: its scars wait until playback
   *  ends, then fade in once. */
  freshScarId?: string;
}

const NOOP = () => {};
const WRITING_KEY = '__writing';
const BROKEN_KEY = '__broken';

const SOURCE_LABEL: Record<StorySource, string> = {
  live: 'Live AI',
  bank: 'Story Bank',
};

/** A friendly diary date for the left page (no timezone drama — local date):
 *  a reopened log's own date (ISO, brief 05b), else today. */
function diaryDate(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  return (Number.isNaN(d.getTime()) ? new Date() : d).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
}

export function ReadingView({
  status: statusProp,
  timeline,
  intensity,
  entry,
  entryDate,
  playback,
  source,
  note,
  onBeatChange = NOOP,
  message,
  onRetry,
  streaming = false,
  broken,
  scars,
  freshScarId,
  leadId,
  onWriteAgain,
}: ReadingViewProps) {
  // A story only plays when there is one to play; anything else is a waiting book.
  const status: ReadingStatus = statusProp ?? (timeline ? 'playing' : 'empty');
  // WRITE ON THE PAGE (brief 02d): on the stage in write mode the left page
  // holds the entry text box (JournalForm portals it into this slot).
  const entrySlot = useContext(EntrySlotContext);
  const writeOnPage = entrySlot.active;
  // Clicking anywhere on the left page puts the visitor in the text box.
  const focusEntry = (e: MouseEvent<HTMLDivElement>) => {
    if (!writeOnPage || (e.target instanceof Element && e.target.closest('textarea, button'))) return;
    e.currentTarget.querySelector('textarea')?.focus();
  };
  const story = status === 'playing' && timeline ? timeline : null;
  const ownPlayback = useStoryPlayback(playback ? null : story, { streaming });
  const pb = playback ?? ownPlayback;
  // The magical -> sinister reveal belongs to a story arriving; a waiting book
  // just shows the static soak for the dial's level (no shimmer per dial turn).
  const reveal = useDiaryReveal(intensity, pb.reducedMotion || !story);
  const beat = pb.beat;
  const lineCount = beat?.diaryLines.length ?? 0;
  const thoughtsRevealed = pb.isSurprise || pb.revealedLines >= lineCount;

  // Every thought from the beats before this one, in story order: the
  // thoughts panel keeps each character's latest (brief 02f item 6).
  const earlierThoughts = useMemo(
    () => (story && beat ? story.beats.slice(0, pb.index).flatMap((b) => b.thoughts) : []),
    [story, beat, pb.index],
  );

  // Feed the map region with this beat's effects + thoughts (one map on page),
  // and the thoughts panel with the earlier ones too.
  useEffect(() => {
    onBeatChange({
      mapEffects: beat?.mapEffects ?? [],
      thoughts: thoughtsRevealed ? beat?.thoughts ?? [] : [],
      earlier: earlierThoughts,
    });
  }, [onBeatChange, beat, thoughtsRevealed, earlierThoughts]);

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
    const items: BookItem[] = [{ key: 'date', text: diaryDate(entryDate), variant: 'date' }];
    paras.forEach((p, i) => items.push({ key: `entry-${i}`, text: p, variant: 'line' }));
    return items;
  }, [entry, entryDate]);

  // RIGHT page items: the accumulating story lines + surprise, as a flat list
  // (the same flattening the live writer uses), so pagination packs exactly what
  // is revealed. Fresh/surprise flags drive the per-line ink animation in CSS.
  const flat = story ? accumulate(story.beats, pb.index, pb.revealedLines, pb.isSurprise) : [];
  const rightItems: BookItem[] = flat.map((l) => ({
    key: l.key,
    text: l.text,
    variant: l.surprise ? 'surprise' : 'line',
  }));
  // Streaming and caught up: the diary is still writing (the next beat is on
  // its way). Broke off: the in-theme line ends the page. Both are paginated
  // with the story so they never overflow the paper.
  if (story && streaming && pb.waiting) rightItems.push({ key: WRITING_KEY, text: STATE_COPY.loading.title, variant: 'line' });
  if (story && broken && pb.atEnd) rightItems.push({ key: BROKEN_KEY, text: broken, variant: 'line' });

  const left = useBookPages(leftItems, leftBodyRef, resizeTick);
  const right = useBookPages(rightItems, rightBodyRef, resizeTick);

  // Which page of each side is showing. The right side auto-advances to its
  // newest page as the story grows; both sides are user-navigable (the phone
  // page-turn button + the spread pager).
  const [leftPage, setLeftPage] = useState(0);
  const [rightPage, setRightPage] = useState(0);
  // On a narrow book only one leaf shows; default to the story so live writing
  // is visible. On a wide book both show (CSS ignores this).
  // While the book waits for a first entry, the right page is blank, so the
  // narrow book shows the "Dear diary…" leaf instead; otherwise the right leaf
  // (loading/error copy or the live story) is what matters.
  const preferredLeaf = status === 'empty' ? 'left' : 'right';
  const [visibleLeaf, setVisibleLeaf] = useState<'left' | 'right'>(preferredLeaf);
  useEffect(() => {
    setVisibleLeaf(preferredLeaf);
  }, [preferredLeaf]);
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
  // Blood on the pages, only while a story plays: more with every beat that has
  // started to show, from the one splatter rule (seeded by the story title).
  const beatsRevealed = flat.length ? pb.index + 1 : 0;
  const splatter = useMemo(
    () => (story ? splatterPlan({ intensity, beatsRevealed, seed: story.title }) : null),
    [story, intensity, beatsRevealed],
  );
  // Scars: every saved story's permanent drops. The story just saved keeps its
  // own until its playback ends.
  const holdFresh = Boolean(freshScarId && story && !pb.atEnd);
  const scarDrops = useMemo(
    () => (scars?.length ? scarPlan(holdFresh ? scars.filter((s) => s.id !== freshScarId) : scars) : null),
    [scars, holdFresh, freshScarId],
  );
  // The state copy written on the right page when no story is playing.
  const pageState = status === 'empty' || status === 'playing' ? null : status;

  return (
    <div className="reading-view" data-intensity={intensity} data-status={status}>
      <section
        className="reading-view__story diary"
        data-reveal={reveal.phase}
        style={reveal.style}
      >
        {/* Decorative layer BELOW the text: the one-time reveal shimmer. (The
            soak tint lives inside the book, clipped to the two page areas.) */}
        <div className="diary__shimmer" aria-hidden="true" />

        {/* Text alternative for the soak level — never colour alone. */}
        <p className="visually-hidden" aria-live="polite">
          {`The diary is ${reveal.soak.label} (level ${intensity}).`}
        </p>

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

        {/* THE OPEN BOOK (R17): the Owner's blank journal picture IS the book —
            parchment, gold frames, corners and coil are in the photo (it has no
            baked-in text). The two leaves are text areas laid over its pages;
            the soak tints only the page areas. Decorative layers are hidden from
            assistive tech; the CSS spiral/corners stay in the markup but are
            hidden on the photo book. */}
        <div
          className="diary__book diary__book--photo"
          data-left-page={leftPage}
          data-right-page={rightPage}
          data-visible-leaf={visibleLeaf}
        >
          <img
            className="diary__photo"
            src="/journal-open.webp"
            alt=""
            aria-hidden="true"
            width={1920}
            height={1080}
            decoding="async"
            draggable={false}
          />
          <span className="diary__soak diary__soak--left" aria-hidden="true" />
          <span className="diary__soak diary__soak--right" aria-hidden="true" />
          {scarDrops && (
            <>
              <BloodSplatter side="left" drops={scarDrops.left} variant="scars" fresh={freshScarId} />
              <BloodSplatter side="right" drops={scarDrops.right} variant="scars" fresh={freshScarId} />
            </>
          )}
          {splatter && (
            <>
              <BloodSplatter side="left" drops={splatter.left} />
              <BloodSplatter side="right" drops={splatter.right} />
            </>
          )}
          {/* LEFT leaf — the date + the visitor's own plain entry. */}
          {/* On the stage in write mode the date + the entry text box (the
              visitor writes here); otherwise the date + the entry as written. */}
          <div className="diary__leaf diary__leaf--left" data-writing={writeOnPage || undefined} onClick={focusEntry}>
            <span className="diary__corner diary__corner--tl" aria-hidden="true" />
            <span className="diary__corner diary__corner--bl" aria-hidden="true" />
            <h3 className="diary__page-label" id="entry-page-label">Your entry</h3>
            <div className="diary__body" ref={leftBodyRef}>
              {writeOnPage ? (
                <>
                  <p className="diary__date">{diaryDate()}</p>
                  <div className="diary__entry-slot" ref={entrySlot.setEl} />
                </>
              ) : (
                renderPage(left.pages[leftPage] ?? [], null)
              )}
            </div>
            {!writeOnPage && (
              <PageFooter
                page={leftPage}
                total={left.pages.length}
                onPrev={() => setLeftPage((p) => Math.max(0, p - 1))}
                onNext={() => setLeftPage((p) => Math.min(left.pages.length - 1, p + 1))}
                label="entry"
              />
            )}
          </div>

          {/* CENTRE — the gold wire-o spiral, drawn in CSS. Decorative. */}
          <div className="diary__spiral" aria-hidden="true">
            <span className="diary__spiral-gutter" />
          </div>

          {/* RIGHT leaf — the story as it writes live, then the surprise. */}
          <div className="diary__leaf diary__leaf--right">
            <span className="diary__corner diary__corner--tr" aria-hidden="true" />
            <span className="diary__corner diary__corner--br" aria-hidden="true" />
            {story && <h2 className="reading-view__title">{story.title}</h2>}
            {/* One page body in every status (pagination measures this node).
                Not playing: the state copy is written straight on the paper
                (PageState carries its own live region); an empty book leaves
                the page blank, waiting for the first entry. */}
            <div className="diary__body" ref={rightBodyRef} aria-live={story ? 'polite' : undefined}>
              {story
                ? renderPage(right.pages[rightPage] ?? [], freshKey, pb.reducedMotion)
                : pageState && <PageState kind={pageState} message={message} onRetry={onRetry} />}
            </div>
            {story && (
              <PageFooter
                page={rightPage}
                total={right.pages.length}
                onPrev={() => setRightPage((p) => Math.max(0, p - 1))}
                onNext={() => setRightPage((p) => Math.min(right.pages.length - 1, p + 1))}
                label="story"
              />
            )}
          </div>
        </div>

        {story && (
          <>
            {/* THE DOCK (brief 02): on the stage one card under the pages holding
                the source badge (+ note) and the playback controls. In the flow
                the wrapper is layout-free (display: contents) and the badge
                still shows above the book (CSS order), as before. */}
            <div className={`reading-view__dock${pb.atEnd && onWriteAgain ? ' is-ended' : ''}`}>
              {source && (
                <p className="reading-view__meta">
                  <Badge tone={source === 'bank' ? 'glow' : 'neutral'}>{SOURCE_LABEL[source]}</Badge>
                  {note && <span className="reading-view__note">{note}</span>}
                </p>
              )}
              <PlaybackControls
                isPlaying={pb.isPlaying}
                atEnd={pb.atEnd}
                index={pb.index}
                total={pb.total}
                onPlay={pb.play}
                onPause={pb.pause}
                onWriteAgain={onWriteAgain}
                onReplay={pb.replay}
                streaming={streaming}
              />
            </div>
            <PersonaDrawer thoughts={pb.beat?.thoughts ?? []} earlier={earlierThoughts} leadId={leadId} />
          </>
        )}
      </section>
    </div>
  );
}

/** Render one page's items, animating only the freshest story line. */
function renderPage(items: BookItem[], freshKey: string | null, reducedMotion = true) {
  return items.map((item) => {
    if (item.key === WRITING_KEY) {
      // Decorative here: the wait was announced once by the loading state.
      return (
        <p key={item.key} className="diary-writing" aria-hidden="true">
          <span className="diary-writing__blot" />
          {item.text}
        </p>
      );
    }
    if (item.key === BROKEN_KEY) {
      return (
        <p key={item.key} className="diary-broken" role="alert">
          {item.text}
        </p>
      );
    }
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

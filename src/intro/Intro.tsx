/**
 * Intro — the FIRST screen, before the app: the closed diary on the desk, and
 * the Owner's opening video as the way into the open book.
 *
 * Idle: the video's first frame (/intro-open-poster.webp) fills the screen, dust
 * drifts, and a game title screen sits on it: the "My Horror Diary" lockup and
 * its one-line promise over the wall, a real <button> "Enter here" as a gilded
 * plate just under the MY DIARY plate, and the three steps under that.
 * Over ~25 s the room CREEPS (CSS only, intro.css): the warm light fades to
 * about half, the edges darken, the photo greys and dims, it flickers twice and
 * blood runs DOWN from the top edge (BloodDrips, brief 09), then it holds.
 *
 * Click: the creep eases back to warm (~400 ms), the title, promise, button and
 * steps fade out with it, and the muted
 * video (/intro-open.mp4) plays full-screen over the poster, with a small
 * "Skip". When it ends (or Skip lands on the last frame), `onEnter` mounts the app UNDER this screen
 * and the video's last frame — the open spread, the same picture as the book —
 * shrinks from full screen onto the book's picture while it fades out
 * (`handoff`), so it reads as one shot. Then `onDone` removes this screen.
 *
 * Never strands the visitor: if the video errors, cannot play, or has not
 * started ~4 s after the click, the app comes in with a plain cross-fade
 * (`leaving`). Once playing, if the picture stops advancing for STALL_MS (a
 * network stall), the same fade takes over: never a frozen frame (brief 09).
 * A hard cap also ends the intro if the video never finishes.
 * Reduced motion: no creep, no video — the click goes straight into the app.
 */

import { useEffect, useRef, useState } from 'react';
import './intro.css';

/** No 'playing' event this long after the click -> give up on the video. */
export const START_TIMEOUT_MS = 4000;
/** Once playing, the video may not stop advancing for longer than this. */
export const STALL_MS = 2500;
/** How often the stall watchdog looks at the video's position. */
const STALL_POLL_MS = 250;
/** Whatever happens, the intro ends this long after the video starts (or the click). */
export const HARD_CAP_MS = 15000;
/** The last frame shrinking onto the book. */
const HANDOFF_MS = 700;
/** The plain cross-fade into the app (fail-safe path, or no book to land on). */
export const FADE_MS = 500;
/** Skip: if the last frame has not painted by then (not buffered yet), Skip
 *  does not wait on the network — it goes in with the plain cross-fade. */
export const SKIP_SEEK_MS = 800;
/** The opening video plays this much faster than recorded: 9 s -> 6 s. */
export const PLAYBACK_RATE = 1.5;

/** How many dust specks float in the idle state. Small, decorative. */
const SPECK_COUNT = 14;

/**
 * The blood drips (brief 09 item 2, made more lifelike in 09b), running DOWN
 * from the top edge. Each run sits at x% across (`xP` on a portrait screen),
 * is `len`% of the screen tall on a landscape screen and `lenP`% on a portrait
 * one, `w` times the base width, drawn with path variant `v` (`flip` mirrors
 * it). `ds` scales its drop; `dry` runs stop short with no drop. Runs over the
 * title lockup and the Sound button stay short, so no blood crosses the text;
 * the Enter plate sits at ~65% down, below the longest run. In portrait only
 * the two edge runs are long. The `fall` run drops a bead (landscape only).
 */
type Drip = { x: number; xP?: number; len: number; lenP: number; w: number; v: number; flip?: boolean; ds?: number; dry?: boolean; fall?: boolean };
const DRIPS: Drip[] = [
  { x: 3.5, xP: 2.6, len: 5, lenP: 42, w: 0.9, v: 0, ds: 0.9 },
  { x: 12, len: 2.2, lenP: 2, w: 0.55, v: 1, dry: true },
  { x: 27, len: 4, lenP: 2.6, w: 0.75, v: 2, flip: true, ds: 0.75 },
  { x: 41, len: 2.8, lenP: 2.2, w: 0.6, v: 1, flip: true, dry: true },
  { x: 56, len: 11, lenP: 3, w: 0.7, v: 2, dry: true },
  { x: 62.5, len: 38, lenP: 3.6, w: 1.2, v: 0, fall: true, ds: 1.1 },
  { x: 69, len: 19, lenP: 2.6, w: 0.8, v: 1, ds: 0.8 },
  { x: 78, len: 29, lenP: 3, w: 1, v: 2, flip: true, ds: 1.15 },
  { x: 85.5, xP: 97, len: 8, lenP: 36, w: 0.75, v: 0, flip: true, ds: 0.7 },
];

/* Run outlines in a 20x100 box: a flared top, thin necks, a bulge where the
   blood pools before the tip. Hand-varied so no two runs read the same. */
const RUNS = [
  'M0 0H20C15 3 13.4 8 13 15C12.4 27 11.6 38 11.2 49C10.9 58 12.6 66 12.1 75C11.7 83 14.6 88 14 94C13.5 99 11.2 100 10 100S6.6 98.6 6.2 94C5.8 88 8.2 83 7.9 75C7.5 66 8.9 59 8.6 49C8.3 38 7.2 27 6.6 15C6.2 8 4.6 3 0 0Z',
  'M0 0H20C14 4 12.6 10 12.4 20C12.2 31 13.4 42 12.8 54C12.3 63 11 70 11.3 79C11.6 86 13.6 90 13.2 95C12.8 99 11 100 10 100S7 99 6.8 95C6.5 90 8.2 86 8.3 79C8.5 70 7.6 63 7.4 54C7.1 42 8 31 7.6 20C7.3 10 5.4 4 0 0Z',
  'M0 0H20C16 2 14 6 13.2 13C12.2 22 12.8 30 12.2 40C11.7 48 10.6 55 10.9 64C11.2 74 13.8 80 14.3 88C14.8 95 12.4 100 10.2 100S5.4 96 5.8 89C6.2 81 8.6 74 8.6 64C8.6 55 8.8 48 8.4 40C8 30 7.8 22 6.9 13C6.3 6 4 2 0 0Z',
];

/** Small spatters just under the band: [x%, px below the band, size px]. */
const SPATTERS: [number, number, number][] = [
  [8, 6, 4],
  [21, 3, 3],
  [34, 9, 3.5],
  [49, 4, 2.5],
  [59.5, 12, 5],
  [73, 7, 3],
  [82, 14, 4.5],
];

/** One blood drop: a teardrop, heavier at the bottom, with one soft highlight. */
function Drop({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 20 30" aria-hidden="true">
      <g filter="url(#blood-tex)">
        <path d="M10 0C9.4 6 3 12.5 3 20.5a7 7 0 0 0 14 0C17 12.5 10.6 6 10 0Z" fill="url(#blood-drop)" />
      </g>
      <ellipse cx="7.4" cy="20" rx="1.3" ry="2.2" fill="#e8b0a8" opacity="0.3" filter="url(#blood-soft)" />
    </svg>
  );
}

/** The blood layer: a ragged band along the top edge, a few spatters below it,
 *  and the runs. Decorative. */
function BloodDrips() {
  return (
    <div className="intro__seep" aria-hidden="true">
      <svg className="intro__blood-defs" width="0" height="0" aria-hidden="true">
        <defs>
          {/* Across a run: oxidised red, the edges thinner and translucent. */}
          <linearGradient id="blood-run" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#2a0103" stopOpacity="0.5" />
            <stop offset="0.24" stopColor="#3d0204" stopOpacity="0.9" />
            <stop offset="0.55" stopColor="#560709" stopOpacity="0.95" />
            <stop offset="0.8" stopColor="#3d0204" stopOpacity="0.9" />
            <stop offset="1" stopColor="#2a0103" stopOpacity="0.5" />
          </linearGradient>
          <radialGradient id="blood-drop" cx="0.42" cy="0.68" r="0.6">
            <stop offset="0" stopColor="#5a080a" />
            <stop offset="0.7" stopColor="#3d0204" />
            <stop offset="1" stopColor="#2a0103" stopOpacity="0.8" />
          </radialGradient>
          <linearGradient id="blood-band" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#1f0102" />
            <stop offset="1" stopColor="#4a050a" stopOpacity="0.92" />
          </linearGradient>
          {/* A slight sideways wobble, a ~0.5 px feather and a dark grain. */}
          <filter id="blood-tex" x="-25%" y="-3%" width="150%" height="106%">
            <feTurbulence type="fractalNoise" baseFrequency="0.07 0.03" numOctaves="2" seed="4" result="wob" />
            <feDisplacementMap in="SourceGraphic" in2="wob" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="moved" />
            <feGaussianBlur in="moved" stdDeviation="0.3 0.1" result="soft" />
            <feTurbulence type="fractalNoise" baseFrequency="1.3 0.5" numOctaves="1" seed="9" result="noise" />
            <feColorMatrix in="noise" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.9 0.62" result="grain" />
            <feComposite in="grain" in2="soft" operator="in" result="speck" />
            <feMerge>
              <feMergeNode in="soft" />
              <feMergeNode in="speck" />
            </feMerge>
          </filter>
          <filter id="blood-soft" x="-1" y="-1" width="3" height="3">
            <feGaussianBlur stdDeviation="0.7" />
          </filter>
        </defs>
      </svg>
      <svg className="intro__blood-band" viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true">
        <path
          filter="url(#blood-tex)"
          d="M0 0H1000V11.3Q988 10 975 11.6Q963 13 950 13.5Q938 12 925 11.5Q913 12 900 11.8Q888 15 875 21.4Q863 28 850 33.1Q838 26 825 18.7Q813 21 800 22.3Q788 29 775 33.7Q763 24 750 18.1Q738 19 725 16.8Q713 24 700 29.1Q688 29 675 25.5Q663 21 650 18.7Q638 28 625 39.4Q613 29 600 18.8Q588 23 575 24Q563 27 550 28.3Q538 23 525 15.7Q513 13 500 11.9Q488 12 475 13.4Q463 14 450 11.9Q438 14 425 18.5Q413 21 400 20.7Q388 16 375 11.7Q363 12 350 11.8Q338 11 325 11.3Q313 12 300 12.2Q288 15 275 21.8Q263 18 250 14.7Q238 13 225 12Q213 10 200 11.9Q188 12 175 12.7Q163 12 150 13.8Q138 16 125 22.1Q113 20 100 14.2Q88 14 75 12.4Q63 13 50 16.3Q38 18 25 21Q13 18 0 11.6Z"
          fill="url(#blood-band)"
        />
      </svg>
      {SPATTERS.map(([x, y, s]) => (
        <i key={x} className="intro__spat" style={{ ['--x' as string]: `${x}%`, ['--y' as string]: y, ['--s' as string]: s }} />
      ))}
      {DRIPS.map((d) => (
        <div
          key={d.x}
          className="intro__drip"
          data-flip={d.flip || undefined}
          style={{
            ['--x' as string]: `${d.x}%`,
            ['--x-p' as string]: `${d.xP ?? d.x}%`,
            ['--len' as string]: d.len,
            ['--len-p' as string]: d.lenP,
            ['--w' as string]: d.w,
            ['--ds' as string]: d.ds ?? 1,
          }}
        >
          <svg className="intro__drip-run" viewBox="0 0 20 100" preserveAspectRatio="none" aria-hidden="true">
            <path d={RUNS[d.v]} fill="url(#blood-run)" filter="url(#blood-tex)" />
            <ellipse cx="8.6" cy={d.v === 2 ? 84 : 88} rx="1.1" ry="2.6" fill="#e8b0a8" opacity="0.22" filter="url(#blood-soft)" />
          </svg>
          {!d.dry && (
            <div className="intro__drip-end">
              <Drop className="intro__drip-drop" />
              {d.fall && <Drop className="intro__drip-fall" />}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

const POSTER_SRC = '/intro-open-poster.webp';
const VIDEO_SRC = '/intro-open.mp4';

type Phase = 'idle' | 'playing' | 'handoff' | 'leaving';

interface IntroProps {
  /** Mount the app under the intro (the handoff starts). */
  onEnter: () => void;
  /** The intro is finished: remove it. */
  onDone: () => void;
}

/** Run `fn` once the frame now on screen has been painted. */
function afterPaint(fn: () => void) {
  requestAnimationFrame(() => requestAnimationFrame(fn));
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Stable per-speck placement/timing, computed once. Pure CSS vars consumed by
 *  the .intro__speck animation; deterministic spread so it never clumps. */
const SPECKS = Array.from({ length: SPECK_COUNT }, (_, i) => ({
  left: `${(i * 97) % 100}%`,
  delay: `${(i * 1.7) % 12}s`,
  dur: `${18 + ((i * 5) % 12)}s`,
  size: `${2 + (i % 3)}px`,
}));

export function Intro({ onEnter, onDone }: IntroProps) {
  const [phase, setPhase] = useState<Phase>('idle');
  // The creep starts one frame after mount so its 25 s transitions run (and
  // never under reduced motion, where every transition is instant).
  const [creep, setCreep] = useState(false);
  // The video stays hidden (the identical poster shows) until it really plays.
  const [videoShown, setVideoShown] = useState(false);
  // Optional sound toggle — OFF by default and inert: no audio asset is wired
  // (no clearly-free clip was sourced), and the video has no audio track.
  const [sound, setSound] = useState(false);

  const rootRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const watchdog = useRef<ReturnType<typeof setInterval> | null>(null);
  const shown = useRef(false);
  const entered = useRef(false);
  const finished = useRef(false);
  // Latest props, so timers and animation callbacks never call a stale one.
  const props = useRef({ onEnter, onDone });
  props.current = { onEnter, onDone };

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (watchdog.current) clearInterval(watchdog.current);
    watchdog.current = null;
  };

  /** After 'playing': if currentTime stops moving for STALL_MS, go in with the fade. */
  const watchForStall = () => {
    const v = videoRef.current;
    if (!v || watchdog.current) return;
    let last = v.currentTime;
    let still = 0;
    watchdog.current = setInterval(() => {
      if (entered.current || v.ended) return;
      if (v.currentTime !== last) {
        last = v.currentTime;
        still = 0;
        return;
      }
      still += STALL_POLL_MS;
      if (still >= STALL_MS) enter(false);
    }, STALL_POLL_MS);
  };

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const raf = requestAnimationFrame(() => setCreep(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => clearTimers, []);

  function finish() {
    if (finished.current) return;
    finished.current = true;
    clearTimers();
    props.current.onDone();
  }

  /** Into the app: over the video's last frame if it showed, else a fade. */
  function enter(withFrame: boolean) {
    if (entered.current) return;
    entered.current = true;
    clearTimers();
    setPhase(withFrame && shown.current ? 'handoff' : 'leaving');
    props.current.onEnter();
  }

  function open() {
    if (phase !== 'idle') return;
    if (prefersReducedMotion()) {
      entered.current = true;
      props.current.onEnter();
      finish();
      return;
    }
    setCreep(false);
    setPhase('playing');
    later(() => enter(false), START_TIMEOUT_MS);
    const v = videoRef.current;
    if (!v) return enter(false);
    try {
      v.defaultPlaybackRate = PLAYBACK_RATE;
      v.playbackRate = PLAYBACK_RATE;
      // Inside the click (a user gesture) and muted: allowed to start.
      const p = v.play() as Promise<void> | undefined;
      if (p && typeof p.catch === 'function') p.catch(() => enter(false));
    } catch {
      enter(false);
    }
  }

  function onPlaying() {
    if (entered.current) return;
    shown.current = true;
    setVideoShown(true);
    // Started: drop the start timeout, keep a hard cap.
    clearTimers();
    later(() => enter(true), HARD_CAP_MS);
    watchForStall();
  }

  /**
   * Skip: jump to the last frame (the open book) and hand off from it. If that
   * frame is not on screen within SKIP_SEEK_MS (the end is not buffered), go in
   * with the plain cross-fade instead: Skip never waits on the network.
   */
  function skip() {
    const v = videoRef.current;
    if (!v || entered.current) return;
    v.pause();
    if (!(Number.isFinite(v.duration) && v.duration > 0)) return enter(false);
    v.addEventListener('seeked', () => afterPaint(() => enter(true)), { once: true });
    v.currentTime = Math.max(0, v.duration - 0.05);
    later(() => enter(false), SKIP_SEEK_MS);
  }

  // The handoff and the fade, once the app is mounted underneath.
  useEffect(() => {
    if (phase === 'leaving') {
      const t = setTimeout(finish, FADE_MS);
      return () => clearTimeout(t);
    }
    if (phase !== 'handoff') return;
    let anim: Animation | null = null;
    // Two frames: the app has laid out, and the frozen frame has painted.
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        anim = shrinkOntoBook(videoRef.current, rootRef.current);
        if (anim) anim.onfinish = finish;
        else setPhase('leaving');
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
    // finish only touches refs; the effect must run once per phase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const idle = phase === 'idle';

  return (
    <section
      ref={rootRef}
      className="intro"
      data-phase={phase}
      data-creep={creep ? 'on' : 'off'}
      data-video={videoShown ? 'shown' : 'hidden'}
      aria-label="My Horror Diary — opening"
    >
      <img className="intro__poster" src={POSTER_SRC} alt="" aria-hidden="true" decoding="async" draggable={false} />

      <div className="intro__sun" aria-hidden="true" />
      <div className="intro__tint" aria-hidden="true" />
      <div className="intro__vignette" aria-hidden="true" />
      <BloodDrips />
      <div className="intro__flicker" aria-hidden="true" />

      <div className="intro__dust" aria-hidden="true">
        {SPECKS.map((s, i) => (
          <span
            key={i}
            className="intro__speck"
            style={{
              left: s.left,
              width: s.size,
              height: s.size,
              ['--dust-delay' as string]: s.delay,
              ['--dust-dur' as string]: s.dur,
            }}
          />
        ))}
      </div>

      {/* The opening: muted, inline, no controls. Hidden until it plays. */}
      <video
        ref={videoRef}
        className="intro__video"
        src={VIDEO_SRC}
        poster={POSTER_SRC}
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        tabIndex={-1}
        onPlaying={onPlaying}
        onEnded={() => enter(true)}
        onError={() => {
          if (phase !== 'idle') enter(false);
        }}
      />

      {/* Optional sound toggle, OFF by default and inert (no audio wired). */}
      {phase === 'idle' && (
        <button type="button" className="intro__sound" aria-pressed={sound} onClick={() => setSound((s) => !s)}>
          {sound ? 'Sound: on' : 'Sound: off'}
        </button>
      )}

      {/* The title screen (brief 02e item 2): the lockup over the wall, the
          gilded plate under MY DIARY and the three steps. They stay mounted
          while the video starts so they can fade with the button (intro.css);
          from the click on they are hidden from the a11y tree and inert. */}
      {(phase === 'idle' || phase === 'playing') && (
        <>
          <div className="intro__shade" aria-hidden="true" />
          <div className="intro__lockup" aria-hidden={idle ? undefined : true}>
            <h1 className="intro__title">My Horror Diary</h1>
            <p className="intro__promise">
              Write your school day.{' '}
              <br />
              Six characters turn it into a horror story.
            </p>
          </div>
          <div className="intro__cta" aria-hidden={idle ? undefined : true}>
            <button type="button" className="intro__btn" onClick={open} disabled={!idle} tabIndex={idle ? undefined : -1}>
              Enter here
            </button>
            <ol className="intro__steps">
              <li>Write your day</li>
              <li>Pick how scary</li>
              <li>The diary writes back</li>
            </ol>
          </div>
        </>
      )}

      {phase === 'playing' && (
        <button type="button" className="intro__skip" onClick={skip}>
          Skip
        </button>
      )}
    </section>
  );
}

/**
 * Shrink the video's frozen last frame from full screen onto the app's book
 * picture (`.diary__photo`) and fade it out. The video box is the viewport with
 * `object-fit: cover`, so its picture is a 16:9 rect V inside it; the book
 * picture is a 16:9 rect P. Scale by P.w / V.w about the box origin and move V
 * onto P. A clip-path trims everything outside the book box (the phone crop).
 * Returns null when it cannot run (no book, no Web Animations): the caller
 * falls back to the plain fade.
 */
function shrinkOntoBook(video: HTMLVideoElement | null, root: HTMLElement | null): Animation | null {
  const photo = document.querySelector<HTMLElement>('.region-story .diary__photo');
  const book = photo?.closest<HTMLElement>('.diary__book');
  if (!video || !root || !photo || !book || typeof video.animate !== 'function') return null;

  const vw = video.clientWidth;
  const vh = video.clientHeight;
  const aw = video.videoWidth || 16;
  const ah = video.videoHeight || 9;
  if (!vw || !vh) return null;
  // The picture inside the video box (object-fit: cover; x from --frame-x).
  const k0 = Math.max(vw / aw, vh / ah);
  const fx = parseFloat(getComputedStyle(root).getPropertyValue('--frame-x'));
  const V = { w: aw * k0, h: ah * k0 };
  const vx = (vw - V.w) * (Number.isFinite(fx) ? fx : 0.5);
  const vy = (vh - V.h) * 0.5;

  const P = photo.getBoundingClientRect();
  const B = book.getBoundingClientRect();
  if (!P.width || !B.width) return null;
  const k = P.width / V.w;
  const tx = P.left - k * vx;
  const ty = P.top - k * vy;
  // The book box in the video's own (untransformed) coordinates.
  const clip = `inset(${(B.top - ty) / k}px ${vw - (B.right - tx) / k}px ${vh - (B.bottom - ty) / k}px ${(B.left - tx) / k}px)`;

  return video.animate(
    [
      { transform: 'translate(0px, 0px) scale(1)', clipPath: 'inset(0px 0px 0px 0px)', opacity: 1 },
      { opacity: 1, offset: 0.45 },
      { transform: `translate(${tx}px, ${ty}px) scale(${k})`, clipPath: clip, opacity: 0 },
    ],
    { duration: HANDOFF_MS, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', fill: 'forwards' },
  );
}

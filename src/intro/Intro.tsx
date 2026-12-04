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
 * The blood drips (brief 09 item 2), running DOWN from the top edge. Each run
 * sits at x% across, is `len`% of the screen tall on a landscape screen and
 * `lenP`% on a portrait one, and `w` times the base width. Runs over the title
 * lockup (the left half, or the whole width in portrait) and near the Sound
 * button stay short, so no blood crosses the text; the Enter plate sits at
 * ~65% down, below the longest run (40%). The `fall` run drops a bead.
 */
const DRIPS: { x: number; len: number; lenP: number; w: number; fall?: boolean }[] = [
  { x: 4, len: 4.5, lenP: 4, w: 0.9 },
  { x: 15, len: 2.6, lenP: 2.4, w: 0.7 },
  { x: 29, len: 3.8, lenP: 3, w: 0.85 },
  { x: 43, len: 3, lenP: 2.4, w: 0.7 },
  { x: 58, len: 21, lenP: 3.2, w: 1 },
  { x: 67, len: 40, lenP: 5, w: 1.25, fall: true },
  { x: 76, len: 13, lenP: 2.6, w: 0.85 },
  { x: 84, len: 28, lenP: 4.5, w: 1.05 },
];

/** One blood drop: a rounded, heavier bead with a glint. */
function Drop({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 20 24" aria-hidden="true">
      <path d="M10 0C6 6 1 11 1 15.5a9 8.5 0 0 0 18 0C19 11 14 6 10 0Z" fill="url(#blood-drop)" />
      <ellipse cx="6.6" cy="15" rx="1.6" ry="3" fill="#ffb4b4" opacity="0.35" />
    </svg>
  );
}

/** The blood layer: a band along the top edge joining the runs. Decorative. */
function BloodDrips() {
  return (
    <div className="intro__seep" aria-hidden="true">
      <svg className="intro__blood-defs" width="0" height="0" aria-hidden="true">
        <defs>
          {/* Across a run: a darker rim at each edge, deep arterial red inside. */}
          <linearGradient id="blood-run" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#2e0103" />
            <stop offset="0.22" stopColor="#5c0306" />
            <stop offset="0.55" stopColor="#7d0b0f" />
            <stop offset="0.82" stopColor="#5c0306" />
            <stop offset="1" stopColor="#2e0103" />
          </linearGradient>
          <radialGradient id="blood-drop" cx="0.42" cy="0.62" r="0.62">
            <stop offset="0" stopColor="#8a0f12" />
            <stop offset="0.6" stopColor="#5c0306" />
            <stop offset="1" stopColor="#2e0103" />
          </radialGradient>
          <linearGradient id="blood-band" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#3a0204" />
            <stop offset="1" stopColor="#6a070b" />
          </linearGradient>
        </defs>
      </svg>
      <svg className="intro__blood-band" viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M0 0H1000V14C980 18 960 13 935 16C905 20 885 12 860 19C845 23 835 26 820 22C800 17 785 24 760 21C740 18 725 28 700 25C680 23 670 31 650 27C625 22 610 26 585 20C560 15 540 22 515 17C490 13 470 18 440 14C410 11 390 16 360 12C330 9 305 14 275 11C245 8 225 13 195 10C165 8 140 12 110 9C80 7 50 11 25 8C15 7 5 9 0 8Z"
          fill="url(#blood-band)"
        />
        <path d="M0 4C200 6 420 3 640 7S900 5 1000 6" fill="none" stroke="#ff9c9c" strokeOpacity="0.22" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      </svg>
      {DRIPS.map((d) => (
        <div
          key={d.x}
          className="intro__drip"
          style={{ ['--x' as string]: `${d.x}%`, ['--len' as string]: d.len, ['--len-p' as string]: d.lenP, ['--w' as string]: d.w }}
        >
          <svg className="intro__drip-run" viewBox="0 0 20 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 0H20C19 30 17 62 15.5 86L15 100H5L4.5 86C3 62 1 30 0 0Z" fill="url(#blood-run)" />
            <path d="M6 2C5.2 30 6.4 60 7.2 96" fill="none" stroke="#ffb4b4" strokeOpacity="0.4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="intro__drip-end">
            <Drop className="intro__drip-drop" />
            {d.fall && <Drop className="intro__drip-fall" />}
          </div>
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
            <p className="intro__promise">Write your school day. Six characters turn it into a horror story.</p>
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

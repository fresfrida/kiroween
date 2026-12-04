import { afterEach, describe, expect, it } from 'vitest';
import { RELOAD_KEY, RELOAD_WINDOW_MS, claimUpdateReload, readVisitorState, shouldReloadForUpdate, visitorIsIdle } from './reloadGuard';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

/** A page: the intro, or the app with a book status and an entry box. */
function page({ intro = false, phase = 'idle', status, draft }: { intro?: boolean; phase?: string; status?: string; draft?: string }) {
  document.body.innerHTML = `
    ${intro ? `<section class="intro" data-phase="${phase}"></section>` : ''}
    ${status ? `<div class="reading-view" data-status="${status}"></div>` : ''}
    ${draft !== undefined ? '<textarea id="entry"></textarea>' : ''}`;
  const entry = document.querySelector<HTMLTextAreaElement>('#entry');
  if (entry) entry.value = draft ?? '';
  return document;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('an update reload never costs the visitor their work', () => {
  it('reloads on the idle title screen (before "Enter here")', () => {
    expect(shouldReloadForUpdate(page({ intro: true, phase: 'idle' }), memory(), 1)).toBe(true);
  });

  it.each(['playing', 'handoff', 'leaving'])('does NOT reload while the intro is %s (brief 09: never cut the video)', (phase) => {
    const store = memory();
    expect(shouldReloadForUpdate(page({ intro: true, phase }), store, 1)).toBe(false);
    expect(store.m.has(RELOAD_KEY)).toBe(false);
  });

  it('does NOT reload during the hand-off even though the app is mounted under it', () => {
    expect(shouldReloadForUpdate(page({ intro: true, phase: 'handoff', status: 'empty', draft: '' }), memory(), 1)).toBe(false);
  });

  it('reloads on an empty app (nothing typed, no story)', () => {
    expect(shouldReloadForUpdate(page({ status: 'empty', draft: '' }), memory(), 1)).toBe(true);
  });

  it('does NOT reload when a draft is typed', () => {
    const store = memory();
    expect(shouldReloadForUpdate(page({ status: 'empty', draft: 'Dear diary, today' }), store, 1)).toBe(false);
    // and it does not use up the one reload either
    expect(store.m.has(RELOAD_KEY)).toBe(false);
  });

  it.each(['loading', 'bank-loading', 'playing'])('does NOT reload while a story is %s', (status) => {
    expect(shouldReloadForUpdate(page({ status, draft: '' }), memory(), 1)).toBe(false);
  });

  it('does NOT reload after an error that kept the visitor’s entry', () => {
    expect(shouldReloadForUpdate(page({ status: 'error', draft: 'my day' }), memory(), 1)).toBe(false);
  });

  it('reads an idle intro with the app under it by the app’s state', () => {
    expect(readVisitorState(page({ intro: true, status: 'empty', draft: '' })).onIntro).toBe(false);
    expect(visitorIsIdle({ onIntro: false, introBusy: false, draft: '   ', story: 'empty' })).toBe(true);
  });
});

describe('claimUpdateReload (the update-reload loop guard)', () => {
  it('lets the first update reload happen and remembers when', () => {
    const s = memory();
    expect(claimUpdateReload(s, 1_000)).toBe(true);
    expect(s.m.get(RELOAD_KEY)).toBe('1000');
  });

  it('refuses a second reload within the window (no loop)', () => {
    const s = memory();
    claimUpdateReload(s, 1_000);
    expect(claimUpdateReload(s, 1_000 + RELOAD_WINDOW_MS - 1)).toBe(false);
  });

  it('allows a later update (a new deploy after the window)', () => {
    const s = memory();
    claimUpdateReload(s, 1_000);
    expect(claimUpdateReload(s, 1_000 + RELOAD_WINDOW_MS)).toBe(true);
  });
});

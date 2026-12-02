import { describe, expect, it } from 'vitest';
import { isOriginAllowed, parseAllowedOrigins, checkRequestOrigin } from './originGuard';

describe('parseAllowedOrigins', () => {
  it('splits, normalises and drops blanks', () => {
    expect(parseAllowedOrigins('https://a.com, https://b.com')).toEqual([
      'https://a.com',
      'https://b.com',
    ]);
    expect(parseAllowedOrigins(undefined)).toEqual([]);
    expect(parseAllowedOrigins('')).toEqual([]);
  });
});

describe('isOriginAllowed', () => {
  it('allows a same-origin request (Origin host equals Host)', () => {
    expect(
      isOriginAllowed({ origin: 'https://diary.vercel.app', host: 'diary.vercel.app', allowed: [] }),
    ).toBe(true);
  });

  it('allows a request with no Origin and no Referer', () => {
    expect(isOriginAllowed({ host: 'diary.vercel.app', allowed: [] })).toBe(true);
  });

  it('rejects a foreign Origin that is not allowlisted', () => {
    expect(
      isOriginAllowed({ origin: 'https://evil.example', host: 'diary.vercel.app', allowed: [] }),
    ).toBe(false);
  });

  it('allows a foreign Origin only when it is on the allowlist', () => {
    expect(
      isOriginAllowed({
        origin: 'https://partner.com',
        host: 'diary.vercel.app',
        allowed: ['https://partner.com'],
      }),
    ).toBe(true);
  });

  it('falls back to Referer when Origin is absent', () => {
    expect(
      isOriginAllowed({ referer: 'https://evil.example/page', host: 'diary.vercel.app', allowed: [] }),
    ).toBe(false);
    expect(
      isOriginAllowed({
        referer: 'https://diary.vercel.app/',
        host: 'diary.vercel.app',
        allowed: [],
      }),
    ).toBe(true);
  });
});

describe('checkRequestOrigin', () => {
  it('reads headers + env and allows same-origin', () => {
    expect(
      checkRequestOrigin(
        { origin: 'https://diary.vercel.app', host: 'diary.vercel.app' },
        undefined,
      ),
    ).toBe(true);
  });

  it('403s a foreign origin not in ALLOWED_ORIGINS', () => {
    expect(
      checkRequestOrigin({ origin: 'https://evil.example', host: 'diary.vercel.app' }, ''),
    ).toBe(false);
  });
});

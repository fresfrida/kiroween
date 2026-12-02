import { describe, expect, it } from 'vitest';
import { createRateLimiter, clientIp } from './rateLimit';

describe('createRateLimiter', () => {
  it('allows requests up to the limit, then 429s the next one', () => {
    const limiter = createRateLimiter(3);
    const now = 1_000_000;
    expect(limiter.allow('1.2.3.4', now)).toBe(true);
    expect(limiter.allow('1.2.3.4', now)).toBe(true);
    expect(limiter.allow('1.2.3.4', now)).toBe(true);
    // Fourth within the same window is refused.
    expect(limiter.allow('1.2.3.4', now)).toBe(false);
  });

  it('keeps separate budgets per IP', () => {
    const limiter = createRateLimiter(1);
    const now = 2_000_000;
    expect(limiter.allow('a', now)).toBe(true);
    expect(limiter.allow('a', now)).toBe(false);
    // A different IP still has its own full budget.
    expect(limiter.allow('b', now)).toBe(true);
  });

  it('refills after the window rolls over', () => {
    const limiter = createRateLimiter(1);
    const start = 3_000_000;
    expect(limiter.allow('x', start)).toBe(true);
    expect(limiter.allow('x', start + 59_000)).toBe(false); // still inside window
    expect(limiter.allow('x', start + 60_001)).toBe(true); // new window
  });
});

describe('clientIp', () => {
  it('takes the first hop of x-forwarded-for', () => {
    expect(clientIp({ 'x-forwarded-for': '9.9.9.9, 10.0.0.1, 10.0.0.2' })).toBe('9.9.9.9');
  });

  it('handles an array-valued header', () => {
    expect(clientIp({ 'x-forwarded-for': ['5.5.5.5, 6.6.6.6'] })).toBe('5.5.5.5');
  });

  it('falls back to x-real-ip, then empty', () => {
    expect(clientIp({ 'x-real-ip': '7.7.7.7' })).toBe('7.7.7.7');
    expect(clientIp({})).toBe('');
  });
});

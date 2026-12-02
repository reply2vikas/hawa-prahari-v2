import { describe, expect, it } from 'vitest';
import { TtlCache } from './cache';
import { createRateLimiter } from './rateLimit';

describe('TtlCache', () => {
  it('expires entries and evicts the oldest when full', () => {
    let now = 0;
    const cache = new TtlCache<number>(100, 2, () => now);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('c')).toBe(3);
    now = 200;
    expect(cache.get('c')).toBeUndefined();
  });
});

describe('rate limiter', () => {
  it('allows the limit per window, then resets', () => {
    let now = 0;
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000, now: () => now });
    expect([limiter.allow('x'), limiter.allow('x'), limiter.allow('x')]).toEqual([
      true,
      true,
      false,
    ]);
    expect(limiter.allow('y')).toBe(true);
    now = 1000;
    expect(limiter.allow('x')).toBe(true);
  });
});

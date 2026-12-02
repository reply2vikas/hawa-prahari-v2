import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { clamp, fitDuration, LIMITS, maxDurationFrom, wholeNumber } from './limits';

describe('limits', () => {
  it('clamps, and treats non-numbers as the minimum', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(Number.NaN, 2, 3)).toBe(2);
  });

  it('parses form text as a bounded whole number', () => {
    expect(wholeNumber('12.6', { min: 0, max: 100 })).toBe(13);
    expect(wholeNumber('', { min: 10, max: 100 })).toBe(10);
    expect(wholeNumber('99999', LIMITS.roomVolumeM3)).toBe(LIMITS.roomVolumeM3.max);
  });

  it('never lets an activity run past midnight', () => {
    expect(maxDurationFrom(23)).toBe(60);
    expect(maxDurationFrom(6)).toBe(LIMITS.durationMin.max);
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 23 }), fc.integer({ min: 0, max: 2000 }), (h, d) => {
        const fitted = fitDuration(h, d);
        return h * 60 + fitted <= 24 * 60 && fitted >= LIMITS.durationMin.min;
      }),
    );
  });
});

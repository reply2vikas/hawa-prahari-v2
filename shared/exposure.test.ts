import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { inhalationRate, inhaledMassOverHours, inhaledMassUg } from './exposure.js';

describe('inhalationRate (EPA EFH Table 6-2)', () => {
  it.each([
    [0, 'sleep', 3.0e-3],
    [6, 'moderate', 2.2e-2],
    [35, 'sedentary', 4.3e-3],
    [68, 'high', 4.7e-2],
    [95, 'light', 1.2e-2],
  ] as const)('age %d, %s → %f m³/min', (age, intensity, expected) => {
    expect(inhalationRate(age, intensity)).toBe(expected);
  });

  it('raises the rate with intensity for every age (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), (age) => {
        expect(inhalationRate(age, 'sedentary')).toBeLessThan(inhalationRate(age, 'light'));
        expect(inhalationRate(age, 'light')).toBeLessThan(inhalationRate(age, 'moderate'));
        expect(inhalationRate(age, 'moderate')).toBeLessThan(inhalationRate(age, 'high'));
      }),
    );
  });
});

describe('inhaledMassUg', () => {
  it('multiplies concentration, rate and minutes', () => {
    expect(inhaledMassUg(100, 0.02, 30)).toBeCloseTo(60);
  });

  it('is zero for zero time or clean air', () => {
    expect(inhaledMassUg(100, 0.02, 0)).toBe(0);
    expect(inhaledMassUg(0, 0.02, 60)).toBe(0);
  });

  it('is additive over time (property)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1000, noNaN: true }),
        fc.integer({ min: 0, max: 300 }),
        fc.integer({ min: 0, max: 300 }),
        (c, a, b) => {
          const whole = inhaledMassUg(c, 0.01, a + b);
          expect(whole).toBeCloseTo(inhaledMassUg(c, 0.01, a) + inhaledMassUg(c, 0.01, b), 6);
        },
      ),
    );
  });
});

describe('inhaledMassOverHours', () => {
  it('splits an activity across hour boundaries', () => {
    const hourly = [10, 20, 30];
    expect(inhaledMassOverHours(hourly, { startHour: 0, minutes: 90 }, 1)).toBe(10 * 60 + 20 * 30);
  });

  it('does not cost minutes past the supplied day (callers fit durations first)', () => {
    expect(inhaledMassOverHours([10], { startHour: 0, minutes: 180 }, 1)).toBe(600);
  });
});

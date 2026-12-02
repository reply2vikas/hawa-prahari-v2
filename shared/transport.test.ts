import { describe, expect, it } from 'vitest';
import { compareModes, monthlyCo2Kg, monthlyKm } from './transport.js';

describe('transport', () => {
  it('counts round trips over an average month', () => {
    expect(monthlyKm({ mode: 'car', oneWayKm: 10, daysPerWeek: 5 })).toBeCloseTo(
      10 * 2 * 5 * (52 / 12),
    );
  });

  it('uses TERI factors for monthly CO2', () => {
    expect(monthlyCo2Kg({ mode: 'car', oneWayKm: 10, daysPerWeek: 5 })).toBeCloseTo(
      (433.33 * 87.73) / 1000,
      1,
    );
  });

  it('a swap to the same factor saves nothing; walking saves the whole baseline', () => {
    const swaps = compareModes({ mode: 'car', oneWayKm: 12, daysPerWeek: 5 });
    const walk = swaps.find((s) => s.mode === 'walk');
    expect(walk?.savedKg).toBeCloseTo(monthlyCo2Kg({ mode: 'car', oneWayKm: 12, daysPerWeek: 5 }));
    expect(swaps.map((s) => s.mode)).not.toContain('car');
  });

  it('sorts swaps from biggest saving to smallest', () => {
    const saved = compareModes({ mode: 'bus', oneWayKm: 8, daysPerWeek: 5 }).map((s) => s.savedKg);
    expect(saved).toEqual([...saved].sort((a, b) => b - a));
  });

  it('ignores negative inputs', () => {
    expect(monthlyKm({ mode: 'car', oneWayKm: -3, daysPerWeek: 5 })).toBe(0);
  });
});

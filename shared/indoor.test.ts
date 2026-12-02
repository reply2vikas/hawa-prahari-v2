import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROOM } from './assumptions.js';
import {
  OUTDOOR_CO2_PPM,
  relax,
  relaxMean,
  simulateDay,
  stepHour,
  type HourInput,
} from './indoor.js';

const quietHour: HourInput = {
  outdoorPm25: 200,
  windowOpen: false,
  purifierOn: false,
  sourceUgPerH: 0,
  occupants: 0,
  co2PerPersonLs: 0.004,
};

describe('relax', () => {
  it('approaches the steady state u/λ', () => {
    expect(relax(0, { u: 10, lambda: 2 }, 50)).toBeCloseTo(5);
  });

  it('grows linearly when nothing removes the pollutant (λ = 0)', () => {
    expect(relax(3, { u: 4, lambda: 0 }, 2)).toBe(11);
    expect(relaxMean(3, { u: 4, lambda: 0 }, 2)).toBe(7);
  });

  it('mean over the step lies between start and end (property)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1000, noNaN: true }),
        fc.double({ min: 0, max: 5000, noNaN: true }),
        fc.double({ min: 0.01, max: 20, noNaN: true }),
        (c0, u, lambda) => {
          const end = relax(c0, { u, lambda }, 1);
          const m = relaxMean(c0, { u, lambda }, 1);
          expect(m).toBeGreaterThanOrEqual(Math.min(c0, end) - 1e-9);
          expect(m).toBeLessThanOrEqual(Math.max(c0, end) + 1e-9);
        },
      ),
    );
  });
});

describe('stepHour', () => {
  it('keeps indoor PM2.5 below outdoor with no indoor source', () => {
    const day = simulateDay(
      DEFAULT_ROOM,
      { pm25: 0, co2: OUTDOOR_CO2_PPM },
      Array(48).fill(quietHour),
    );
    expect(day.at(-1)?.pm25).toBeLessThan(200);
    expect(day.at(-1)?.pm25).toBeGreaterThan(0);
  });

  it('a purifier never raises indoor PM2.5 (property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 600 }),
        fc.double({ min: 0, max: 500, noNaN: true }),
        (cadr, start) => {
          const room = { ...DEFAULT_ROOM, purifierCadr: cadr };
          const off = stepHour(room, { pm25: start, co2: 600 }, quietHour).end.pm25;
          const on = stepHour(room, { pm25: start, co2: 600 }, { ...quietHour, purifierOn: true })
            .end.pm25;
          expect(on).toBeLessThanOrEqual(off + 1e-9);
        },
      ),
    );
  });

  it('opening a window lets more outdoor PM2.5 in when outdoor air is dirtier', () => {
    const shut = stepHour(DEFAULT_ROOM, { pm25: 20, co2: 800 }, quietHour).end.pm25;
    const open = stepHour(DEFAULT_ROOM, { pm25: 20, co2: 800 }, { ...quietHour, windowOpen: true })
      .end.pm25;
    expect(open).toBeGreaterThan(shut);
  });

  it('opening a window lowers CO2 that people have built up', () => {
    const people = { ...quietHour, occupants: 3 };
    const shut = stepHour(DEFAULT_ROOM, { pm25: 20, co2: 1500 }, people).end.co2;
    const open = stepHour(DEFAULT_ROOM, { pm25: 20, co2: 1500 }, { ...people, windowOpen: true })
      .end.co2;
    expect(open).toBeLessThan(shut);
  });

  it('an indoor source raises indoor PM2.5', () => {
    const clean = stepHour(DEFAULT_ROOM, { pm25: 20, co2: 600 }, quietHour).end.pm25;
    const smoky = stepHour(
      DEFAULT_ROOM,
      { pm25: 20, co2: 600 },
      { ...quietHour, sourceUgPerH: 40_000 },
    ).end.pm25;
    expect(smoky).toBeGreaterThan(clean);
  });

  it('never produces negative concentrations (property)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1000, noNaN: true }),
        fc.double({ min: 0, max: 100_000, noNaN: true }),
        fc.boolean(),
        (outdoor, source, open) => {
          const s = stepHour(
            DEFAULT_ROOM,
            { pm25: 0, co2: OUTDOOR_CO2_PPM },
            { ...quietHour, outdoorPm25: outdoor, sourceUgPerH: source, windowOpen: open },
          );
          expect(s.end.pm25).toBeGreaterThanOrEqual(0);
          expect(s.end.co2).toBeGreaterThanOrEqual(OUTDOOR_CO2_PPM - 1e-9);
        },
      ),
    );
  });
});

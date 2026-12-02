import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { indicativeIndex, subIndex } from './naqi.js';

describe('subIndex', () => {
  it.each([
    [0, 0, 'Good'],
    [30, 50, 'Good'],
    [60, 100, 'Satisfactory'],
    [90, 200, 'Moderate'],
    [120, 300, 'Poor'],
    [250, 400, 'Very Poor'],
    [251, 401, 'Severe'],
  ])('maps PM2.5 %d µg/m³ to index %d (%s) at CPCB band edges', (c, index, category) => {
    expect(subIndex('pm25', c)).toMatchObject({ index, category });
  });

  it.each([
    ['pm25', 31, 51],
    ['pm25', 61, 101],
    ['pm25', 91, 201],
    ['pm25', 121, 301],
    ['pm25', 251, 401],
    ['pm10', 51, 51],
    ['pm10', 101, 101],
    ['no2', 41, 51],
    ['o3', 51, 51],
    ['so2', 41, 51],
    ['co', 1.1, 51],
    ['co', 2.1, 101],
    ['co', 10.1, 201],
    ['co', 17.1, 301],
    ['co', 34.1, 401],
  ] as const)(
    'maps %s concentration %s to the first index in its CPCB band',
    (pollutant, c, index) => {
      expect(subIndex(pollutant, c).index).toBe(index);
    },
  );

  it('normalises concentrations to CPCB table precision before band selection', () => {
    expect(subIndex('pm25', 30.49).index).toBe(50);
    expect(subIndex('pm25', 30.5).index).toBe(51);
    expect(subIndex('co', 1.04).index).toBe(50);
    expect(subIndex('co', 1.05).index).toBe(51);
    expect(subIndex('co', 2.05).index).toBe(101);
    expect(subIndex('co', 34.05).index).toBe(401);
  });

  it('caps the index at 500 far above the Severe threshold', () => {
    expect(subIndex('pm25', 5000).index).toBe(500);
    expect(subIndex('co', 100).category).toBe('Severe');
  });

  it('treats negative concentrations as zero', () => {
    expect(subIndex('no2', -5).index).toBe(0);
  });

  it('is monotonic in concentration for every pollutant (property)', () => {
    const pollutants = ['pm25', 'pm10', 'no2', 'o3', 'so2', 'co'] as const;
    fc.assert(
      fc.property(
        fc.constantFrom(...pollutants),
        fc.double({ min: 0, max: 2000, noNaN: true }),
        fc.double({ min: 0, max: 2000, noNaN: true }),
        (p, a, b) => {
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          expect(subIndex(p, lo).index).toBeLessThanOrEqual(subIndex(p, hi).index);
        },
      ),
    );
  });
});

describe('indicativeIndex', () => {
  it('needs PM2.5 or PM10', () => {
    expect(indicativeIndex({ no2: 50 })).toBeNull();
  });

  it('takes the highest sub-index and never claims to be official', () => {
    const result = indicativeIndex({ pm25: 95, pm10: 120, no2: 30 });
    expect(result).toMatchObject({ dominant: 'pm25', category: 'Poor', official: false });
    expect(result?.subIndices).toHaveLength(3);
  });
});

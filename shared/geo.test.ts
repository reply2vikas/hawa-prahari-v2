import { describe, expect, it } from 'vitest';
import { distanceKm, inIndia, roundCoord } from './geo.js';
import { freshness, planDay } from './freshness.js';

describe('geo', () => {
  it('measures Delhi to Mumbai at about 1,150 km', () => {
    const d = distanceKm(
      { latitude: 28.6139, longitude: 77.209 },
      { latitude: 19.076, longitude: 72.8777 },
    );
    expect(d).toBeGreaterThan(1100);
    expect(d).toBeLessThan(1200);
  });

  it('rounds coordinates to about one kilometre', () => {
    expect(roundCoord(28.61394)).toBe(28.61);
  });

  it('accepts Indian cities and rejects London', () => {
    expect(inIndia({ latitude: 12.97, longitude: 77.59 })).toBe(true);
    expect(inIndia({ latitude: 51.5, longitude: -0.12 })).toBe(false);
  });
});

describe('freshness', () => {
  const now = Date.parse('2026-11-25T12:00:00Z');
  it.each([
    ['2026-11-25T11:00:00Z', 'fresh'],
    ['2026-11-25T08:00:00Z', 'delayed'],
    ['2026-11-25T01:00:00Z', 'stale'],
    ['2026-11-25T12:04:00Z', 'fresh'], // up to five minutes of future clock skew is tolerated
    ['2026-11-25T12:06:00Z', 'stale'],
    ['2026-11-25T14:00:00Z', 'stale'],
    ['not a date', 'stale'],
  ])('%s → %s', (t, expected) => {
    expect(freshness(t, now)).toBe(expected);
  });
});

describe('planDay', () => {
  const times = Array.from(
    { length: 48 },
    (_, i) => `2026-11-${i < 24 ? 25 : 26}T${String(i % 24).padStart(2, '0')}:00`,
  );
  const values = times.map((_, i) => i);

  it('uses today before 20:00', () => {
    expect(planDay(times, values, '2026-11-25T10:30')?.date).toBe('2026-11-25');
  });

  it('switches to tomorrow from 20:00', () => {
    expect(planDay(times, values, '2026-11-25T21:00')?.values[0]).toBe(24);
  });

  it('returns null when an hour is missing', () => {
    expect(
      planDay(
        times,
        values.map((v) => (v === 5 ? null : v)),
        '2026-11-25T10:00',
      ),
    ).toBeNull();
  });
});

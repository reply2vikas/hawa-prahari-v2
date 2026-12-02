import { describe, expect, it } from 'vitest';
import { istNow, toAirInputs } from './airInputs';
import { airFor, NOW } from './testUtils';

describe('toAirInputs', () => {
  it('uses measured values when a fresh station exists', () => {
    const inputs = toAirInputs(airFor(28.6, 77.2), NOW);
    expect(inputs?.nowKind).toBe('measured');
    expect(inputs?.now.pm25).toBe(245);
    expect(inputs?.pm25Day).toHaveLength(24);
    expect(inputs?.date).toBe('2026-11-25');
  });

  it('falls back to the labelled model estimate', () => {
    const inputs = toAirInputs(airFor(28.6, 77.2, false), NOW);
    expect(inputs).toMatchObject({ nowKind: 'model', now: { pm25: 210, pm10: 320 } });
  });

  it('returns null without a forecast', () => {
    expect(toAirInputs({ ...airFor(28.6, 77.2), model: null }, NOW)).toBeNull();
  });

  it('converts to Indian time', () => {
    expect(istNow(NOW)).toBe('2026-11-25T12:00');
  });
});

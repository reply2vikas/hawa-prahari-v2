import { describe, expect, it } from 'vitest';
import { analyse } from './analyse.js';
import { checkNumberRule } from './format.js';
import { SAMPLES } from './samples.js';

const pm25Day = Array.from({ length: 24 }, (_, h) => (h >= 13 && h <= 16 ? 90 : 260));

describe('analyse', () => {
  const sample = SAMPLES[0]!;
  const result = analyse(sample.household, {
    now: { pm25: 240, pm10: 380 },
    nowKind: 'measured',
    pm25Day,
  });

  it('covers all three areas of the brief', () => {
    const areas = new Set(result.recommendations.map((r) => r.area));
    expect(areas).toEqual(new Set(['routine', 'indoor', 'alternative']));
  });

  it('every template obeys the number rule against the computed facts', () => {
    const ids = new Set(result.facts.map((f) => f.id));
    for (const rec of result.recommendations) {
      expect(checkNumberRule(rec.template.replace(/"[^"]*"/g, ''), ids)).toEqual([]);
    }
  });

  it('marks the household as severe when a child is present on a very poor day', () => {
    expect(result.index?.category).toBe('Very Poor');
    expect(result.precaution).toBe('severe');
  });

  it('labels the live reading as measured and the index as calculated', () => {
    expect(result.facts.find((f) => f.id === 'air.pm25')?.kind).toBe('measured');
    expect(result.facts.find((f) => f.id === 'air.index')?.kind).toBe('calculated');
  });

  it('gives different plans to different households in the same air', () => {
    const other = analyse(SAMPLES[3]!.household, { now: { pm25: 240 }, nowKind: 'model', pm25Day });
    expect(other.recommendations.map((r) => r.id)).not.toEqual(
      result.recommendations.map((r) => r.id),
    );
  });

  it('skips persona notes on a clean day', () => {
    const clean = analyse(sample.household, {
      now: { pm25: 10 },
      nowKind: 'model',
      pm25Day: Array(24).fill(10),
    });
    expect(clean.precaution).toBe('none');
    expect(clean.recommendations.some((r) => r.id.startsWith('persona.'))).toBe(false);
  });

  it('works for every sample household', () => {
    for (const s of SAMPLES) {
      const r = analyse(s.household, { now: { pm25: 150 }, nowKind: 'model', pm25Day });
      expect(r.plans).toHaveLength(s.household.members.length);
      expect(r.window.best.openHour).not.toBeNull();
    }
  });

  it('reports unknown, not clean air, when no PM reading is available', () => {
    const r = analyse(sample.household, { now: {}, nowKind: 'model', pm25Day });
    expect(r.index).toBeNull();
    expect(r.precaution).toBe('unknown');
    expect(r.recommendations.some((rec) => rec.id.startsWith('persona.'))).toBe(false);
  });

  it('handles an empty forecast without invalid hour facts', () => {
    const r = analyse(sample.household, { now: { pm25: 120 }, nowKind: 'model', pm25Day: [] });
    const hourFacts = r.facts.filter((f) => f.unit === 'hour');
    expect(hourFacts.every((f) => Number.isFinite(f.value) && f.value >= 0)).toBe(true);
    expect(r.facts.some((f) => f.id === 'window.bestHour')).toBe(false);
    const ids = new Set(r.facts.map((f) => f.id));
    for (const rec of r.recommendations) {
      expect(checkNumberRule(rec.template.replace(/"[^"]*"/g, ''), ids)).toEqual([]);
    }
  });
});

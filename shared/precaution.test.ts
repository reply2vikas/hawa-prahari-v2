import { describe, expect, it } from 'vitest';
import { householdPrecaution, isSensitive, precautionLevel } from './precaution.js';

describe('precaution levels (Hawa Prahari product rule)', () => {
  it.each([
    [50, false, 'none'],
    [101, false, 'minor'],
    [201, false, 'moderate'],
    [401, false, 'severe'],
    [51, true, 'minor'],
    [101, true, 'moderate'],
    [301, true, 'severe'],
  ] as const)('index %d, sensitive %s → %s', (index, sensitive, level) => {
    expect(precautionLevel(index, sensitive)).toBe(level);
  });

  it('treats children under 12 and adults 60+ as sensitive', () => {
    expect(isSensitive({ age: 11 })).toBe(true);
    expect(isSensitive({ age: 60 })).toBe(true);
    expect(isSensitive({ age: 30 })).toBe(false);
  });

  it('a household with a child moves up a level sooner', () => {
    const adult = { id: 'a', name: 'A', age: 30, persona: 'commuter' as const };
    const child = { id: 'c', name: 'C', age: 5, persona: 'child' as const };
    expect(householdPrecaution(150, [adult])).toBe('minor');
    expect(householdPrecaution(150, [adult, child])).toBe('moderate');
  });

  it('missing data is unknown, never clean air', () => {
    const adult = { id: 'a', name: 'A', age: 30, persona: 'commuter' as const };
    expect(householdPrecaution(null, [adult])).toBe('unknown');
    expect(householdPrecaution(0, [adult])).toBe('none');
  });
});

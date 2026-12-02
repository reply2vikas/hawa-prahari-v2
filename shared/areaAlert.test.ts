import { describe, expect, it } from 'vitest';
import { areaKey, shouldAlert } from './areaAlert.js';

describe('areaKey', () => {
  it('groups nearby points into one ~5 km area', () => {
    expect(areaKey(28.611, 77.209)).toBe(areaKey(28.622, 77.218));
    expect(areaKey(28.61, 77.21)).not.toBe(areaKey(28.7, 77.21));
  });
});

describe('shouldAlert', () => {
  const delhi = areaKey(28.61, 77.21);
  const noida = areaKey(28.54, 77.39);

  it('alerts on the first reading at Minor or above', () => {
    expect(shouldAlert(null, { key: delhi, level: 'minor' })).toBe(true);
    expect(shouldAlert(null, { key: delhi, level: 'none' })).toBe(false);
  });

  it('alerts on entering a new polluted area', () => {
    expect(shouldAlert({ key: delhi, level: 'severe' }, { key: noida, level: 'moderate' })).toBe(
      true,
    );
  });

  it('stays silent in the same area unless the level rises', () => {
    expect(shouldAlert({ key: delhi, level: 'moderate' }, { key: delhi, level: 'moderate' })).toBe(
      false,
    );
    expect(shouldAlert({ key: delhi, level: 'severe' }, { key: delhi, level: 'minor' })).toBe(
      false,
    );
    expect(shouldAlert({ key: delhi, level: 'minor' }, { key: delhi, level: 'severe' })).toBe(true);
  });

  it('never alerts on an unknown reading', () => {
    expect(shouldAlert(null, { key: 'x', level: 'unknown' })).toBe(false);
  });
});

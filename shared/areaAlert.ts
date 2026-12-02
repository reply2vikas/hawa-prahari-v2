import type { PrecautionLevel } from './precaution.js';

const ORDER: Record<PrecautionLevel, number> = {
  unknown: -1,
  none: 0,
  minor: 1,
  moderate: 2,
  severe: 3,
};

/** Area cell of about 5 km, so small movements inside one area never re-trigger an alert. */
export function areaKey(latitude: number, longitude: number): string {
  const cell = (v: number): string => (Math.round(v * 20) / 20).toFixed(2);
  return `${cell(latitude)},${cell(longitude)}`;
}

export interface AreaReading {
  key: string;
  level: PrecautionLevel;
}

/**
 * Alert when the household precaution level is at least Minor and either the user has moved
 * into a new area or the level has gone up. Staying in the same area at the same level is
 * silent, and an `unknown` reading (no data) never alerts.
 */
export function shouldAlert(previous: AreaReading | null, next: AreaReading): boolean {
  if (next.level === 'none' || next.level === 'unknown') return false;
  if (!previous) return true;
  return previous.key !== next.key || ORDER[next.level] > ORDER[previous.level];
}

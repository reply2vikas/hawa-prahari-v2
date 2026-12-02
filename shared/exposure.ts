import type { Intensity } from './types.js';

/**
 * US EPA Exposure Factors Handbook (2011), Table 6-2: mean short-term inhalation rates,
 * males and females combined, in m³/minute. Columns: sleep, sedentary, light, moderate, high.
 * Rows: lower bound of the age band in years.
 */
const EFH_TABLE_6_2: readonly (readonly [
  number,
  readonly [number, number, number, number, number],
])[] = [
  [0, [3.0e-3, 3.1e-3, 7.6e-3, 1.4e-2, 2.6e-2]],
  [1, [4.5e-3, 4.7e-3, 1.2e-2, 2.1e-2, 3.8e-2]],
  [2, [4.6e-3, 4.8e-3, 1.2e-2, 2.1e-2, 3.9e-2]],
  [3, [4.3e-3, 4.5e-3, 1.1e-2, 2.1e-2, 3.7e-2]],
  [6, [4.5e-3, 4.8e-3, 1.1e-2, 2.2e-2, 4.2e-2]],
  [11, [5.0e-3, 5.4e-3, 1.3e-2, 2.5e-2, 4.9e-2]],
  [16, [4.9e-3, 5.3e-3, 1.2e-2, 2.6e-2, 4.9e-2]],
  [21, [4.3e-3, 4.2e-3, 1.2e-2, 2.6e-2, 5.0e-2]],
  [31, [4.6e-3, 4.3e-3, 1.2e-2, 2.7e-2, 4.9e-2]],
  [41, [5.0e-3, 4.8e-3, 1.3e-2, 2.8e-2, 5.2e-2]],
  [51, [5.2e-3, 5.0e-3, 1.3e-2, 2.9e-2, 5.3e-2]],
  [61, [5.2e-3, 4.9e-3, 1.2e-2, 2.6e-2, 4.7e-2]],
  [71, [5.3e-3, 5.0e-3, 1.2e-2, 2.5e-2, 4.7e-2]],
  [81, [5.2e-3, 4.9e-3, 1.2e-2, 2.5e-2, 4.8e-2]],
];

const INTENSITY_COLUMN: Record<Intensity, number> = {
  sleep: 0,
  sedentary: 1,
  light: 2,
  moderate: 3,
  high: 4,
};

/** Mean inhalation rate (m³/min) for an age and activity intensity, from EPA EFH Table 6-2. */
export function inhalationRate(age: number, intensity: Intensity): number {
  const safeAge = Math.max(0, age);
  let row = EFH_TABLE_6_2[0];
  for (const candidate of EFH_TABLE_6_2) {
    if (candidate[0] <= safeAge) row = candidate;
  }
  return row?.[1][INTENSITY_COLUMN[intensity]] ?? 0;
}

/**
 * Estimated inhaled PM2.5 mass in µg: concentration (µg/m³) × inhalation rate (m³/min) × minutes.
 * This is the mass breathed in, not the mass deposited in the lungs or a health risk.
 */
export function inhaledMassUg(concentration: number, ratePerMin: number, minutes: number): number {
  return Math.max(0, concentration) * Math.max(0, ratePerMin) * Math.max(0, minutes);
}

/**
 * Inhaled mass across hourly concentrations, for an activity that starts at `startHour`
 * and lasts `minutes`. `hourly[h]` is the concentration during local hour h of the plan day.
 * Minutes beyond the end of `hourly` are not costed; callers keep activities inside the day
 * with `fitDuration` (shared/limits.ts), which the reducer and the AI schema both apply.
 */
export function inhaledMassOverHours(
  hourly: readonly number[],
  window: { startHour: number; minutes: number },
  ratePerMin: number,
): number {
  let remaining = window.minutes;
  let hour = window.startHour;
  let total = 0;
  while (remaining > 0 && hour < hourly.length) {
    const minutesThisHour = Math.min(60, remaining);
    total += inhaledMassUg(hourly[hour] ?? 0, ratePerMin, minutesThisHour);
    remaining -= minutesThisHour;
    hour += 1;
  }
  return total;
}

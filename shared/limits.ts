/**
 * Input limits shared by the AI schema, the reducer and the form controls, so every entry path
 * (typed by hand or read by Gemini) obeys the same bounds.
 */
export const LIMITS = {
  members: 6,
  activities: 16,
  durationMin: { min: 10, max: 720, step: 5 },
  age: { min: 0, max: 110 },
  hour: { min: 0, max: 23 },
  roomVolumeM3: { min: 10, max: 1000 },
  purifierCadr: { min: 0, max: 2000 },
  commuteKm: { min: 0, max: 100 },
  daysPerWeek: { min: 0, max: 7 },
} as const;

const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;

/** Clamp a number into [min, max]; non-finite input becomes `min`. */
export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/** Parse a form field as a whole number within bounds. */
export function wholeNumber(raw: string, bounds: { min: number; max: number }): number {
  return clamp(Math.round(Number(raw)), bounds.min, bounds.max);
}

/**
 * Longest activity that still ends within the plan day when it starts at `startHour`.
 * The forecast covers one day only, so a longer activity cannot be costed honestly.
 */
export function maxDurationFrom(startHour: number): number {
  const minutesLeft = (HOURS_PER_DAY - clamp(startHour, 0, HOURS_PER_DAY - 1)) * MINUTES_PER_HOUR;
  return Math.min(LIMITS.durationMin.max, minutesLeft);
}

/** Duration clamped so the activity fits within the plan day. */
export function fitDuration(startHour: number, durationMin: number): number {
  return clamp(Math.round(durationMin), LIMITS.durationMin.min, maxDurationFrom(startHour));
}

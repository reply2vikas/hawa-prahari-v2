import type { AirInputs } from '../../shared/analyse.js';
import type { AirData } from '../../shared/apiSchemas.js';
import { planDay } from '../../shared/freshness.js';

const IST_OFFSET_MS = 5.5 * 3_600_000;

/** Current local time in India as "YYYY-MM-DDTHH:MM". */
export function istNow(nowMs: number): string {
  return new Date(nowMs + IST_OFFSET_MS).toISOString().slice(0, 16);
}

/**
 * Engine inputs from live data: measured values when a fresh station exists, otherwise the
 * model's current estimate; the plan day always comes from the hourly model forecast.
 */
export function toAirInputs(data: AirData, nowMs: number): (AirInputs & { date: string }) | null {
  if (!data.model) return null;
  const day = planDay(data.model.times, data.model.pm25, istNow(nowMs));
  if (!day) return null;
  if (data.measured) {
    return { now: data.measured.values, nowKind: 'measured', pm25Day: day.values, date: day.date };
  }
  const now: AirInputs['now'] = {};
  if (data.model.current.pm25 !== null) now.pm25 = data.model.current.pm25;
  if (data.model.current.pm10 !== null) now.pm10 = data.model.current.pm10;
  return { now, nowKind: 'model', pm25Day: day.values, date: day.date };
}

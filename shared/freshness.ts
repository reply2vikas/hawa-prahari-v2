export type Freshness = 'fresh' | 'delayed' | 'stale';

const HOUR_MS = 3_600_000;

/** fresh ≤ 2 h, delayed ≤ 6 h, stale beyond that; up to 5 min of future clock skew is tolerated. */
export function freshness(observedAt: string, nowMs: number): Freshness {
  const age = nowMs - Date.parse(observedAt);
  if (!Number.isFinite(age) || age < -5 * 60_000) return 'stale';
  if (age <= 2 * HOUR_MS) return 'fresh';
  if (age <= 6 * HOUR_MS) return 'delayed';
  return 'stale';
}

/**
 * Pick the 24 hourly values of the plan day from an hourly series whose times are local ISO
 * strings ("2026-11-25T00:00"). Plans for today until 20:00 local, then for tomorrow.
 */
export function planDay(
  times: readonly string[],
  values: readonly (number | null)[],
  localNow: string,
): { date: string; values: number[] } | null {
  const today = localNow.slice(0, 10);
  const hour = Number(localNow.slice(11, 13));
  const dates = [...new Set(times.map((t) => t.slice(0, 10)))].sort();
  const wanted = hour >= 20 ? dates.find((d) => d > today) : dates.find((d) => d >= today);
  if (!wanted) return null;
  const day = times.flatMap((t, i) => (t.startsWith(wanted) ? [values[i]] : []));
  if (day.length !== 24 || day.some((v) => v === null || v === undefined)) return null;
  return { date: wanted, values: day as number[] };
}

import { inhalationRate, inhaledMassOverHours } from './exposure.js';
import type { Activity, Member } from './types.js';

export type DayPart = 'morning' | 'afternoon' | 'evening';

export function dayPart(hour: number): DayPart {
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

export interface ActivityExposure {
  activity: Activity;
  massUg: number;
  /** Cleaner start hour for a flexible outdoor activity, if one saves at least 10%. */
  better: { startHour: number; massUg: number; savedUg: number } | null;
}

export interface MemberPlan {
  member: Member;
  items: ActivityExposure[];
  totalUg: number;
}

export interface ConcentrationSeries {
  /** Outdoor PM2.5 per local hour of the plan day, µg/m³. */
  outdoor: readonly number[];
  /** Modelled indoor PM2.5 per local hour, µg/m³. */
  indoor: readonly number[];
}

/** Earliest and latest start hours Hawa Prahari suggests for outdoor activities. */
const DAYLIGHT: { first: number; last: number } = { first: 6, last: 20 };
const MIN_SAVING_FRACTION = 0.1;

function seriesFor(activity: Activity, series: ConcentrationSeries): readonly number[] {
  return activity.setting === 'home' ? series.indoor : series.outdoor;
}

function cleanerStart(
  activity: Activity,
  rate: number,
  series: ConcentrationSeries,
): ActivityExposure['better'] {
  if (!activity.flexible || activity.setting !== 'outdoor') return null;
  const hourly = seriesFor(activity, series);
  const current = inhaledMassOverHours(
    hourly,
    { startHour: activity.startHour, minutes: activity.durationMin },
    rate,
  );
  let best = { startHour: activity.startHour, massUg: current };
  for (let h = DAYLIGHT.first; h <= DAYLIGHT.last; h += 1) {
    const mass = inhaledMassOverHours(
      hourly,
      { startHour: h, minutes: activity.durationMin },
      rate,
    );
    if (mass < best.massUg) best = { startHour: h, massUg: mass };
  }
  const savedUg = current - best.massUg;
  return savedUg >= current * MIN_SAVING_FRACTION && savedUg > 0 ? { ...best, savedUg } : null;
}

/** Inhaled PM2.5 per member and activity, with cleaner hours for flexible outdoor activities. */
export function buildDayPlan(
  members: readonly Member[],
  activities: readonly Activity[],
  series: ConcentrationSeries,
): MemberPlan[] {
  return members.map((member) => {
    const items = activities
      .filter((a) => a.memberId === member.id)
      .sort((a, b) => a.startHour - b.startHour)
      .map((activity) => {
        const rate = inhalationRate(member.age, activity.intensity);
        const massUg = inhaledMassOverHours(
          seriesFor(activity, series),
          { startHour: activity.startHour, minutes: activity.durationMin },
          rate,
        );
        return { activity, massUg, better: cleanerStart(activity, rate, series) };
      });
    return { member, items, totalUg: items.reduce((sum, i) => sum + i.massUg, 0) };
  });
}

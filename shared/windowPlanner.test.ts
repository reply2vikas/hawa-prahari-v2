import { describe, expect, it } from 'vitest';
import { DEFAULT_ROOM } from './assumptions.js';
import { AIRING_HOURS, planWindows, runScenario, type WindowPlanInput } from './windowPlanner.js';

/** Smoggy night and morning, cleaner mid-afternoon (hour 15 is cleanest). */
const smoggyDay = Array.from({ length: 24 }, (_, h) =>
  h === 15 ? 60 : h >= 12 && h <= 17 ? 120 : 300,
);

const input: WindowPlanInput = {
  room: DEFAULT_ROOM,
  outdoorPm25: smoggyDay,
  occupants: 4,
  sources: [{ source: 'cooking', hour: 19 }],
  purifierWhenShut: false,
};

describe('planWindows', () => {
  it('airs the room inside the cleaner afternoon block when nothing smokes indoors', () => {
    const best = planWindows({ ...input, sources: [] }).best.openHour ?? -1;
    expect(smoggyDay[best]).toBeLessThan(300);
  });

  it('best scenario has the lowest day-mean indoor PM2.5 of its pool', () => {
    const plan = planWindows({ ...input, sources: [] });
    for (const c of plan.candidates) expect(plan.best.meanPm25).toBeLessThanOrEqual(c.meanPm25);
  });

  it('airs out cooking smoke right after cooking when that beats the cleaner hour', () => {
    const best = planWindows(input).best.openHour ?? -1;
    expect(best).toBeGreaterThanOrEqual(19);
  });

  it('names a smoggy hour as the worst time to open windows', () => {
    const worst = planWindows(input).worst.openHour ?? -1;
    expect(smoggyDay[worst]).toBe(300);
  });

  it('only considers waking hours', () => {
    expect(planWindows(input).candidates.map((c) => c.openHour)).toEqual(AIRING_HOURS);
  });

  it('airing at the best hour reduces stale air versus shut all day', () => {
    const plan = planWindows(input);
    expect(plan.shutAllDay.hoursAboveCo2Marker).toBeGreaterThan(0);
    expect(plan.best.co2ExcessPpmH).toBeLessThan(plan.shutAllDay.co2ExcessPpmH);
    expect(plan.best.hoursAboveCo2Marker).toBeLessThanOrEqual(plan.shutAllDay.hoursAboveCo2Marker);
  });

  it('falls back to lowest PM when no hour helps CO2', () => {
    const plan = planWindows({ ...input, sources: [], occupants: 0 });
    expect(plan.best.co2ExcessPpmH).toBe(0);
    expect(smoggyDay[plan.best.openHour ?? 0]).toBeLessThan(300);
  });

  it('a purifier during shut hours lowers the day mean', () => {
    const withPurifier = {
      ...input,
      room: { ...DEFAULT_ROOM, purifierCadr: 250 },
      purifierWhenShut: true,
    };
    expect(runScenario(withPurifier, 15).meanPm25).toBeLessThan(runScenario(input, 15).meanPm25);
  });

  it('is deterministic', () => {
    expect(planWindows(input)).toEqual(planWindows(input));
  });
});

describe('planWindows edge cases', () => {
  it('breaks equal-PM ties by the earlier hour', () => {
    const flat = planWindows({
      room: DEFAULT_ROOM,
      outdoorPm25: Array<number>(24).fill(50),
      occupants: 0,
      sources: [],
      purifierWhenShut: false,
    });
    const hours = flat.candidates.filter((c) => c.meanPm25 === flat.best.meanPm25);
    expect(flat.best.openHour).toBe(Math.min(...hours.map((c) => c.openHour ?? 99)));
  });

  it('falls back to shut all day when the forecast is too short to air', () => {
    const short = planWindows({
      room: DEFAULT_ROOM,
      outdoorPm25: [100, 100, 100],
      occupants: 2,
      sources: [],
      purifierWhenShut: false,
    });
    expect(short.best.openHour).toBeNull();
  });
});

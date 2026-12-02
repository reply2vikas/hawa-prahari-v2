import {
  CO2_ASLEEP_LS,
  CO2_AWAKE_LS,
  CO2_VENTILATION_MARKER_PPM,
  INDOOR_SOURCES,
  SLEEP_HOURS,
  type IndoorSourceId,
} from './assumptions.js';
import {
  OUTDOOR_CO2_PPM,
  simulateDay,
  stepHour,
  type HourInput,
  type HourState,
  type RoomAssumptions,
} from './indoor.js';

export interface SourceEvent {
  source: IndoorSourceId;
  hour: number;
}

export interface WindowPlanInput {
  room: RoomAssumptions;
  /** Outdoor PM2.5 for local hours 0–23 of the plan day, µg/m³ (model forecast). */
  outdoorPm25: readonly number[];
  occupants: number;
  sources: readonly SourceEvent[];
  /** Run the purifier whenever windows are shut. */
  purifierWhenShut: boolean;
}

export interface ScenarioResult {
  /** Hour the window is open, or null for "shut all day". */
  openHour: number | null;
  indoorPm25: number[];
  co2: number[];
  meanPm25: number;
  peakCo2: number;
  hoursAboveCo2Marker: number;
  /** Sum over hours of CO2 above the marker, ppm·h: a continuous measure of stale air. */
  co2ExcessPpmH: number;
}

export interface WindowPlan {
  shutAllDay: ScenarioResult;
  candidates: ScenarioResult[];
  best: ScenarioResult;
  worst: ScenarioResult;
}

/** Hours Hawa Prahari considers for airing: daytime and evening, when someone can open a window. */
const HOURS_IN_DAY = 24;
const FIRST_AIRING_HOUR = 7;
const LAST_AIRING_HOUR = 21;

/** Hours a household would realistically open a window: 07:00 to 21:00. */
export const AIRING_HOURS: readonly number[] = Array.from(
  { length: LAST_AIRING_HOUR - FIRST_AIRING_HOUR + 1 },
  (_, i) => i + FIRST_AIRING_HOUR,
);

function hourInputs(input: WindowPlanInput, openHour: number | null): HourInput[] {
  return input.outdoorPm25.map((outdoor, hour) => {
    const open = hour === openHour;
    const sourceUgPerH = input.sources
      .filter((event) => event.hour === hour)
      .reduce((sum, event) => sum + INDOOR_SOURCES[event.source].ugPerH, 0);
    return {
      outdoorPm25: outdoor,
      windowOpen: open,
      purifierOn: input.purifierWhenShut && !open,
      sourceUgPerH,
      occupants: input.occupants,
      co2PerPersonLs: SLEEP_HOURS.includes(hour) ? CO2_ASLEEP_LS : CO2_AWAKE_LS,
    };
  });
}

const mean = (values: readonly number[]): number =>
  values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;

/**
 * Simulate one scenario: windows shut all day except `openHour`. The day is run twice and the
 * second pass is reported, so results do not depend on an invented starting level.
 */
export function runScenario(input: WindowPlanInput, openHour: number | null): ScenarioResult {
  const inputs = hourInputs(input, openHour);
  let warm: HourState = { pm25: 0, co2: OUTDOOR_CO2_PPM };
  for (const hour of inputs) warm = stepHour(input.room, warm, hour).end;
  const hours = simulateDay(input.room, warm, inputs);
  const indoorPm25 = hours.map((h) => h.pm25);
  const co2 = hours.map((h) => h.co2);
  return {
    openHour,
    indoorPm25,
    co2,
    meanPm25: mean(indoorPm25),
    peakCo2: Math.max(...co2),
    hoursAboveCo2Marker: co2.filter((c) => c > CO2_VENTILATION_MARKER_PPM).length,
    co2ExcessPpmH: co2.reduce((sum, c) => sum + Math.max(0, c - CO2_VENTILATION_MARKER_PPM), 0),
  };
}

/**
 * Compare "shut all day" with opening a window for each single hour in AIRING_HOURS.
 * Best = lowest mean indoor PM2.5 among hours that also reduce stale air (CO2 above the marker);
 * if no hour reduces it, best = lowest mean indoor PM2.5. Ties go to the earlier hour.
 */
/** Lower mean indoor PM2.5 first; ties go to the earlier airing hour. */
function byPmThenHour(a: ScenarioResult, b: ScenarioResult): number {
  return a.meanPm25 - b.meanPm25 || (a.openHour ?? HOURS_IN_DAY) - (b.openHour ?? HOURS_IN_DAY);
}

export function planWindows(input: WindowPlanInput): WindowPlan {
  const shutAllDay = runScenario(input, null);
  const candidates = AIRING_HOURS.filter((h) => h < input.outdoorPm25.length).map((h) =>
    runScenario(input, h),
  );
  const helpsCo2 = candidates.filter((c) => c.co2ExcessPpmH < shutAllDay.co2ExcessPpmH);
  const pool = helpsCo2.length > 0 ? helpsCo2 : candidates;
  const byPm = [...pool].sort(byPmThenHour);
  const byPmAll = [...candidates].sort(byPmThenHour);
  return {
    shutAllDay,
    candidates,
    best: byPm[0] ?? shutAllDay,
    worst: byPmAll[byPmAll.length - 1] ?? shutAllDay,
  };
}

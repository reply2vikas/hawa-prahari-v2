import { buildDayPlan, type MemberPlan } from './dayPlan.js';
import type { RoomAssumptions } from './indoor.js';
import { indicativeIndex, type IndicativeIndex } from './naqi.js';
import { householdPrecaution, type PrecautionLevel } from './precaution.js';
import { buildRecommendations, type Recommendation } from './recommendations.js';
import { compareModes, type Commute, type SwapResult } from './transport.js';
import type { Activity, Fact, Member, Pollutant } from './types.js';
import { planWindows, type SourceEvent, type WindowPlan } from './windowPlanner.js';

export interface Household {
  members: Member[];
  activities: Activity[];
  room: RoomAssumptions;
  sources: SourceEvent[];
  purifierWhenShut: boolean;
  commute: Commute;
}

export interface AirInputs {
  /** Latest pollutant values used for the indicative index (measured if available). */
  now: Partial<Record<Pollutant, number>>;
  nowKind: 'measured' | 'model';
  /** Outdoor PM2.5 forecast for local hours 0–23 of the plan day, µg/m³. */
  pm25Day: readonly number[];
}

export interface Analysis {
  index: IndicativeIndex | null;
  precaution: PrecautionLevel;
  plans: MemberPlan[];
  window: WindowPlan;
  swaps: SwapResult[];
  recommendations: Recommendation[];
  facts: Fact[];
}

function airFacts(air: AirInputs, index: IndicativeIndex | null): Fact[] {
  const facts: Fact[] = [];
  const source = air.nowKind === 'measured' ? 'openaq' : 'openMeteo';
  if (air.now.pm25 !== undefined) {
    facts.push({
      id: 'air.pm25',
      label: 'Outdoor PM2.5 now',
      value: air.now.pm25,
      unit: 'µg/m³',
      kind: air.nowKind,
      source,
    });
  }
  if (index) {
    facts.push({
      id: 'air.index',
      label: 'Indicative air quality index (CPCB method)',
      value: index.index,
      unit: '',
      kind: 'calculated',
      source: 'cpcb',
    });
  }
  return [...facts, ...forecastFacts(air.pm25Day)];
}

/** Cleanest and dirtiest forecast hours; none when the forecast is empty. */
function forecastFacts(pm25Day: readonly number[]): Fact[] {
  if (pm25Day.length === 0) return [];
  const cleanest = pm25Day.indexOf(Math.min(...pm25Day));
  const dirtiest = pm25Day.indexOf(Math.max(...pm25Day));
  return [
    {
      id: 'air.cleanestHour',
      label: 'Cleanest forecast hour',
      value: cleanest,
      unit: 'hour',
      kind: 'model',
      source: 'openMeteo',
    },
    {
      id: 'air.dirtiestHour',
      label: 'Dirtiest forecast hour',
      value: dirtiest,
      unit: 'hour',
      kind: 'model',
      source: 'openMeteo',
    },
  ];
}

function memberFacts(plans: readonly MemberPlan[]): Fact[] {
  return plans.map((p) => ({
    id: `member.${p.member.id}.total`,
    label: `PM2.5 inhaled by ${p.member.name} during planned activities`,
    value: p.totalUg,
    unit: 'µg',
    kind: 'calculated',
    source: 'epaEfh',
  }));
}

/** Run every engine for a household and today's air. Pure: same inputs, same output. */
export function analyse(household: Household, air: AirInputs): Analysis {
  const index = indicativeIndex(air.now);
  const precaution = householdPrecaution(index?.index ?? null, household.members);
  const occupants = Math.max(1, household.members.length);
  const windowInput = {
    room: household.room,
    outdoorPm25: air.pm25Day,
    occupants,
    sources: household.sources,
    purifierWhenShut: household.purifierWhenShut,
  };
  const window = planWindows(windowInput);
  const windowWithoutSources =
    household.sources.length > 0 ? planWindows({ ...windowInput, sources: [] }) : null;
  const plans = buildDayPlan(household.members, household.activities, {
    outdoor: air.pm25Day,
    indoor: window.best.indoorPm25,
  });
  const swaps = compareModes(household.commute);
  const built = buildRecommendations({ plans, window, windowWithoutSources, swaps, precaution });
  return {
    index,
    precaution,
    plans,
    window,
    swaps,
    recommendations: built.recs,
    facts: [...airFacts(air, index), ...memberFacts(plans), ...built.facts],
  };
}

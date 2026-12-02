import type { MemberPlan } from './dayPlan.js';
import type { PrecautionLevel } from './precaution.js';
import type { SwapResult } from './transport.js';
import { MODES } from './transport.js';
import type { Fact, Persona } from './types.js';
import type { WindowPlan } from './windowPlanner.js';

export type Area = 'routine' | 'indoor' | 'alternative';

export interface Recommendation {
  id: string;
  area: Area;
  /** Deterministic English text with {{factId}} placeholders; also the no-AI fallback. */
  template: string;
  factIds: string[];
}

export interface RecommendationInput {
  plans: readonly MemberPlan[];
  window: WindowPlan;
  windowWithoutSources: WindowPlan | null;
  swaps: readonly SwapResult[];
  precaution: PrecautionLevel;
}

const fact = (f: Fact): Fact => f;

function routineRecs(plans: readonly MemberPlan[]): { recs: Recommendation[]; facts: Fact[] } {
  const recs: Recommendation[] = [];
  const facts: Fact[] = [];
  for (const plan of plans) {
    for (const item of plan.items) {
      if (!item.better) continue;
      const base = `move.${item.activity.id}`;
      facts.push(
        fact({
          id: `${base}.hour`,
          label: `Cleaner start for ${item.activity.label}`,
          value: item.better.startHour,
          unit: 'hour',
          kind: 'calculated',
          source: 'openMeteo',
        }),
        fact({
          id: `${base}.saved`,
          label: `PM2.5 not inhaled by moving ${item.activity.label}`,
          value: item.better.savedUg,
          unit: 'µg',
          kind: 'calculated',
          source: 'epaEfh',
        }),
      );
      recs.push({
        id: base,
        area: 'routine',
        template: `${plan.member.name}: start "${item.activity.label}" at {{${base}.hour}} instead. That avoids about {{${base}.saved}} of inhaled PM2.5, because the forecast air is cleaner then.`,
        factIds: [`${base}.hour`, `${base}.saved`],
      });
    }
  }
  return { recs, facts };
}

/** A clock-hour fact, or nothing when the scenario has no airing hour (shut all day). */
function hourFact(id: string, label: string, hour: number | null): Fact[] {
  if (hour === null) return [];
  return [fact({ id, label, value: hour, unit: 'hour', kind: 'calculated', source: 'openMeteo' })];
}

function indoorFacts(window: WindowPlan): Fact[] {
  return [
    ...hourFact('window.bestHour', 'Best hour to air the room', window.best.openHour),
    ...hourFact('window.worstHour', 'Worst hour to open windows', window.worst.openHour),
    fact({
      id: 'window.bestPm',
      label: 'Indoor PM2.5, aired at best hour (day mean)',
      value: window.best.meanPm25,
      unit: 'µg/m³',
      kind: 'model',
      source: 'chenZhao',
    }),
    fact({
      id: 'window.co2HoursShut',
      label: 'Hours above the CO2 ventilation marker, shut all day',
      value: window.shutAllDay.hoursAboveCo2Marker,
      unit: 'hours',
      kind: 'model',
      source: 'persily',
    }),
    fact({
      id: 'window.co2HoursBest',
      label: 'Hours above the CO2 ventilation marker, aired at best hour',
      value: window.best.hoursAboveCo2Marker,
      unit: 'hours',
      kind: 'model',
      source: 'persily',
    }),
  ];
}

/** Airing advice; when no airing hour exists (very short forecast) it says so, never "hour 0". */
function windowRec(window: WindowPlan): Recommendation {
  if (window.best.openHour === null) {
    return {
      id: 'indoor.window',
      area: 'indoor',
      template:
        'The forecast is too short to pick an airing hour, so keep windows shut for now. Modelled indoor PM2.5 then averages {{window.bestPm}}.',
      factIds: ['window.bestPm'],
    };
  }
  return {
    id: 'indoor.window',
    area: 'indoor',
    template:
      'Keep windows shut most of the day and air the room for one hour at {{window.bestHour}}, when outdoor air is forecast to be cleanest. Avoid opening them around {{window.worstHour}}. Modelled indoor PM2.5 then averages {{window.bestPm}}, and stale-air hours fall from {{window.co2HoursShut}} to {{window.co2HoursBest}}.',
    factIds: [
      'window.bestHour',
      'window.worstHour',
      'window.bestPm',
      'window.co2HoursShut',
      'window.co2HoursBest',
    ],
  };
}

function indoorRecs(input: RecommendationInput): { recs: Recommendation[]; facts: Fact[] } {
  const { window, windowWithoutSources } = input;
  const facts = indoorFacts(window);
  const recs: Recommendation[] = [windowRec(window)];
  if (windowWithoutSources) {
    const cut = window.best.meanPm25 - windowWithoutSources.best.meanPm25;
    facts.push(
      fact({
        id: 'indoor.sourceCut',
        label: 'Indoor PM2.5 removed by skipping the indoor smoke sources (day mean)',
        value: cut,
        unit: 'µg/m³',
        kind: 'model',
        source: 'indoorSources',
      }),
    );
    recs.push({
      id: 'indoor.sources',
      area: 'indoor',
      template:
        'Cut indoor smoke: use the exhaust or a lid while frying, and swap incense or coils for unlit options. Skipping them lowers modelled indoor PM2.5 by about {{indoor.sourceCut}} on average.',
      factIds: ['indoor.sourceCut'],
    });
  }
  return { recs, facts };
}

function alternativeRecs(swaps: readonly SwapResult[]): { recs: Recommendation[]; facts: Fact[] } {
  const best =
    swaps.find((s) => s.savedKg > 0 && !MODES[s.mode].active) ?? swaps.find((s) => s.savedKg > 0);
  if (!best) return { recs: [], facts: [] };
  return {
    facts: [
      fact({
        id: 'swap.saved',
        label: `CO2 saved per month by switching to ${MODES[best.mode].label}`,
        value: best.savedKg,
        unit: 'kg CO2',
        kind: 'calculated',
        source: 'teri',
      }),
    ],
    recs: [
      {
        id: 'alt.commute',
        area: 'alternative',
        template: `Switch the commute to ${MODES[best.mode].label.toLowerCase()} on most days. That saves an estimated {{swap.saved}} in CO2 each month using the published per-passenger factors. This estimate does not calculate local PM2.5 or your personal exposure.`,
        factIds: ['swap.saved'],
      },
    ],
  };
}

const PERSONA_NOTES: Record<Persona, string> = {
  child:
    'Children breathe more air for their size, so keep play indoors when the precaution level is moderate or higher.',
  parent: 'Plan school runs and play around the cleaner hours shown in the day plan.',
  senior:
    'Seniors are more sensitive: prefer indoor movement over early-morning walks on smoggy days.',
  commuter:
    'Daily commuters can compare estimated travel CO2 here. Personal PM2.5 exposure is calculated separately from the time and effort in the day plan.',
  student: 'Move outdoor sports to the cleaner afternoon hours in the day plan.',
};

/** All recommendations for the household, plus the facts they reference. */
export function buildRecommendations(input: RecommendationInput): {
  recs: Recommendation[];
  facts: Fact[];
} {
  const parts = [routineRecs(input.plans), indoorRecs(input), alternativeRecs(input.swaps)];
  const personas = [...new Set(input.plans.map((p) => p.member.persona))];
  const personaRecs: Recommendation[] =
    input.precaution === 'none' || input.precaution === 'unknown'
      ? []
      : personas.map((p) => ({
          id: `persona.${p}`,
          area: 'routine',
          template: PERSONA_NOTES[p],
          factIds: [],
        }));
  return {
    recs: [...personaRecs, ...parts.flatMap((p) => p.recs)],
    facts: parts.flatMap((p) => p.facts),
  };
}

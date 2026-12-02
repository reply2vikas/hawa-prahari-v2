import { z } from 'zod';
import { freshness, type Freshness } from '../shared/freshness.js';
import { distanceKm, type LatLon } from '../shared/geo.js';
import type { Pollutant } from '../shared/types.js';
import { fetchJson, type FetchFn } from './upstream.js';

const LocationSchema = z.object({
  id: z.number(),
  name: z.string().nullable(),
  coordinates: z.object({ latitude: z.number(), longitude: z.number() }),
  provider: z.object({ name: z.string() }).nullable().optional(),
  datetimeLast: z.object({ utc: z.string() }).nullable().optional(),
  sensors: z.array(
    z.object({ id: z.number(), parameter: z.object({ name: z.string(), units: z.string() }) }),
  ),
});
const LocationsSchema = z.object({ results: z.array(LocationSchema) });
const LatestSchema = z.object({
  results: z.array(
    z.object({ value: z.number(), sensorsId: z.number(), datetime: z.object({ utc: z.string() }) }),
  ),
});

export interface MeasuredNow {
  stationName: string;
  provider: string;
  distanceKm: number;
  observedAt: string;
  freshness: Exclude<Freshness, 'stale'>;
  values: Partial<Record<Pollutant, number>>;
}

const NAMES: Record<string, Pollutant> = {
  pm25: 'pm25',
  pm10: 'pm10',
  no2: 'no2',
  o3: 'o3',
  so2: 'so2',
  co: 'co',
};
/** Molar mass (g/mol) to convert ppm to µg/m³ at 25 °C (24.45 L/mol). */
const MOLAR_MASS: Partial<Record<Pollutant, number>> = {
  no2: 46.01,
  o3: 48,
  so2: 64.07,
  co: 28.01,
};

/** Normalise to CPCB units: µg/m³ for everything except CO in mg/m³. Unknown units → null. */
export function normalise(pollutant: Pollutant, value: number, units: string): number | null {
  const u = units.toLowerCase().replace('μ', 'µ');
  let ugm3: number | null = null;
  if (u === 'µg/m³' || u === 'ug/m3') ugm3 = value;
  const mass = MOLAR_MASS[pollutant];
  if (u === 'ppm' && mass !== undefined) ugm3 = (value * mass * 1000) / 24.45;
  if (ugm3 === null || ugm3 < 0) return null;
  return pollutant === 'co' ? ugm3 / 1000 : ugm3;
}

const BASE = 'https://api.openaq.org/v3';
/** OpenAQ v3 parameter id for PM2.5 (https://docs.openaq.org, "parameters" reference). */
const PM25_PARAMETER_ID = 2;
/** OpenAQ caps the coordinates search radius at 25 km. */
const SEARCH_RADIUS_M = 25_000;
const PAGE_SIZE = 100;

/**
 * Closest eligible station among the first 100 OpenAQ matches within 25 km that reported PM2.5
 * in the last 6 hours. This is not guaranteed to be the globally nearest station if more than
 * 100 locations match. Returns null when no usable reading is found; callers then use the
 * explicitly labelled model estimate.
 */
export async function fetchNearestMeasured(
  deps: { fetch: FetchFn; apiKey: string; now: () => number },
  at: LatLon,
): Promise<MeasuredNow | null> {
  const headers = { 'X-API-Key': deps.apiKey };
  // OpenAQ's locations endpoint defaults to 100 results and only supports order_by=id.
  // Sort that larger returned set by actual distance locally; it is not a guarantee that the
  // closest station in the full radius is included when there are more than 100 matches.
  const query = `coordinates=${at.latitude},${at.longitude}&radius=${String(SEARCH_RADIUS_M)}&limit=${String(PAGE_SIZE)}&page=1&parameters_id=${String(PM25_PARAMETER_ID)}`;
  const raw = await fetchJson(deps.fetch, `${BASE}/locations?${query}`, {
    timeoutMs: 6000,
    headers,
  });
  const candidates = LocationsSchema.parse(raw)
    .results.filter((l) => l.datetimeLast && freshness(l.datetimeLast.utc, deps.now()) !== 'stale')
    .map((l) => ({ location: l, km: distanceKm(at, l.coordinates) }))
    .sort((a, b) => a.km - b.km);
  const nearest = candidates[0];
  if (!nearest) return null;
  const latestRaw = await fetchJson(deps.fetch, `${BASE}/locations/${nearest.location.id}/latest`, {
    timeoutMs: 6000,
    headers,
  });
  return toMeasured(nearest, LatestSchema.parse(latestRaw).results, deps.now());
}

/** OpenAQ sometimes reports the provider as "N/A"; show the network instead. */
function providerName(name: string | undefined): string {
  return name && name !== 'N/A' ? name : 'OpenAQ network';
}

type Sensors = Map<number, { name: string; units: string }>;

function readingValue(
  reading: z.infer<typeof LatestSchema>['results'][number],
  sensors: Sensors,
  nowMs: number,
): { pollutant: Pollutant; value: number } | null {
  const parameter = sensors.get(reading.sensorsId);
  const pollutant = parameter ? NAMES[parameter.name] : undefined;
  if (!parameter || !pollutant || freshness(reading.datetime.utc, nowMs) === 'stale') return null;
  const value = normalise(pollutant, reading.value, parameter.units);
  return value === null ? null : { pollutant, value };
}

function toMeasured(
  nearest: { location: z.infer<typeof LocationSchema>; km: number },
  latest: z.infer<typeof LatestSchema>['results'],
  nowMs: number,
): MeasuredNow | null {
  const sensors: Sensors = new Map(nearest.location.sensors.map((s) => [s.id, s.parameter]));
  const values: Partial<Record<Pollutant, number>> = {};
  let observedAt = '';
  for (const reading of latest) {
    const result = readingValue(reading, sensors, nowMs);
    if (!result) continue;
    values[result.pollutant] = result.value;
    if (result.pollutant === 'pm25') observedAt = reading.datetime.utc;
  }
  const state = observedAt ? freshness(observedAt, nowMs) : 'stale';
  if (values.pm25 === undefined || state === 'stale') return null;
  return {
    stationName: nearest.location.name ?? 'Unnamed station',
    provider: providerName(nearest.location.provider?.name),
    distanceKm: nearest.km,
    observedAt,
    freshness: state,
    values,
  };
}

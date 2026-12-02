import { roundCoord, type LatLon } from '../shared/geo.js';
import { TtlCache } from './cache.js';
import { HttpError } from './http.js';
import { fetchModelForecast, type ModelForecast } from './openMeteo.js';
import { fetchNearestMeasured, type MeasuredNow } from './openaq.js';
import type { FetchFn } from './upstream.js';

export type MeasuredStatus = 'ok' | 'none-nearby' | 'unavailable' | 'not-configured';

export interface AirResponse {
  location: LatLon;
  measured: MeasuredNow | null;
  measuredStatus: MeasuredStatus;
  model: ModelForecast | null;
  retrievedAt: string;
}

export interface AirDeps {
  fetch: FetchFn;
  openaqKey: string | undefined;
  now: () => number;
  cache: TtlCache<AirResponse>;
}

export function createAirCache(now: () => number): TtlCache<AirResponse> {
  return new TtlCache<AirResponse>(10 * 60_000, 500, now);
}

async function measured(
  deps: AirDeps,
  at: LatLon,
): Promise<{ value: MeasuredNow | null; status: MeasuredStatus }> {
  if (!deps.openaqKey) return { value: null, status: 'not-configured' };
  try {
    const value = await fetchNearestMeasured(
      { fetch: deps.fetch, apiKey: deps.openaqKey, now: deps.now },
      at,
    );
    return { value, status: value ? 'ok' : 'none-nearby' };
  } catch {
    return { value: null, status: 'unavailable' };
  }
}

/**
 * Live air for a place: closest eligible station in the first 100 OpenAQ matches, sorted locally,
 * plus the CAMS model forecast (Open-Meteo), fetched in parallel. Coordinates are rounded to
 * ~1 km before any call; a globally nearest station is not guaranteed when the radius has >100 matches.
 */
export async function getAir(deps: AirDeps, raw: LatLon): Promise<AirResponse> {
  const at = { latitude: roundCoord(raw.latitude), longitude: roundCoord(raw.longitude) };
  const key = `${at.latitude},${at.longitude}`;
  const cached = deps.cache.get(key);
  if (cached) return cached;
  const [station, model] = await Promise.all([
    measured(deps, at),
    fetchModelForecast(deps.fetch, at).catch(() => null),
  ]);
  if (!station.value && !model)
    throw new HttpError(502, 'No live air data is available for this place right now.');
  const response: AirResponse = {
    location: at,
    measured: station.value,
    measuredStatus: station.status,
    model,
    retrievedAt: new Date(deps.now()).toISOString(),
  };
  deps.cache.set(key, response);
  return response;
}

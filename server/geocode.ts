import { z } from 'zod';
import { inIndia } from '../shared/geo.js';
import type { Place } from '../shared/samples.js';
import { fetchJson, type FetchFn } from './upstream.js';

const GeocodeSchema = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        admin1: z.string().optional(),
        country_code: z.string().optional(),
      }),
    )
    .optional(),
});

/** Search Indian places by name (Open-Meteo geocoding, no key). */
export async function searchPlaces(fetchFn: FetchFn, query: string): Promise<Place[]> {
  const params = new URLSearchParams({
    name: query,
    count: '8',
    language: 'en',
    countryCode: 'IN',
    format: 'json',
  });
  const raw = await fetchJson(
    fetchFn,
    `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`,
    {
      timeoutMs: 5000,
    },
  );
  return (GeocodeSchema.parse(raw).results ?? [])
    .filter((r) => r.country_code === undefined || r.country_code === 'IN')
    .filter((r) => inIndia(r))
    .map((r) => ({
      name: r.name,
      region: r.admin1 ?? '',
      latitude: r.latitude,
      longitude: r.longitude,
    }));
}

import { z } from 'zod';
import {
  AirResponseSchema,
  ExplainResponseSchema,
  PlacesResponseSchema,
  RoutineResponseSchema,
  type AirData,
  type ExplainResponse,
  type RoutineResponse,
} from '../../shared/apiSchemas.js';
import type { Place } from '../../shared/samples.js';

/** Shape of our API's error responses; anything else becomes a generic message. */
const ErrorBodySchema = z.object({ error: z.string() });

/** Fetch JSON from our own API and validate it; errors carry a user-facing message. */
async function request<T>(schema: z.ZodType<T>, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = ErrorBodySchema.safeParse(body);
    throw new Error(parsed.success ? parsed.data.error : 'The service is unavailable.');
  }
  return schema.parse(body);
}

const postJson = (body: unknown, signal?: AbortSignal): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
  ...(signal ? { signal } : {}),
});

export function fetchAir(place: Place, signal: AbortSignal): Promise<AirData> {
  const q = new URLSearchParams({ lat: String(place.latitude), lon: String(place.longitude) });
  return request(AirResponseSchema, `/api/air?${q.toString()}`, { signal });
}

export async function searchPlaces(query: string, signal: AbortSignal): Promise<Place[]> {
  const q = new URLSearchParams({ q: query });
  return (await request(PlacesResponseSchema, `/api/places?${q.toString()}`, { signal })).places;
}

export function parseRoutine(text: string): Promise<RoutineResponse> {
  return request(RoutineResponseSchema, '/api/routine', postJson({ text }));
}

export function explainPlan(body: unknown): Promise<ExplainResponse> {
  return request(ExplainResponseSchema, '/api/explain', postJson(body));
}

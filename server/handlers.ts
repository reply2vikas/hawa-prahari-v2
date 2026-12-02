import { z } from 'zod';
import { inIndia } from '../shared/geo.js';
import { getAir, type AirDeps } from './air.js';
import { explain, ExplainRequestSchema } from './explain.js';
import type { Generate } from './gemini.js';
import { searchPlaces } from './geocode.js';
import {
  assertSameOrigin,
  clientKey,
  errorResponse,
  HttpError,
  json,
  readJsonBody,
} from './http.js';
import type { RateLimiter } from './rateLimit.js';
import { parseRoutine, RoutineRequestSchema } from './routine.js';

export interface Deps extends AirDeps {
  generate: Generate | null;
  dataLimiter: RateLimiter;
  aiLimiter: RateLimiter;
}

const CoordQuery = z.object({
  lat: z.coerce.number(),
  lon: z.coerce.number(),
});
const PlaceQuery = z.object({ q: z.string().trim().min(2).max(60) });

function limit(limiter: RateLimiter, request: Request): void {
  if (!limiter.allow(clientKey(request)))
    throw new HttpError(429, 'Too many requests. Please wait a minute.');
}

function query<T>(request: Request, schema: z.ZodType<T>, message: string): T {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = schema.safeParse(params);
  if (!parsed.success) throw new HttpError(400, message);
  return parsed.data;
}

function body<T>(raw: unknown, schema: z.ZodType<T>): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new HttpError(400, 'Request fields are missing or invalid.');
  return parsed.data;
}

/** Wrap a handler so every failure becomes a generic JSON error. */
function guarded(run: () => Promise<Response>): Promise<Response> {
  return run().catch(errorResponse);
}

export function handleAir(request: Request, deps: Deps): Promise<Response> {
  return guarded(async () => {
    limit(deps.dataLimiter, request);
    const { lat, lon } = query(request, CoordQuery, 'Send lat and lon.');
    if (!inIndia({ latitude: lat, longitude: lon }))
      throw new HttpError(400, 'Hawa Prahari covers locations in India.');
    return json(200, await getAir(deps, { latitude: lat, longitude: lon }), 300);
  });
}

export function handlePlaces(request: Request, deps: Deps): Promise<Response> {
  return guarded(async () => {
    limit(deps.dataLimiter, request);
    const { q } = query(request, PlaceQuery, 'Type at least two letters.');
    return json(200, { places: await searchPlaces(deps.fetch, q) }, 86_400);
  });
}

export function handleRoutine(request: Request, deps: Deps): Promise<Response> {
  return guarded(async () => {
    assertSameOrigin(request);
    limit(deps.aiLimiter, request);
    const { text } = body(await readJsonBody(request, 4_096), RoutineRequestSchema);
    const result = await parseRoutine(deps.generate, text);
    return json(200, result ? { ok: true, ...result } : { ok: false, reason: 'ai-unavailable' });
  });
}

export function handleExplain(request: Request, deps: Deps): Promise<Response> {
  return guarded(async () => {
    assertSameOrigin(request);
    limit(deps.aiLimiter, request);
    const input = body(await readJsonBody(request, 32_768), ExplainRequestSchema);
    return json(200, await explain(deps.generate, input));
  });
}

export function handleHealth(deps: Deps): Response {
  return json(200, { ok: true, ai: deps.generate !== null, measuredData: Boolean(deps.openaqKey) });
}

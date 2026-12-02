import { describe, expect, it } from 'vitest';
import { createAirCache } from './air';
import type { Generate } from './gemini';
import {
  handleAir,
  handleExplain,
  handleHealth,
  handlePlaces,
  handleRoutine,
  type Deps,
} from './handlers';
import { createRateLimiter } from './rateLimit';
import {
  fakeFetch,
  geocodeBody,
  NOW,
  openaqLatest,
  openaqLocations,
  openMeteoBody,
} from '../shared/testFixtures';

const routes = {
  'air-quality-api.open-meteo.com': openMeteoBody,
  '/v3/locations/1/latest': openaqLatest,
  '/v3/locations?': openaqLocations,
  'geocoding-api.open-meteo.com': geocodeBody,
};

function deps(generate: Generate | null = null, limit = 100): Deps {
  const now = () => NOW;
  return {
    fetch: fakeFetch(routes),
    openaqKey: 'k',
    now,
    cache: createAirCache(now),
    generate,
    dataLimiter: createRateLimiter({ limit, windowMs: 60_000, now }),
    aiLimiter: createRateLimiter({ limit, windowMs: 60_000, now }),
  };
}

const ORIGIN = 'https://hawa-prahari.example';
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

describe('GET /api/air', () => {
  it('returns live air with a short CDN cache', async () => {
    const res = await handleAir(new Request(`${ORIGIN}/api/air?lat=28.61&lon=77.21`), deps());
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('s-maxage=300');
    expect(((await res.json()) as { measuredStatus: string }).measuredStatus).toBe('ok');
  });

  it('rejects missing or non-Indian coordinates', async () => {
    expect((await handleAir(new Request(`${ORIGIN}/api/air?lat=abc`), deps())).status).toBe(400);
    expect(
      (await handleAir(new Request(`${ORIGIN}/api/air?lat=51.5&lon=-0.1`), deps())).status,
    ).toBe(400);
  });

  it('rate-limits a burst from one client', async () => {
    const d = deps(null, 1);
    const req = () =>
      new Request(`${ORIGIN}/api/air?lat=28.61&lon=77.21`, {
        headers: { 'x-forwarded-for': '1.2.3.4' },
      });
    expect((await handleAir(req(), d)).status).toBe(200);
    expect((await handleAir(req(), d)).status).toBe(429);
  });
});

describe('GET /api/places', () => {
  it('returns only Indian places', async () => {
    const res = await handlePlaces(new Request(`${ORIGIN}/api/places?q=pune`), deps());
    expect(await res.json()).toEqual({
      places: [{ name: 'Pune', region: 'Maharashtra', latitude: 18.52, longitude: 73.86 }],
    });
  });

  it('needs at least two letters', async () => {
    expect((await handlePlaces(new Request(`${ORIGIN}/api/places?q=a`), deps())).status).toBe(400);
  });
});

const draft = {
  members: [{ name: 'Asha', age: 36, persona: 'parent' }],
  activities: [
    {
      memberIndex: 0,
      label: 'Walk',
      setting: 'outdoor',
      intensity: 'moderate',
      startHour: 7,
      durationMin: 30,
      flexible: true,
    },
    {
      memberIndex: 4,
      label: 'Ghost',
      setting: 'home',
      intensity: 'light',
      startHour: 9,
      durationMin: 30,
      flexible: false,
    },
  ],
  commute: null,
};

describe('POST /api/routine', () => {
  it('returns a validated draft and drops activities for unknown members', async () => {
    const gen: Generate = () => Promise.resolve(JSON.stringify(draft));
    const res = await handleRoutine(
      post('/api/routine', { text: 'I walk at 7 every morning for half an hour.' }),
      deps(gen),
    );
    const body = (await res.json()) as { ok: boolean; draft: typeof draft };
    expect(body.ok).toBe(true);
    expect(body.draft.activities).toHaveLength(1);
  });

  it('reports AI unavailable instead of failing', async () => {
    const res = await handleRoutine(
      post('/api/routine', { text: 'I walk at 7 every morning.' }),
      deps(null),
    );
    expect(await res.json()).toEqual({ ok: false, reason: 'ai-unavailable' });
  });

  it('rejects wrong content type, bad JSON, oversize bodies and cross-site calls', async () => {
    const d = deps();
    const plain = new Request(`${ORIGIN}/api/routine`, {
      method: 'POST',
      body: 'x',
      headers: { 'content-type': 'text/plain' },
    });
    expect((await handleRoutine(plain, d)).status).toBe(415);
    expect((await handleRoutine(post('/api/routine', '{bad'), d)).status).toBe(400);
    expect((await handleRoutine(post('/api/routine', { text: 'x'.repeat(5000) }), d)).status).toBe(
      413,
    );
    expect((await handleRoutine(post('/api/routine', { text: 'short' }), d)).status).toBe(400);
    expect(
      (
        await handleRoutine(
          post('/api/routine', { text: 'valid text here' }, { origin: 'https://evil.example' }),
          d,
        )
      ).status,
    ).toBe(403);
  });
});

const explainBody = {
  language: 'en',
  facts: [
    { id: 'window.bestHour', label: 'Best hour', value: 15, unit: 'hour', kind: 'calculated' },
  ],
  recommendations: [
    {
      id: 'indoor.window',
      area: 'indoor',
      template: 'Air the room at {{window.bestHour}}.',
      factIds: ['window.bestHour'],
    },
    { id: 'persona.senior', area: 'routine', template: 'Prefer indoor movement.', factIds: [] },
  ],
};

describe('POST /api/explain', () => {
  it('keeps AI text that obeys the number rule and replaces text that does not', async () => {
    const gen: Generate = () =>
      Promise.resolve(
        JSON.stringify({
          items: [
            {
              id: 'indoor.window',
              text: 'Open the window at {{window.bestHour}}, when the air is cleanest.',
            },
            { id: 'persona.senior', text: 'The AQI is 999, stay in.' },
          ],
        }),
      );
    const body = (await (
      await handleExplain(post('/api/explain', explainBody), deps(gen))
    ).json()) as {
      items: { id: string; source: string; text: string }[];
      model: string;
    };
    expect(body.items.map((i) => i.source)).toEqual(['gemini', 'template']);
    expect(body.items[1]?.text).toBe('Prefer indoor movement.');
    expect(body.model).toBe('gemini-3.5-flash-lite');
  });

  it('falls back to templates without AI', async () => {
    const body = (await (
      await handleExplain(post('/api/explain', explainBody), deps(null))
    ).json()) as {
      items: { source: string }[];
      model: null;
    };
    expect(body.items.every((i) => i.source === 'template')).toBe(true);
    expect(body.model).toBeNull();
  });

  it('rejects unknown fields', async () => {
    const res = await handleExplain(post('/api/explain', { ...explainBody, extra: 1 }), deps());
    expect(res.status).toBe(400);
  });
});

describe('GET /api/health', () => {
  it('reports which services are configured without exposing keys', async () => {
    expect(await handleHealth(deps()).json()).toEqual({ ok: true, ai: false, measuredData: true });
  });
});

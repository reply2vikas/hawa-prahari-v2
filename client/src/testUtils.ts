/** Shared helpers for UI tests: a fake API that answers like the real routes. */
import { vi } from 'vitest';
import type { AirData } from '../../shared/apiSchemas.js';
import { NOW, openMeteoBody } from '../../shared/testFixtures.js';

export { NOW };

export function airFor(latitude: number, longitude: number, measured = true): AirData {
  return {
    location: { latitude, longitude },
    measured: measured
      ? {
          stationName: `Station near ${latitude}`,
          provider: 'CPCB',
          distanceKm: 2.4,
          observedAt: '2026-11-25T06:00:00Z',
          freshness: 'fresh',
          values: { pm25: 245, pm10: 390 },
        }
      : null,
    measuredStatus: measured ? 'ok' : 'none-nearby',
    model: {
      gridLatitude: latitude,
      gridLongitude: longitude,
      timezone: 'Asia/Kolkata',
      current: { time: '2026-11-25T12:00', pm25: 210, pm10: 320 },
      times: openMeteoBody.hourly.time,
      pm25: openMeteoBody.hourly.pm2_5,
      pm10: openMeteoBody.hourly.pm10,
    },
    retrievedAt: '2026-11-25T06:30:00Z',
  };
}

type Handler = (url: URL, init?: RequestInit) => unknown;

/** Install a fake fetch; returns the list of requested URLs. */
export function mockApi(handlers: Record<string, Handler>): string[] {
  const calls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string, init?: RequestInit) => {
      const url = new URL(input, 'http://localhost');
      calls.push(url.pathname + url.search);
      const handler = handlers[url.pathname];
      if (!handler) return Promise.resolve(new Response('{}', { status: 404 }));
      const body = handler(url, init);
      if (body instanceof Response) return Promise.resolve(body);
      return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
    }),
  );
  return calls;
}

export const defaultHandlers: Record<string, Handler> = {
  '/api/air': (url) =>
    airFor(Number(url.searchParams.get('lat')), Number(url.searchParams.get('lon'))),
  '/api/places': () => ({
    places: [{ name: 'Pune', region: 'Maharashtra', latitude: 18.52, longitude: 73.86 }],
  }),
  '/api/explain': (_url, init) => {
    const body = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as {
      recommendations: { id: string; template: string }[];
    };
    return {
      model: 'gemini-3.5-flash-lite',
      items: body.recommendations.map((r) => ({ id: r.id, text: r.template, source: 'gemini' })),
    };
  },
};

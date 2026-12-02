import { describe, expect, it } from 'vitest';
import { createAirCache, getAir, type AirDeps } from './air';
import { normalise } from './openaq';
import {
  fakeFetch,
  NOW,
  openaqLatest,
  openaqLocations,
  openMeteoBody,
} from '../shared/testFixtures';

const routes = {
  'air-quality-api.open-meteo.com': openMeteoBody,
  '/v3/locations/1/latest': openaqLatest,
  '/v3/locations?': openaqLocations,
};

function deps(overrides: Partial<AirDeps> = {}): AirDeps {
  const now = () => NOW;
  return {
    fetch: fakeFetch(routes),
    openaqKey: 'test',
    now,
    cache: createAirCache(now),
    ...overrides,
  };
}

const delhi = { latitude: 28.61394, longitude: 77.20902 };

describe('getAir', () => {
  it('returns the nearest fresh measured station and the model forecast', async () => {
    const air = await getAir(deps(), delhi);
    expect(air.measuredStatus).toBe('ok');
    expect(air.measured?.stationName).toBe('ITO, Delhi - CPCB');
    expect(air.measured?.provider).toBe('CPCB');
    expect(air.measured?.values.pm25).toBe(245);
    expect(air.measured?.values.co).toBeCloseTo(2.29, 2);
    expect(air.model?.pm25).toHaveLength(48);
  });

  it('rounds the location to about 1 km before calling providers', async () => {
    const calls: string[] = [];
    const air = await getAir(deps({ fetch: fakeFetch(routes, calls) }), delhi);
    expect(air.location).toEqual({ latitude: 28.61, longitude: 77.21 });
    expect(calls.some((c) => c.includes('28.61394'))).toBe(false);
  });

  it('skips OpenAQ without a key and says so', async () => {
    const air = await getAir(deps({ openaqKey: undefined }), delhi);
    expect(air.measuredStatus).toBe('not-configured');
    expect(air.model).not.toBeNull();
  });

  it('shows the network name when OpenAQ reports the provider as N/A', async () => {
    const onlyFar = { results: openaqLocations.results.filter((l) => l.id === 2) };
    const latest = {
      results: [{ value: 150, sensorsId: 20, datetime: { utc: '2026-11-25T06:00:00Z' } }],
    };
    const air = await getAir(
      deps({
        fetch: fakeFetch({
          ...routes,
          '/v3/locations/2/latest': latest,
          '/v3/locations?': onlyFar,
        }),
      }),
      delhi,
    );
    expect(air.measured?.provider).toBe('OpenAQ network');
  });

  it('reports no station nearby when none reported recently', async () => {
    const air = await getAir(
      deps({ fetch: fakeFetch({ ...routes, '/v3/locations?': { results: [] } }) }),
      delhi,
    );
    expect(air.measuredStatus).toBe('none-nearby');
  });

  it('keeps the model forecast when OpenAQ is down', async () => {
    const down = fakeFetch({ 'air-quality-api.open-meteo.com': openMeteoBody });
    const air = await getAir(deps({ fetch: down }), delhi);
    expect(air.measuredStatus).toBe('unavailable');
    expect(air.model?.current.pm25).toBe(210.5);
  });

  it('fails with 502 when every provider is down', async () => {
    await expect(getAir(deps({ fetch: fakeFetch({}) }), delhi)).rejects.toMatchObject({
      status: 502,
    });
  });

  it('never reports a stale reading as now', async () => {
    const old = {
      results: openaqLatest.results.map((r) => ({
        ...r,
        datetime: { utc: '2026-11-24T06:00:00Z' },
      })),
    };
    const air = await getAir(
      deps({ fetch: fakeFetch({ ...routes, '/v3/locations/1/latest': old }) }),
      delhi,
    );
    expect(air.measured).toBeNull();
  });

  it('serves repeat requests from the cache', async () => {
    const calls: string[] = [];
    const d = deps({ fetch: fakeFetch(routes, calls) });
    await getAir(d, delhi);
    const count = calls.length;
    await getAir(d, delhi);
    expect(calls.length).toBe(count);
  });
});

describe('normalise', () => {
  it('converts ppm gases to CPCB units and rejects unknown units', () => {
    expect(normalise('no2', 0.1, 'ppm')).toBeCloseTo(188.2, 1);
    expect(normalise('co', 1500, 'µg/m³')).toBe(1.5);
    expect(normalise('pm25', 10, 'ppm')).toBeNull();
    expect(normalise('pm25', -1, 'µg/m³')).toBeNull();
  });
});

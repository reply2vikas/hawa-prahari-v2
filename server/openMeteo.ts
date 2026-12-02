import { z } from 'zod';
import type { LatLon } from '../shared/geo.js';
import { fetchJson, type FetchFn } from './upstream.js';

const HOURLY = [
  'pm2_5',
  'pm10',
  'nitrogen_dioxide',
  'ozone',
  'sulphur_dioxide',
  'carbon_monoxide',
] as const;

const series = z.array(z.number().nullable());

const ForecastSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  current: z.object({
    time: z.string(),
    pm2_5: z.number().nullable(),
    pm10: z.number().nullable(),
  }),
  hourly_units: z.object({
    pm2_5: z.string().refine((u) => u.includes('g/m'), 'PM2.5 must be in µg/m³'),
  }),
  hourly: z.object({
    time: z.array(z.string()),
    pm2_5: series,
    pm10: series,
    nitrogen_dioxide: series,
    ozone: series,
    sulphur_dioxide: series,
    carbon_monoxide: series,
  }),
});

export interface ModelForecast {
  gridLatitude: number;
  gridLongitude: number;
  timezone: string;
  current: { time: string; pm25: number | null; pm10: number | null };
  times: string[];
  pm25: (number | null)[];
  pm10: (number | null)[];
}

/** CAMS model forecast from Open-Meteo: hourly, 2 days, local (IST) times. No API key. */
export async function fetchModelForecast(fetchFn: FetchFn, at: LatLon): Promise<ModelForecast> {
  const params = new URLSearchParams({
    latitude: String(at.latitude),
    longitude: String(at.longitude),
    hourly: HOURLY.join(','),
    current: 'pm2_5,pm10',
    timezone: 'Asia/Kolkata',
    forecast_days: '2',
  });
  const raw = await fetchJson(
    fetchFn,
    `https://air-quality-api.open-meteo.com/v1/air-quality?${params.toString()}`,
    {
      timeoutMs: 8000,
    },
  );
  const data = ForecastSchema.parse(raw);
  return {
    gridLatitude: data.latitude,
    gridLongitude: data.longitude,
    timezone: data.timezone,
    current: { time: data.current.time, pm25: data.current.pm2_5, pm10: data.current.pm10 },
    times: data.hourly.time,
    pm25: data.hourly.pm2_5,
    pm10: data.hourly.pm10,
  };
}

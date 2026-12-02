/** Recorded-shape upstream responses for tests. Never used by the running app. */

export const NOW = Date.parse('2026-11-25T06:30:00Z'); // 12:00 IST

const times = Array.from(
  { length: 48 },
  (_, i) => `2026-11-${i < 24 ? 25 : 26}T${String(i % 24).padStart(2, '0')}:00`,
);
const series = (base: number) =>
  times.map((_, i) => base + (i % 24 >= 13 && i % 24 <= 16 ? -100 : 0));

export const openMeteoBody = {
  latitude: 28.6,
  longitude: 77.2,
  timezone: 'Asia/Kolkata',
  current: { time: '2026-11-25T12:00', pm2_5: 210.5, pm10: 320.1 },
  hourly_units: { pm2_5: 'μg/m³' },
  hourly: {
    time: times,
    pm2_5: series(220),
    pm10: series(330),
    nitrogen_dioxide: series(60),
    ozone: series(40),
    sulphur_dioxide: series(15),
    carbon_monoxide: series(1500),
  },
};

export const openaqLocations = {
  results: [
    {
      id: 2,
      name: 'Far station',
      coordinates: { latitude: 28.75, longitude: 77.3 },
      provider: { name: 'N/A' },
      datetimeLast: { utc: '2026-11-25T06:00:00Z' },
      sensors: [{ id: 20, parameter: { name: 'pm25', units: 'µg/m³' } }],
    },
    {
      id: 1,
      name: 'ITO, Delhi - CPCB',
      coordinates: { latitude: 28.63, longitude: 77.24 },
      provider: { name: 'CPCB' },
      datetimeLast: { utc: '2026-11-25T06:00:00Z' },
      sensors: [
        { id: 10, parameter: { name: 'pm25', units: 'µg/m³' } },
        { id: 11, parameter: { name: 'pm10', units: 'µg/m³' } },
        { id: 12, parameter: { name: 'co', units: 'ppm' } },
        { id: 13, parameter: { name: 'temperature', units: 'c' } },
      ],
    },
    {
      id: 3,
      name: 'Silent station',
      coordinates: { latitude: 28.61, longitude: 77.21 },
      provider: null,
      datetimeLast: { utc: '2026-11-20T06:00:00Z' },
      sensors: [],
    },
  ],
};

export const openaqLatest = {
  results: [
    { value: 245, sensorsId: 10, datetime: { utc: '2026-11-25T06:00:00Z' } },
    { value: 390, sensorsId: 11, datetime: { utc: '2026-11-25T06:00:00Z' } },
    { value: 2, sensorsId: 12, datetime: { utc: '2026-11-25T06:00:00Z' } },
    { value: 18, sensorsId: 13, datetime: { utc: '2026-11-25T06:00:00Z' } },
  ],
};

export const geocodeBody = {
  results: [
    { name: 'Pune', latitude: 18.52, longitude: 73.86, admin1: 'Maharashtra', country_code: 'IN' },
    { name: 'Pune', latitude: 40, longitude: -100, country_code: 'US' },
  ],
};

/** Route fake fetch by URL substring. */
export function fakeFetch(
  routes: Record<string, unknown>,
  calls: string[] = [],
): (input: string, init?: RequestInit) => Promise<Response> {
  return (input) => {
    calls.push(input);
    const match = Object.entries(routes).find(([part]) => input.includes(part));
    if (!match) return Promise.resolve(new Response('not found', { status: 404 }));
    return Promise.resolve(new Response(JSON.stringify(match[1]), { status: 200 }));
  };
}

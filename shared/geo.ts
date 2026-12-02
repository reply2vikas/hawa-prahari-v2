const EARTH_RADIUS_KM = 6371;

const toRad = (deg: number): number => (deg * Math.PI) / 180;

export interface LatLon {
  latitude: number;
  longitude: number;
}

/** Great-circle distance in km (haversine). */
export function distanceKm(a: LatLon, b: LatLon): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Round to 2 decimals (about 1.1 km) so precise locations never leave the device. */
export function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Rough bounding box for India, used to reject coordinates outside the app's scope. */
export const INDIA_BOUNDS = { minLat: 6, maxLat: 38, minLon: 68, maxLon: 98 } as const;

export function inIndia(p: LatLon): boolean {
  return (
    p.latitude >= INDIA_BOUNDS.minLat &&
    p.latitude <= INDIA_BOUNDS.maxLat &&
    p.longitude >= INDIA_BOUNDS.minLon &&
    p.longitude <= INDIA_BOUNDS.maxLon
  );
}

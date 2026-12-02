import { z } from 'zod';

/** Runtime schemas for API responses, so the browser validates what it receives. */
const values = z.partialRecord(z.enum(['pm25', 'pm10', 'no2', 'o3', 'so2', 'co']), z.number());

export const AirResponseSchema = z.object({
  location: z.object({ latitude: z.number(), longitude: z.number() }),
  measured: z
    .object({
      stationName: z.string(),
      provider: z.string(),
      distanceKm: z.number(),
      observedAt: z.string(),
      freshness: z.enum(['fresh', 'delayed']),
      values,
    })
    .nullable(),
  measuredStatus: z.enum(['ok', 'none-nearby', 'unavailable', 'not-configured']),
  model: z
    .object({
      gridLatitude: z.number(),
      gridLongitude: z.number(),
      timezone: z.string(),
      current: z.object({
        time: z.string(),
        pm25: z.number().nullable(),
        pm10: z.number().nullable(),
      }),
      times: z.array(z.string()),
      pm25: z.array(z.number().nullable()),
      pm10: z.array(z.number().nullable()),
    })
    .nullable(),
  retrievedAt: z.string(),
});
export type AirData = z.infer<typeof AirResponseSchema>;

export const PlacesResponseSchema = z.object({
  places: z.array(
    z.object({ name: z.string(), region: z.string(), latitude: z.number(), longitude: z.number() }),
  ),
});

export const ExplainResponseSchema = z.object({
  items: z.array(
    z.object({ id: z.string(), text: z.string(), source: z.enum(['gemini', 'template']) }),
  ),
  model: z.string().nullable(),
});
export type ExplainResponse = z.infer<typeof ExplainResponseSchema>;

const persona = z.enum(['child', 'parent', 'senior', 'commuter', 'student']);
export const RoutineResponseSchema = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true),
    model: z.string(),
    draft: z.object({
      members: z.array(z.object({ name: z.string(), age: z.number(), persona })),
      activities: z.array(
        z.object({
          memberIndex: z.number(),
          label: z.string(),
          setting: z.enum(['home', 'outdoor', 'transit']),
          intensity: z.enum(['sleep', 'sedentary', 'light', 'moderate', 'high']),
          startHour: z.number(),
          durationMin: z.number(),
          flexible: z.boolean(),
        }),
      ),
      commute: z
        .object({
          mode: z.enum(['car', 'cab', 'auto', 'twoWheeler', 'bus', 'metro', 'cycle', 'walk']),
          oneWayKm: z.number(),
          daysPerWeek: z.number(),
        })
        .nullable(),
    }),
  }),
  z.object({ ok: z.literal(false), reason: z.string() }),
]);
export type RoutineResponse = z.infer<typeof RoutineResponseSchema>;
export type RoutineDraftData = Extract<RoutineResponse, { ok: true }>['draft'];

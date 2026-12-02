import type { RoomAssumptions } from './indoor.js';
import type { SourceId } from './sources.js';

export interface Assumption {
  id: string;
  label: string;
  value: number;
  unit: string;
  source: SourceId;
}

/** Default home: a two-bedroom flat of about 54 m² with a 2.8 m ceiling. Users can change every value. */
export const DEFAULT_ROOM: RoomAssumptions = {
  volumeM3: 150,
  aerClosed: 0.35,
  aerOpen: 3,
  penetration: 0.8,
  depositionPerH: 0.2,
  purifierCadr: 0,
};

/** CO2 generation per person, L/s (Persily & de Jonge 2017, Table 5: residence and adult bedroom). */
export const CO2_AWAKE_LS = 0.004;
export const CO2_ASLEEP_LS = 0.0036;

/** CO2 level widely used as a ventilation-adequacy marker. It is not a health limit. */
export const CO2_VENTILATION_MARKER_PPM = 1000;

/**
 * Indoor PM2.5 source rates in µg/h. Cooking uses the geometric-mean source strength reported for
 * homes (0.73 mg/min); incense and mosquito coils use the geometric mean of published ranges
 * (5–250 mg/h and 36.2–88.6 mg/h). Real values vary by product and by stove.
 */
export const INDOOR_SOURCES = {
  cooking: { label: 'Cooking (frying, tadka)', ugPerH: 43_800 },
  incense: { label: 'Incense / dhoop', ugPerH: 35_400 },
  coil: { label: 'Mosquito coil', ugPerH: 56_600 },
} as const;
export type IndoorSourceId = keyof typeof INDOOR_SOURCES;

/** Night hours used for CO2 generation while asleep (local time). */
export const SLEEP_HOURS: readonly number[] = [22, 23, 0, 1, 2, 3, 4, 5];

export const ROOM_ASSUMPTIONS: readonly Assumption[] = [
  {
    id: 'aerClosed',
    label: 'Air exchange, windows shut',
    value: 0.35,
    unit: '/h',
    source: 'persily',
  },
  { id: 'aerOpen', label: 'Air exchange, window open', value: 3, unit: '/h', source: 'product' },
  {
    id: 'penetration',
    label: 'Outdoor PM2.5 getting inside',
    value: 0.8,
    unit: 'fraction',
    source: 'chenZhao',
  },
  { id: 'deposition', label: 'PM2.5 settling indoors', value: 0.2, unit: '/h', source: 'chenZhao' },
  {
    id: 'co2Awake',
    label: 'CO2 per person, awake',
    value: CO2_AWAKE_LS,
    unit: 'L/s',
    source: 'persily',
  },
  {
    id: 'co2Asleep',
    label: 'CO2 per person, asleep',
    value: CO2_ASLEEP_LS,
    unit: 'L/s',
    source: 'persily',
  },
];

/** Travel modes Hawa Prahari compares. */
export const MODES = {
  car: { label: 'Private car', gPerPkm: 87.73, active: false },
  cab: { label: 'Cab / taxi', gPerPkm: 98.58, active: false },
  auto: { label: 'Auto-rickshaw', gPerPkm: 64.1, active: false },
  twoWheeler: { label: 'Two-wheeler', gPerPkm: 41.29, active: false },
  bus: { label: 'Bus', gPerPkm: 29.48, active: false },
  metro: { label: 'Metro', gPerPkm: 29.29, active: false },
  cycle: { label: 'Cycle', gPerPkm: 0, active: true },
  walk: { label: 'Walk', gPerPkm: 0, active: true },
} as const;
// Factors: TERI (2023), g CO2 per passenger-km in Delhi; metro uses TERI's upper bound.

export type Mode = keyof typeof MODES;

export interface Commute {
  mode: Mode;
  oneWayKm: number;
  daysPerWeek: number;
}

const WEEKS_PER_MONTH = 52 / 12;

/** Monthly passenger-km for a round-trip commute. */
export function monthlyKm(commute: Commute): number {
  return Math.max(0, commute.oneWayKm) * 2 * Math.max(0, commute.daysPerWeek) * WEEKS_PER_MONTH;
}

/** Monthly CO2 for a commute, kg. */
export function monthlyCo2Kg(commute: Commute): number {
  return (monthlyKm(commute) * MODES[commute.mode].gPerPkm) / 1000;
}

export interface SwapResult {
  mode: Mode;
  monthlyCo2Kg: number;
  savedKg: number;
}

/** Compare the current commute with every other mode over the same distance and days. */
export function compareModes(commute: Commute): SwapResult[] {
  const baseline = monthlyCo2Kg(commute);
  return (Object.keys(MODES) as Mode[])
    .filter((mode) => mode !== commute.mode)
    .map((mode) => {
      const co2 = monthlyCo2Kg({ ...commute, mode });
      return { mode, monthlyCo2Kg: co2, savedKg: baseline - co2 };
    })
    .sort((a, b) => b.savedKg - a.savedKg);
}

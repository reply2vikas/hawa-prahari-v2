import type { Member } from './types.js';

/** `unknown` means no PM2.5 or PM10 reading was available; it is never treated as clean air. */
export type PrecautionLevel = 'unknown' | 'none' | 'minor' | 'moderate' | 'severe';

/**
 * Hawa Prahari's own precaution levels on the indicative index. They are a product rule, not CPCB
 * categories or medical thresholds. Households with a child under 12 or a member aged 60+ move
 * up one step sooner.
 */
const THRESHOLDS = {
  general: { minor: 101, moderate: 201, severe: 401 },
  sensitive: { minor: 51, moderate: 101, severe: 301 },
} as const;

export function isSensitive(member: Pick<Member, 'age'>): boolean {
  return member.age < 12 || member.age >= 60;
}

export function precautionLevel(index: number, sensitive: boolean): PrecautionLevel {
  const t = sensitive ? THRESHOLDS.sensitive : THRESHOLDS.general;
  if (index >= t.severe) return 'severe';
  if (index >= t.moderate) return 'moderate';
  if (index >= t.minor) return 'minor';
  return 'none';
}

/** Household level for an index; `null` (no usable reading) gives `unknown`, not `none`. */
export function householdPrecaution(
  index: number | null,
  members: readonly Member[],
): PrecautionLevel {
  if (index === null) return 'unknown';
  return precautionLevel(index, members.some(isSensitive));
}

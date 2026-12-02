import type { Fact } from './types.js';

/** Format a fact value for display. Hours render as 24-hour clock times. */
export function formatFact(fact: Pick<Fact, 'value' | 'unit'>): string {
  switch (fact.unit) {
    case 'hour':
      return `${String(Math.round(fact.value) % 24).padStart(2, '0')}:00`;
    case 'kg CO2':
      return `${fact.value.toFixed(1)} kg CO2`;
    case 'hours':
      return `${Math.round(fact.value)} h`;
    default:
      return `${Math.round(fact.value).toLocaleString('en-IN')} ${fact.unit}`;
  }
}

const PLACEHOLDER = /\{\{([a-zA-Z0-9_.-]+)\}\}/g;
const DIGIT = /[0-9०-९]/;
/** Pollutant names contain digits but are not numbers. */
const POLLUTANT_NAMES = /PM2\.5|PM10|CO2|NO2|SO2|O3/gi;

/** Fact ids referenced as {{id}} in a text. */
export function placeholders(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER)].map((m) => m[1] ?? '');
}

/**
 * The number rule: explanation text may contain numbers only through {{factId}} placeholders
 * that point at computed facts. Returns the problems found (empty = valid).
 */
export function checkNumberRule(text: string, factIds: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  for (const id of placeholders(text)) {
    if (!factIds.has(id)) problems.push(`unknown fact "${id}"`);
  }
  if (DIGIT.test(text.replace(PLACEHOLDER, '').replace(POLLUTANT_NAMES, '')))
    problems.push('number written outside a fact');
  return problems;
}

/** Replace {{factId}} with the formatted fact value. Unknown ids render as an em dash. */
export function renderWithFacts(text: string, facts: readonly Fact[]): string {
  const byId = new Map(facts.map((f) => [f.id, f]));
  return text.replace(PLACEHOLDER, (_, id: string) => {
    const fact = byId.get(id);
    return fact ? formatFact(fact) : '—';
  });
}

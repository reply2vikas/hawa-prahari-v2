import { describe, expect, it } from 'vitest';
import { checkNumberRule, formatFact, placeholders, renderWithFacts } from './format.js';
import type { Fact } from './types.js';

const facts: Fact[] = [
  { id: 'a', label: 'A', value: 15, unit: 'hour', kind: 'calculated', source: 'product' },
  { id: 'b', label: 'B', value: 1234.4, unit: 'µg', kind: 'calculated', source: 'epaEfh' },
  { id: 'c', label: 'C', value: 12.345, unit: 'kg CO2', kind: 'calculated', source: 'teri' },
  { id: 'd', label: 'D', value: 3, unit: 'hours', kind: 'model', source: 'persily' },
];

describe('formatFact', () => {
  it('formats hours, masses, CO2 and durations', () => {
    expect(facts.map(formatFact)).toEqual(['15:00', '1,234 µg', '12.3 kg CO2', '3 h']);
  });
});

describe('number rule', () => {
  const ids = new Set(facts.map((f) => f.id));

  it('accepts text whose numbers come only from known facts', () => {
    expect(checkNumberRule('Air the room at {{a}}; you avoid {{b}}.', ids)).toEqual([]);
  });

  it('rejects digits written by the model', () => {
    expect(checkNumberRule('Air the room at 3 pm.', ids)).toContain(
      'number written outside a fact',
    );
  });

  it('rejects Devanagari digits too', () => {
    expect(checkNumberRule('खिड़की ३ बजे खोलें', ids)).toHaveLength(1);
  });

  it('rejects unknown fact ids', () => {
    expect(checkNumberRule('Index is {{made.up}}', ids)).toEqual(['unknown fact "made.up"']);
  });

  it('lists placeholders and renders them', () => {
    expect(placeholders('{{a}} and {{b}}')).toEqual(['a', 'b']);
    expect(renderWithFacts('{{a}} / {{zzz}}', facts)).toBe('15:00 / —');
  });
});

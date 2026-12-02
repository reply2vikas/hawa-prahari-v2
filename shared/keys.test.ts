import { describe, expect, it } from 'vitest';
import { isKeyOf, keysOf } from './keys';

const TABLE = { car: 1, bus: 2 } as const;

describe('keys', () => {
  it('accepts real keys and rejects anything else, including inherited names', () => {
    expect(isKeyOf(TABLE, 'car')).toBe(true);
    expect(isKeyOf(TABLE, 'boat')).toBe(false);
    expect(isKeyOf(TABLE, 'toString')).toBe(false);
  });

  it('lists own keys in order', () => {
    expect(keysOf(TABLE)).toEqual(['car', 'bus']);
  });
});

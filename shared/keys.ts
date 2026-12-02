/**
 * Runtime-checked keys of a lookup table. These replace `value as Key` casts: a string from a
 * form control or a JSON payload is narrowed only after it is confirmed to be a real key.
 */
export function isKeyOf<T extends object>(map: T, key: string): key is Extract<keyof T, string> {
  return Object.hasOwn(map, key);
}

/** The table's own string keys, typed without a cast. */
export function keysOf<T extends object>(map: T): Extract<keyof T, string>[] {
  return Object.keys(map).filter((key): key is Extract<keyof T, string> => isKeyOf(map, key));
}

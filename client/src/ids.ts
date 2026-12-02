/**
 * Fresh ids for new members, activities and AI drafts. Generated in event handlers and passed in
 * actions, so the reducer itself stays pure (same state + action = same result).
 */
export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

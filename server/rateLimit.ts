/**
 * Fixed-window rate limiter kept in memory. On serverless platforms each instance keeps its own
 * counts, so this is a per-instance limit (documented in SECURITY.md), not a global one.
 */
export interface RateLimiter {
  allow(key: string): boolean;
}

export function createRateLimiter(options: {
  limit: number;
  windowMs: number;
  now: () => number;
}): RateLimiter {
  const windows = new Map<string, { start: number; count: number }>();
  return {
    allow(key) {
      const now = options.now();
      const current = windows.get(key);
      if (!current || now - current.start >= options.windowMs) {
        if (windows.size > 5000) windows.clear();
        windows.set(key, { start: now, count: 1 });
        return true;
      }
      current.count += 1;
      return current.count <= options.limit;
    },
  };
}

import { createAirCache } from './air.js';
import { googleGenerate } from './gemini.js';
import type { Deps } from './handlers.js';
import { createRateLimiter } from './rateLimit.js';

let instance: Deps | undefined;

/** Production dependencies, created once per serverless instance. Keys come from the environment only. */
export function productionDeps(): Deps {
  if (instance) return instance;
  const now = (): number => Date.now();
  const geminiKey = process.env.GEMINI_API_KEY;
  instance = {
    fetch: (input, init) => fetch(input, init),
    openaqKey: process.env.OPENAQ_API_KEY,
    now,
    cache: createAirCache(now),
    generate: geminiKey ? googleGenerate(geminiKey) : null,
    dataLimiter: createRateLimiter({ limit: 60, windowMs: 60_000, now }),
    aiLimiter: createRateLimiter({ limit: 10, windowMs: 60_000, now }),
  };
  return instance;
}

import { productionDeps } from '../server/deps.js';
import { handleHealth } from '../server/handlers.js';

export function GET(): Response {
  return handleHealth(productionDeps());
}

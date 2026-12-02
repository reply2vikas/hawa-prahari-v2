import { productionDeps } from '../server/deps.js';
import { handleAir } from '../server/handlers.js';

export function GET(request: Request): Promise<Response> {
  return handleAir(request, productionDeps());
}

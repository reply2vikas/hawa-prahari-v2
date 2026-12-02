import { productionDeps } from '../server/deps.js';
import { handlePlaces } from '../server/handlers.js';

export function GET(request: Request): Promise<Response> {
  return handlePlaces(request, productionDeps());
}

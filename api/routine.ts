import { productionDeps } from '../server/deps.js';
import { handleRoutine } from '../server/handlers.js';

export function POST(request: Request): Promise<Response> {
  return handleRoutine(request, productionDeps());
}

import { productionDeps } from '../server/deps.js';
import { handleExplain } from '../server/handlers.js';

export function POST(request: Request): Promise<Response> {
  return handleExplain(request, productionDeps());
}

import { HttpError } from './http.js';

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

/** GET a JSON document from a fixed upstream with a timeout. Upstream failures become 502. */
export async function fetchJson(
  fetchFn: FetchFn,
  url: string,
  options: { timeoutMs: number; headers?: Record<string, string> },
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetchFn(url, {
      headers: { accept: 'application/json', ...options.headers },
      signal: AbortSignal.timeout(options.timeoutMs),
    });
  } catch {
    throw new HttpError(502, 'Air data provider did not respond.');
  }
  if (!response.ok) throw new HttpError(502, 'Air data provider returned an error.');
  return (await response.json()) as unknown;
}

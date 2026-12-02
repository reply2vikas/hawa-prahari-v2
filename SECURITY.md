# Security

## Reporting

Please report security issues privately to hello@vikasksharma.in rather than opening a public issue.

## Threat model

| Threat                                      | Mitigation                                                                                                                                                           | Where                                                                              |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| API key leakage                             | Keys read only from server environment variables; never sent to the browser or to Gemini prompts; `.env*` git-ignored                                                | [`server/deps.ts`](server/deps.ts)                                                 |
| Prompt injection via routine text or labels | User text wrapped in data tags with tag characters neutralised; system instruction to ignore embedded instructions; schema-constrained output; strict zod validation | [`server/gemini.ts`](server/gemini.ts), [`server/routine.ts`](server/routine.ts)   |
| AI inventing numbers (e.g. a "safe" AQI)    | Number rule: model text may contain numbers only as placeholders for computed facts; violations fall back to built-in wording                                        | [`shared/format.ts`](shared/format.ts), [`server/explain.ts`](server/explain.ts)   |
| AI changing user data silently              | Routine drafts apply only after the user approves                                                                                                                    | [`client/src/components/RoutineInput.tsx`](client/src/components/RoutineInput.tsx) |
| XSS                                         | React text rendering only, no HTML injection; CSP `script-src 'self'`, `style-src 'self'`, no inline code                                                            | [`vercel.json`](vercel.json)                                                       |
| Clickjacking                                | `frame-ancestors 'none'`, `X-Frame-Options: DENY`                                                                                                                    | [`vercel.json`](vercel.json)                                                       |
| Oversized or malformed requests             | JSON content-type check, 4 KB / 32 KB body caps, zod `strictObject`                                                                                                  | [`server/http.ts`](server/http.ts), [`server/handlers.ts`](server/handlers.ts)     |
| Abuse / cost exhaustion                     | Per-client limits: 60 data requests and 10 AI requests per minute; server and CDN caching                                                                            | [`server/rateLimit.ts`](server/rateLimit.ts)                                       |
| Cross-site use of AI routes                 | Same-origin check on POST routes                                                                                                                                     | [`server/http.ts`](server/http.ts)                                                 |
| Location privacy                            | Device location rounded to ~1 km in the browser and again on the server; nothing stored server-side                                                                  | [`shared/geo.ts`](shared/geo.ts)                                                   |
| Information leakage in errors               | Generic error messages; upstream details never returned                                                                                                              | [`server/http.ts`](server/http.ts)                                                 |
| Vulnerable dependencies and unsafe code     | Few runtime dependencies, `npm audit` in CI, Dependabot, CodeQL scanning, dependency review on pull requests                                                         | [`.github/`](.github)                                                              |

## Known limits

- Rate limits are kept in memory per serverless instance, so they are not global across instances.
- The same-origin check relies on the browser's `Origin` header; non-browser clients are limited by rate limits only.

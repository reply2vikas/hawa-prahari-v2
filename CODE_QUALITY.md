# Code Quality

How the code is organised and which tool enforces each rule. Everything here is checked by `npm run check` and in CI.

## Layers

A module may import only from its own layer or a layer below it.

| Layer | Folder        | Holds                                                                                             | May import                        |
| ----- | ------------- | ------------------------------------------------------------------------------------------------- | --------------------------------- |
| 1     | `shared/`     | Pure engine: types, zod schemas, formulas, cited constants. No network, clock or DOM.             | `zod`, other `shared/` files      |
| 2     | `server/`     | Provider adapters (OpenAQ, Open-Meteo), Gemini client, route handlers on Web `Request`/`Response` | `shared/`, `zod`, `@google/genai` |
| 3     | `api/`        | One thin Vercel function per route; wires production dependencies                                 | `server/`                         |
| 2     | `client/src/` | React UI, hooks, typed API client                                                                 | `shared/`, React                  |

`client/` never imports `server/`. Dependencies (`fetch`, the clock, Gemini) are passed in, so every module is testable without the network ([`server/handlers.ts`](server/handlers.ts), [`server/deps.ts`](server/deps.ts)).

## Rules and where they are enforced

| Rule                                                                                        | Enforced by                                                                                                                                    |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`  | [`tsconfig.base.json`](tsconfig.base.json), `npm run typecheck`                                                                                |
| typescript-eslint `strictTypeChecked` + `stylisticTypeChecked`, React hooks rules           | [`eslint.config.js`](eslint.config.js)                                                                                                         |
| Complexity ≤ 10, nesting ≤ 3, ≤ 3 parameters, ≤ 80 lines per function, ≤ 250 lines per file | [`eslint.config.js`](eslint.config.js), `--max-warnings=0`                                                                                     |
| One format                                                                                  | Prettier, 100 columns ([`.prettierrc.json`](.prettierrc.json))                                                                                 |
| Validate at every boundary                                                                  | zod on requests, provider responses, Gemini output, and API responses in the browser ([`shared/apiSchemas.ts`](shared/apiSchemas.ts))          |
| No unexplained numbers                                                                      | Every displayed number is a `Fact` with unit, kind and source ([`shared/types.ts`](shared/types.ts), [`shared/sources.ts`](shared/sources.ts)) |
| No unchecked casts on input                                                                 | Form values and JSON are narrowed with runtime guards ([`shared/keys.ts`](shared/keys.ts)) or zod, never `value as Type`                       |
| One set of input limits                                                                     | [`shared/limits.ts`](shared/limits.ts) is used by the Gemini schema, the reducer and every form control                                        |
| Pure state transitions                                                                      | Ids are generated in event handlers and passed in actions ([`client/src/ids.ts`](client/src/ids.ts)); the reducer reads no clock or counter    |
| Missing data is never "clean air"                                                           | No PM reading gives precaution level `unknown` ([`shared/precaution.ts`](shared/precaution.ts)), which never alerts                            |
| Conventional commits                                                                        | Git history (`feat(scope): …`, `test: …`, `docs: …`)                                                                                           |

## Design choices that keep it small

- Two runtime dependencies besides React: `zod` and `@google/genai`. Security headers, caching and rate limits are a few lines each, with tests.
- The engine is a set of small pure functions composed by one `analyse()` call ([`shared/analyse.ts`](shared/analyse.ts)); the UI only renders its result.
- Each React component owns one section; state changes go through one reducer ([`client/src/state.ts`](client/src/state.ts)).
- Decisions and their trade-offs are recorded in [docs/DECISIONS.md](docs/DECISIONS.md).

## Requirements traceability

Each part of the brief maps to the module that implements it and the tests that check it.

| #   | Requirement (Challenge 6 brief)                  | Implementation                                                                                      | Tests                                                                                               |
| --- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| R1  | Tailored to location, with live data and sources | `server/air.ts`, `server/openaq.ts`, `server/openMeteo.ts`, `client/src/components/PlacePicker.tsx` | `server/air.test.ts`, `server/handlers.test.ts`, `client/src/components/editors.test.tsx`           |
| R2  | Tailored to lifestyle (household, routine)       | `server/routine.ts` (Gemini), `client/src/state.ts`, `client/src/components/HouseholdEditor.tsx`    | `server/gemini.test.ts`, `client/src/state.test.ts`, `client/src/components/*.test.tsx`             |
| R3  | Low-emission, lower-exposure daily routines      | `shared/exposure.ts`, `shared/dayPlan.ts`                                                           | `shared/exposure.test.ts`, `shared/dayPlan.test.ts`                                                 |
| R4  | Indoor air quality hacks                         | `shared/indoor.ts`, `shared/windowPlanner.ts` (Khidki planner)                                      | `shared/indoor.test.ts`, `shared/windowPlanner.test.ts`                                             |
| R5  | Sustainable alternatives                         | `shared/transport.ts`, `client/src/components/Alternatives.tsx`                                     | `shared/transport.test.ts`                                                                          |
| R6  | Clearly explain the direct impact of choices     | `shared/recommendations.ts`, `shared/format.ts`, `server/explain.ts` (Gemini, placeholders only)    | `shared/analyse.test.ts`, `shared/format.test.ts`, `server/prompt-injection.test.ts`                |
| R7  | Severe smog: Minor/Moderate/Severe area alerts   | `shared/precaution.ts`, `shared/areaAlert.ts`, `client/src/hooks/useAreaAlert.ts`                   | `shared/precaution.test.ts`, `shared/areaAlert.test.ts`, `client/src/components/AreaAlert.test.tsx` |

## Review fixes in v2

An external code review of v1 found these issues; each fix has a regression test.

| Issue in v1                                                     | Fix                                                                  |
| --------------------------------------------------------------- | -------------------------------------------------------------------- |
| No PM reading was treated as index 0 (clean air)                | New `unknown` precaution level; never alerts                         |
| Empty forecast produced `Infinity` and hour `-1` facts          | Forecast facts are skipped when there is no forecast                 |
| "Shut all day" was reported as airing hour 0                    | Separate advice with no hour when no airing hour exists              |
| Activities past midnight lost their late minutes silently       | Durations are fitted to the plan day in the reducer, schema and form |
| Reducer generated ids from a module counter and the clock       | Ids come in with the action; the reducer is pure                     |
| `value as Type` casts on form selects                           | Runtime key guards (`isKeyOf`, `keysOf`)                             |
| Upper bounds on room and commute inputs were not enforced       | Shared `LIMITS`, clamped in the form and the reducer                 |
| A stale AI draft stayed applicable after the routine was edited | Editing the routine clears the draft                                 |
| Failed AI requests were missing from the audit log              | Failures are audited as "Request failed"                             |
| Governance showed an OpenAQ outage as "no station nearby"       | Each station status has its own wording                              |
| Unsafe cast on API error JSON                                   | zod check on the error body                                          |
| Magic numbers in the OpenAQ query                               | Named, documented constants                                          |
| 243-line household editor                                       | Split into `ActivityRow`, `MemberBlock` and `HouseholdEditor`        |

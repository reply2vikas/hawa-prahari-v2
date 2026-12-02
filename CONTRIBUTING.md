# Contributing

## Layers

| Folder        | Holds                                                                                        | May import                        |
| ------------- | -------------------------------------------------------------------------------------------- | --------------------------------- |
| `shared/`     | Pure engine: types, schemas, formulas, constants with sources. No network, no clock, no DOM. | `zod` and other `shared/` files   |
| `server/`     | Provider adapters, Gemini client, route handlers (Web `Request` → `Response`)                | `shared/`, `zod`, `@google/genai` |
| `api/`        | One thin Vercel function per route, wiring production dependencies                           | `server/`                         |
| `client/src/` | React UI, hooks, browser API client                                                          | `shared/`, React                  |

`client/` never imports `server/`. Dependencies such as `fetch`, the clock and Gemini are passed in, so tests can replace them.

## Conventions

- Files: `camelCase.ts` for modules, `PascalCase.tsx` for components; tests sit next to the code as `name.test.ts(x)`.
- Every number shown to users is a `Fact` with a unit, a kind (measured, model, calculated, assumption) and a source.
- New constants go in `shared/` with a citation in `shared/sources.ts` and `docs/METHODOLOGY.md`.
- Commits follow Conventional Commits: `feat(scope): …`, `fix(scope): …`, `test: …`, `docs: …`, `chore: …`.

## Before you push

```bash
npm run check   # typecheck, lint, format check, tests with coverage gates
npm run build
```

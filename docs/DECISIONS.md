# Design decisions

Short records of the choices that shaped the app, with the alternative that was rejected.

## 1. Code computes every number; Gemini only reads and words

- **Decision:** Gemini output may reference numbers only as `{{factId}}`; any other digit fails the check.
- **Why:** the brief's SME asked that AQI never come from the model; a placeholder rule is simple to test.
- **Rejected:** letting Gemini write numbers and comparing digits afterwards (misses wrong units, wrong person, reversed claims).

## 2. Two data sources, labelled differently

- **Decision:** OpenAQ v3 nearest station for "now"; Open-Meteo CAMS for the hourly plan and as a labelled fallback.
- **Why:** measured data where it exists; a forecast is needed to plan the day.
- **Rejected:** data.gov.in CPCB feed (its real-time resource page reported the API as unavailable); bundled sample data as "live".

## 3. Hourly, not minute-level, window advice

- **Decision:** the Khidki planner compares one-hour airing windows from 07:00 to 21:00.
- **Why:** CAMS is ~45 km and 3-hourly at source; minutes would be false precision.

## 4. Single-zone indoor model solved exactly

- **Decision:** exact exponential solution per hour, two-pass warm-up.
- **Why:** stable for any parameters, cheap, and testable with invariants; no invented starting level.
- **Rejected:** multi-room models (more inputs nobody knows) and small-step numerical integration.

## 5. Approval before AI changes anything

- **Decision:** a routine read by Gemini is shown as a draft; nothing changes until the user applies it.

## 6. Few dependencies, Web-standard handlers

- **Decision:** React, zod and `@google/genai` only at runtime; route handlers take a `Request` and return a `Response` with injected dependencies.
- **Why:** less to audit and update; handlers are unit-testable without a server.
- **Rejected:** Express + helmet on serverless (Vercel headers and small tested helpers do the same job).

## 7. Foreground area alerts only

- **Decision:** alerts use `watchPosition` while the page is open, with a labelled demo.
- **Why:** browsers do not support reliable background geofencing; promising it would fail on evaluator devices.

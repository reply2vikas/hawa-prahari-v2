# Hawa Prahari (हवा प्रहरी): your family's air-quality action companion

[![CI](https://github.com/reply2vikas/hawa-prahari-v2/actions/workflows/ci.yml/badge.svg)](https://github.com/reply2vikas/hawa-prahari-v2/actions/workflows/ci.yml)

**Live app:** [hawa-prahari-v2.vercel.app](https://hawa-prahari-v2.vercel.app) · **Demo video:** [youtu.be/Lh3s4hQN9OE](https://youtu.be/Lh3s4hQN9OE) · PromptWars Virtual, Challenge 6

**v2** applies the fixes from an external code review of [v1](https://github.com/reply2vikas/hawa-prahari) (scored 97.35); see [CODE_QUALITY.md](CODE_QUALITY.md#review-fixes-in-v2).

Hawa Prahari ("air guardian") answers one household question on a smoggy day: **when should we go out, when should we open the window, and what does each choice change for each person?** Its signature feature, the **Khidki** ("window") planner, weighs smog coming in against stale air building up and picks the best hour to air your home.

![Khidki planner: outdoor vs indoor PM2.5 and CO2 over a day, with the best hour to open the window highlighted](docs/img/khidki-planner.jpg)

## Chosen Vertical

**Challenge 6: Urban Air Quality Assistant.** _"Create a GenAI-powered assistant that helps families and communities navigate severe winter smog and urban air pollution. The application should suggest low-emission daily routines, indoor air quality hacks, and sustainable alternatives tailored to their location and lifestyle, while clearly explaining the direct impact of their choices."_

| Brief phrase                     | What the app does                                                                                       | Code                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Families and communities         | Households of up to six people: child, parent, senior, commuter, student                                | [`shared/types.ts`](shared/types.ts)                                                       |
| Low-emission daily routines      | Morning/afternoon/evening plan per person, with a cleaner hour for activities that can move             | [`shared/dayPlan.ts`](shared/dayPlan.ts)                                                   |
| Indoor air quality hacks         | Khidki planner: best and worst hour to air the home, purifier effect, cost of incense, coils and frying | [`shared/windowPlanner.ts`](shared/windowPlanner.ts)                                       |
| Sustainable alternatives         | Commute swaps with kg CO2 per month                                                                     | [`shared/transport.ts`](shared/transport.ts)                                               |
| Tailored to location             | Live air for any Indian place; Minor/Moderate/Severe alerts on entering a polluted area                 | [`server/air.ts`](server/air.ts), [`shared/areaAlert.ts`](shared/areaAlert.ts)             |
| Tailored to lifestyle            | Breathing rates by age and effort; stricter precautions with a child or senior at home                  | [`shared/exposure.ts`](shared/exposure.ts), [`shared/precaution.ts`](shared/precaution.ts) |
| Clearly explaining direct impact | Every recommendation states its numbers and its reason; Gemini rewords it in English or Hindi           | [`shared/recommendations.ts`](shared/recommendations.ts)                                   |

## Approach and Logic

- **Live data, never AI data.** Air "now" comes from the closest station that reported in the last 6 hours (OpenAQ v3, CPCB and other networks, within 25 km); the hourly plan uses the CAMS model forecast (Open-Meteo). Every reading shows its source, station, distance and time, and model values say "model estimate".
- **Code computes every number.** A pure TypeScript engine turns the air and the household into facts: indicative CPCB index, PM2.5 breathed in per activity (US EPA breathing rates), modelled indoor PM2.5 and CO2, CO2 per commute. Constants and sources: [docs/METHODOLOGY.md](docs/METHODOLOGY.md).
- **Gemini reads and explains, under rules.** It turns a Hinglish description of the day into a household draft (applied only after you approve), and rewrites advice in plain English or Hindi. It may refer to numbers only as `{{factId}}` placeholders; any digit it writes itself sends that item back to the built-in wording ([`shared/format.ts`](shared/format.ts)). Details: [docs/GENAI.md](docs/GENAI.md).
- **Honest about limits.** Indoor values are modelled, the index is indicative, and nothing is medical advice.

## How the Solution Works

```
Browser (React)                     Vercel functions                   Providers
place, household ──GET /api/air──▶ round to ~1 km, cache 10 min ──▶ OpenAQ v3 (measured, 25 km)
                                                                  └▶ Open-Meteo (CAMS hourly forecast)
shared engine: index · inhaled PM2.5 · indoor PM2.5 + CO2 · Khidki window plan · commute CO2 · alerts
facts + templates ──POST /api/explain──▶ Gemini rewords (numbers as {{factId}}) ──▶ number rule check
routine text ──POST /api/routine──▶ Gemini → zod-validated draft ──▶ you approve before anything changes
```

### Try it in two minutes

1. Open the app. The **Delhi family** sample (parent, child of 6, grandparent) loads with live air for New Delhi.
2. Read **What to do today, and why**; press **Explain with Gemini**, then **हिंदी में समझाएँ**.
3. In **Your household**, press **Use the example**, then **Read with Gemini**; check the draft and **Apply**.
4. In **Khidki planner**, switch on _Mosquito coil at 21:00_, or set a purifier CADR of 300 and tick _Run the purifier while windows are shut_.
5. Pick **Mumbai commuter**, **Lucknow senior couple** or **Bengaluru student**: different city, different advice.
6. In **Area alerts**, press **Demo: simulate entering New Delhi** (or **Alert me as I move** on a phone).
7. Open **How this advice was made** for sources, assumptions and the AI activity log.

Sample households are inputs only; the air data is always fetched live.

### Run locally

```bash
nvm use && npm ci
cp .env.example .env.local   # GEMINI_API_KEY and OPENAQ_API_KEY, both optional
npx vercel dev               # app and /api routes together
npm run check                # types, lint, format, tests with coverage gates
```

## Evidence for each judging criterion

[CODE_QUALITY.md](CODE_QUALITY.md) · [SECURITY.md](SECURITY.md) · [EFFICIENCY.md](EFFICIENCY.md) · [TESTING.md](TESTING.md) · [ACCESSIBILITY.md](ACCESSIBILITY.md) · [PROBLEM_ALIGNMENT.md](PROBLEM_ALIGNMENT.md) · design decisions: [docs/DECISIONS.md](docs/DECISIONS.md)

| Check (28 Nov 2026)                                       | Command                 | Result                                |
| --------------------------------------------------------- | ----------------------- | ------------------------------------- |
| Strict TypeScript                                         | `npm run typecheck`     | 0 errors                              |
| ESLint strict type-checked, complexity and size budgets   | `npm run lint`          | 0 warnings                            |
| Prettier                                                  | `npm run format:check`  | clean                                 |
| 199 tests: unit, property, API, prompt injection, UI, axe | `npm run test:coverage` | all pass; 98.9% lines, 86.8% branches |
| Dependency audit                                          | `npm audit`             | 0 vulnerabilities                     |

## Assumptions Made

- Indicative index: live readings, not CPCB's 24-hour (8-hour for CO and O3) averages.
- Forecast resolution: CAMS is about 45 km and 3-hourly at source, so advice is given in whole hours.
- Indoor model: one well-mixed space; defaults 150 m³, 0.35 air changes/h shut and 3/h open, 80% penetration, 0.2/h deposition; all editable ([docs/METHODOLOGY.md](docs/METHODOLOGY.md)).
- Vehicles: in-vehicle air is taken as outdoor air (no cabin filtration assumed).
- Commute CO2: TERI 2023 Delhi factors used as estimates for other cities.
- Precaution levels and alert thresholds are this app's own rules, not CPCB categories or medical thresholds.
- Area alerts work while the page is open; browsers do not allow reliable background location tracking.

## Built with

React 19, Vite, TypeScript, zod, Vercel Functions, Google Gemini (`@google/genai`: `gemini-3.5-flash-lite` with `gemini-3.1-flash-lite` fallback), OpenAQ, Open-Meteo. Code written with Claude Code under the author's direction; problem framing, formulas, sources and safety rules chosen and checked by the author. [CONTRIBUTING.md](CONTRIBUTING.md) · MIT licence.

# Methodology: formulas, constants and sources

Every number Hawa Prahari shows is computed by the pure TypeScript modules in [`shared/`](../shared). Each constant names its source in code ([`shared/sources.ts`](../shared/sources.ts)) and here. Values are labelled in the UI as **measured**, **model estimate**, **calculated** or **assumption**.

## 1. Live data

| Use                                | Source                                                 | Rules                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Air "now"                          | OpenAQ API v3, nearest station reporting PM2.5         | Search radius 25 km (the API maximum). The API cannot sort by distance, so the first 100 matches are sorted by distance here; in areas with more than 100 stations the very nearest one may be missed. Station must have reported in the last 6 h. Reading ≤ 2 h old = fresh, 2–6 h = delayed (shown as such), > 6 h or in the future = not used. |
| Hourly forecast and fallback "now" | Open-Meteo Air Quality API (CAMS global model, ~45 km) | Times in IST. Plan day = today until 20:00, then tomorrow. All 24 hours must be present. Always labelled "model estimate".                                                                                                                                                                                                                        |
| Place search                       | Open-Meteo geocoding, country code IN                  | Results outside India's bounding box are dropped.                                                                                                                                                                                                                                                                                                 |

Coordinates are rounded to 2 decimals (~1.1 km) before any provider call ([`server/air.ts`](../server/air.ts)). Gas readings in ppm are converted to µg/m³ at 25 °C; CO is expressed in mg/m³ as CPCB uses.

## 2. Indicative air quality index (CPCB method)

Concentrations are first rounded to the precision of the CPCB table (whole units; CO to 0.1 mg/m³), so each band starts where CPCB starts it (PM2.5 31 → 51). Sub-index by linear interpolation inside the band ([`shared/naqi.ts`](../shared/naqi.ts)):

I = I_lo + (C − B_lo) / (B_hi − B_lo) × (I_hi − I_lo)

Band upper limits (µg/m³; CO in mg/m³): PM2.5 30/60/90/120/250, PM10 50/100/250/350/430, NO2 40/80/180/280/400, O3 50/100/168/208/748, SO2 40/80/380/800/1600, CO 1/2/10/17/34. The overall value is the highest sub-index and requires PM2.5 or PM10. CPCB publishes no upper concentration for "Severe", so Hawa Prahari interpolates that band up to twice its threshold and caps the index at 500.

**Why "indicative":** CPCB's official AQI uses 24-hour averages (8-hour for CO and O3) and at least three pollutants. Live readings do not meet that, so the UI never calls the number official.

## 3. Inhaled PM2.5 per person

mass (µg) = concentration (µg/m³) × inhalation rate (m³/min) × minutes ([`shared/exposure.ts`](../shared/exposure.ts))

Inhalation rates are the mean short-term values of **US EPA Exposure Factors Handbook (2011), Table 6-2**, by age band (birth–1, 1–2, 2–3, 3–6, 6–11, 11–16, 16–21, 21–31, 31–41, 41–51, 51–61, 61–71, 71–81, 81+) and activity level (sleep, sedentary, light, moderate, high). Examples: child 6–11 moderate 0.022 m³/min; adult 31–41 sedentary 0.0043 m³/min; 61–71 high 0.047 m³/min.

Outdoor and in-vehicle activities use the outdoor forecast (no in-cabin filtration is assumed); home activities use the indoor model. The result is the mass **breathed in**, not the mass deposited in the lungs and not a health risk.

A flexible outdoor activity gets a suggested start hour between 06:00 and 20:00 when moving it saves at least 10% ([`shared/dayPlan.ts`](../shared/dayPlan.ts)). The plan covers one calendar day, so an activity running past midnight is counted only up to 24:00.

## 4. Indoor PM2.5 and CO2

Single well-mixed zone, the standard indoor/outdoor particle balance (Chen & Zhao 2011, Atmos. Environ. 45:275), solved exactly for each hour ([`shared/indoor.ts`](../shared/indoor.ts)):

- PM2.5: dC/dt = P·a·C_out + S/V − (a + k + CADR/V)·C
- CO2: dC/dt = a·C_out + N·G·10⁶/V − a·C

C(t+1h) = C·e^(−λ) + (u/λ)(1 − e^(−λ)); the hourly mean uses the integral of the same expression. The day is simulated twice and the second pass reported, so results do not depend on a starting value.

| Symbol                        | Default                                           | Source / status                                                   |
| ----------------------------- | ------------------------------------------------- | ----------------------------------------------------------------- |
| V, home air volume            | 150 m³ (≈ 54 m² flat, 2.8 m ceiling)              | Assumption, editable                                              |
| a, air exchange, windows shut | 0.35 /h                                           | Persily & de Jonge 2017, Table 5 residence scenarios (0.2–0.5 /h) |
| a, air exchange, window open  | 3 /h                                              | Assumption                                                        |
| P, penetration                | 0.8                                               | Assumption within the range reviewed by Chen & Zhao 2011          |
| k, deposition                 | 0.2 /h                                            | Assumption within the range reviewed by Chen & Zhao 2011          |
| G, CO2 per person             | 0.0040 L/s awake, 0.0036 L/s asleep (22:00–06:00) | Persily & de Jonge 2017, Table 5 (residence; adult bedroom)       |
| C_out for CO2                 | 420 ppm                                           | Assumption (current background)                                   |
| Cooking source                | 0.73 mg/min                                       | Geometric-mean source strength reported for homes                 |
| Incense source                | 35.4 mg/h                                         | Geometric mean of the published 5–250 mg/h range                  |
| Mosquito-coil source          | 56.6 mg/h                                         | Geometric mean of the published 36.2–88.6 mg/h range              |
| Purifier CADR                 | user input, 0 by default                          | Manufacturer value                                                |

The CO2 level of 1,000 ppm is used only as a **ventilation-adequacy marker**, not a health limit.

## 5. Window planner

For each airing hour from 07:00 to 21:00, the model runs the day with the window open for that hour only and shut otherwise (purifier on while shut, if chosen). It also runs "shut all day". **Best hour** = the lowest day-mean indoor PM2.5 among hours that reduce stale air (CO2 above the marker, in ppm·h) compared with shut all day; ties go to the earlier hour. **Worst hour** = the highest day-mean indoor PM2.5. A notable result the model reproduces: right after cooking, airing can beat the cleanest outdoor hour because it clears indoor smoke ([`shared/windowPlanner.test.ts`](../shared/windowPlanner.test.ts)).

## 6. Commute alternatives

CO2 per month = one-way km × 2 × days per week × 52/12 × factor (g/passenger-km) ([`shared/transport.ts`](../shared/transport.ts)).

Factors from **TERI (2023), per-passenger emissions by mode in Delhi**: car 87.73, cab 98.58, auto-rickshaw 64.10, two-wheeler 41.29 (occupancy 1), bus 29.48, metro 29.29 (TERI's upper bound); walking and cycling 0. They are Delhi values used as estimates elsewhere. CO2 savings are shown separately from exposure: avoided CO2 is not avoided local PM2.5.

## 7. Precaution levels (Hawa Prahari's own rule)

On the indicative index: Minor ≥ 101, Moderate ≥ 201, Severe ≥ 401. If the household has a child under 12 or a member aged 60+, the levels start at 51, 101 and 301. These are product rules for advice, not CPCB categories or medical thresholds ([`shared/precaution.ts`](../shared/precaution.ts)).

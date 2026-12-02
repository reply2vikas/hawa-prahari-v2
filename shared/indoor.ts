/**
 * Single-zone indoor model (Chen & Zhao 2011 form), stepped hour by hour with the exact
 * solution of dC/dt = u − λC, so each step is stable for any step size.
 *
 * PM2.5: u = P·a·C_out + S/V,  λ = a + k + CADR/V
 * CO2:   u = a·C_out + N·G·10⁶/V,  λ = a     (ppm; G in m³/h per person)
 */

export interface RoomAssumptions {
  /** Room volume, m³. */
  volumeM3: number;
  /** Air exchanges per hour with windows closed. */
  aerClosed: number;
  /** Air exchanges per hour with a window open. */
  aerOpen: number;
  /** Fraction of outdoor PM2.5 that gets through the building shell (0–1). */
  penetration: number;
  /** PM2.5 deposition loss rate, per hour. */
  depositionPerH: number;
  /** Purifier clean-air delivery rate, m³/h (0 = none). */
  purifierCadr: number;
}

export interface HourInput {
  outdoorPm25: number;
  windowOpen: boolean;
  purifierOn: boolean;
  /** Indoor PM2.5 sources during the hour, µg/h. */
  sourceUgPerH: number;
  occupants: number;
  /** CO2 generation per occupant, L/s. */
  co2PerPersonLs: number;
}

export interface HourState {
  pm25: number;
  co2: number;
}

/** Outdoor CO2 background assumed by the model, ppm. */
export const OUTDOOR_CO2_PPM = 420;

/** Exact one-step solution of dC/dt = u − λC over `hours`. */
/** Source term u and removal rate λ of dC/dt = u − λC. */
export interface Rates {
  u: number;
  lambda: number;
}

export function relax(current: number, { u, lambda }: Rates, hours: number): number {
  if (lambda <= 0) return current + u * hours;
  const decay = Math.exp(-lambda * hours);
  return current * decay + (u / lambda) * (1 - decay);
}

/** Average of C over the step, used for exposure during the hour. */
export function relaxMean(current: number, { u, lambda }: Rates, hours: number): number {
  if (lambda <= 0) return current + (u * hours) / 2;
  const steady = u / lambda;
  const decayIntegral = (1 - Math.exp(-lambda * hours)) / (lambda * hours);
  return steady + (current - steady) * decayIntegral;
}

/** Advance indoor PM2.5 and CO2 by one hour; returns end-of-hour and mean-over-hour values. */
export function stepHour(
  room: RoomAssumptions,
  state: HourState,
  input: HourInput,
): { end: HourState; mean: HourState } {
  const aer = input.windowOpen ? room.aerOpen : room.aerClosed;
  const cadr = input.purifierOn ? room.purifierCadr : 0;
  const volume = Math.max(1, room.volumeM3);
  const pmU = room.penetration * aer * input.outdoorPm25 + input.sourceUgPerH / volume;
  const pmLambda = aer + room.depositionPerH + cadr / volume;
  const co2GenM3h = input.occupants * input.co2PerPersonLs * 3.6;
  const co2U = aer * OUTDOOR_CO2_PPM + (co2GenM3h * 1e6) / volume;
  const pm = { u: pmU, lambda: pmLambda };
  const co2 = { u: co2U, lambda: aer };
  return {
    end: { pm25: relax(state.pm25, pm, 1), co2: relax(state.co2, co2, 1) },
    mean: {
      pm25: relaxMean(state.pm25, pm, 1),
      co2: relaxMean(state.co2, co2, 1),
    },
  };
}

/** Run the model over consecutive hours; returns the mean indoor value for each hour. */
export function simulateDay(
  room: RoomAssumptions,
  start: HourState,
  hours: readonly HourInput[],
): HourState[] {
  let state = start;
  return hours.map((input) => {
    const step = stepHour(room, state, input);
    state = step.end;
    return step.mean;
  });
}

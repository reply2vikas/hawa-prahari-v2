import type { Dispatch } from 'react';
import {
  CO2_VENTILATION_MARKER_PPM,
  INDOOR_SOURCES,
  type IndoorSourceId,
} from '../../../shared/assumptions.js';
import type { Household } from '../../../shared/analyse.js';
import { keysOf } from '../../../shared/keys.js';
import { LIMITS, wholeNumber } from '../../../shared/limits.js';
import type { WindowPlan } from '../../../shared/windowPlanner.js';
import { hourLabel } from '../labels.js';
import type { Action } from '../state.js';
import { Chart } from './Chart.js';

interface Props {
  household: Household;
  outdoor: readonly number[];
  plan: WindowPlan;
  dispatch: Dispatch<Action>;
}

const SOURCE_HOURS: Record<IndoorSourceId, readonly number[]> = {
  cooking: [8, 13, 19],
  incense: [7, 18],
  coil: [21],
};

function RoomControls({ household, dispatch }: Pick<Props, 'household' | 'dispatch'>) {
  const room = household.room;
  return (
    <fieldset>
      <legend>Your home (all values editable)</legend>
      <div className="row">
        <label htmlFor="room-volume">Air volume (m³)</label>
        <input
          id="room-volume"
          type="number"
          min={LIMITS.roomVolumeM3.min}
          max={LIMITS.roomVolumeM3.max}
          value={room.volumeM3}
          onChange={(e) => {
            dispatch({
              type: 'setRoom',
              patch: { volumeM3: wholeNumber(e.target.value, LIMITS.roomVolumeM3) },
            });
          }}
        />
        <label htmlFor="room-cadr">Purifier CADR (m³/h, 0 = none)</label>
        <input
          id="room-cadr"
          type="number"
          min={LIMITS.purifierCadr.min}
          max={LIMITS.purifierCadr.max}
          step={10}
          value={room.purifierCadr}
          onChange={(e) => {
            dispatch({
              type: 'setRoom',
              patch: { purifierCadr: wholeNumber(e.target.value, LIMITS.purifierCadr) },
            });
          }}
        />
        <label className="check">
          <input
            type="checkbox"
            checked={household.purifierWhenShut}
            disabled={room.purifierCadr === 0}
            onChange={(e) => {
              dispatch({ type: 'setPurifierWhenShut', value: e.target.checked });
            }}
          />
          Run the purifier while windows are shut
        </label>
      </div>
      <p className="small muted">Indoor smoke today:</p>
      <div className="chips" role="group" aria-label="Indoor smoke sources">
        {keysOf(INDOOR_SOURCES).flatMap((source) =>
          SOURCE_HOURS[source].map((hour) => {
            const on = household.sources.some((s) => s.source === source && s.hour === hour);
            return (
              <button
                key={`${source}-${hour}`}
                type="button"
                className="chip"
                aria-pressed={on}
                onClick={() => {
                  dispatch({ type: 'toggleSource', source, hour });
                }}
              >
                {INDOOR_SOURCES[source].label} at {hourLabel(hour)}
              </button>
            );
          }),
        )}
      </div>
    </fieldset>
  );
}

export function WindowPlanner({ household, outdoor, plan, dispatch }: Props) {
  const best = plan.best;
  return (
    <section aria-labelledby="window-heading" className="card">
      <h2 id="window-heading">5. Khidki planner: when to open the window</h2>
      <p>
        Shut windows keep smog out, but the air goes stale as people breathe. Hawa Prahari models
        both for your home and picks one hour to air it.
      </p>
      <RoomControls household={household} dispatch={dispatch} />
      <div className="result" aria-live="polite">
        <p>
          <span className="badge calc">Calculated</span> Air the home at{' '}
          <strong>{hourLabel(best.openHour ?? 0)}</strong> for one hour. Avoid{' '}
          <strong>{hourLabel(plan.worst.openHour ?? 0)}</strong>.
        </p>
        <ul className="small">
          <li>
            Indoor PM2.5, day average: {Math.round(best.meanPm25)} µg/m³ (shut all day:{' '}
            {Math.round(plan.shutAllDay.meanPm25)} µg/m³).
          </li>
          <li>
            Hours with CO2 above {CO2_VENTILATION_MARKER_PPM} ppm (a ventilation marker, not a
            health limit): {best.hoursAboveCo2Marker} (shut all day:{' '}
            {plan.shutAllDay.hoursAboveCo2Marker}). Peak {Math.round(best.peakCo2)} ppm.
          </li>
        </ul>
      </div>
      <Chart
        title="Outdoor forecast and modelled indoor PM2.5 by hour"
        unit="µg/m³"
        highlightHour={best.openHour}
        series={[
          { name: 'Outdoor PM2.5 (model forecast)', values: outdoor, className: 's-outdoor' },
          {
            name: 'Indoor, aired at best hour (modelled)',
            values: best.indoorPm25,
            className: 's-best',
          },
          {
            name: 'Indoor, shut all day (modelled)',
            values: plan.shutAllDay.indoorPm25,
            className: 's-shut',
          },
        ]}
      />
      <Chart
        title="Modelled indoor CO2 by hour"
        unit="ppm"
        highlightHour={best.openHour}
        series={[
          { name: 'CO2, aired at best hour', values: best.co2, className: 's-best' },
          { name: 'CO2, shut all day', values: plan.shutAllDay.co2, className: 's-shut' },
        ]}
      />
      <p className="muted small">
        Indoor values are a model, not a sensor reading: one well-mixed space, the outdoor forecast,
        your occupants and smoke sources, and the assumptions listed under &ldquo;How this advice
        was made&rdquo;.
      </p>
    </section>
  );
}

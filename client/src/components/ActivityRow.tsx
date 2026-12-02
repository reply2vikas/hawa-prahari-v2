import type { Dispatch } from 'react';
import { isKeyOf } from '../../../shared/keys.js';
import { LIMITS, maxDurationFrom, wholeNumber } from '../../../shared/limits.js';
import type { Activity } from '../../../shared/types.js';
import { INTENSITY_LABEL, SETTING_LABEL } from '../labels.js';
import type { Action } from '../state.js';

type UpdateActivity = (patch: Partial<Omit<Activity, 'id'>>) => void;

interface PartProps {
  activity: Activity;
  base: string;
  update: UpdateActivity;
}

function ActivityKind({ activity, base, update }: PartProps) {
  return (
    <>
      <label htmlFor={`${base}-label`}>Activity</label>
      <input
        id={`${base}-label`}
        value={activity.label}
        maxLength={40}
        onChange={(e) => {
          update({ label: e.target.value });
        }}
      />
      <label htmlFor={`${base}-setting`}>Where</label>
      <select
        id={`${base}-setting`}
        value={activity.setting}
        onChange={(e) => {
          const setting = e.target.value;
          if (isKeyOf(SETTING_LABEL, setting)) update({ setting });
        }}
      >
        {Object.entries(SETTING_LABEL).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <label htmlFor={`${base}-intensity`}>Effort</label>
      <select
        id={`${base}-intensity`}
        value={activity.intensity}
        onChange={(e) => {
          const intensity = e.target.value;
          if (isKeyOf(INTENSITY_LABEL, intensity)) update({ intensity });
        }}
      >
        {Object.entries(INTENSITY_LABEL).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </>
  );
}

function ActivityTime({ activity, base, update }: PartProps) {
  const maxMinutes = maxDurationFrom(activity.startHour);
  return (
    <>
      <label htmlFor={`${base}-start`}>Starts (hour)</label>
      <input
        id={`${base}-start`}
        type="number"
        min={LIMITS.hour.min}
        max={LIMITS.hour.max}
        value={activity.startHour}
        onChange={(e) => {
          update({ startHour: wholeNumber(e.target.value, LIMITS.hour) });
        }}
      />
      <label htmlFor={`${base}-dur`}>Minutes</label>
      <input
        id={`${base}-dur`}
        type="number"
        min={LIMITS.durationMin.min}
        max={maxMinutes}
        step={LIMITS.durationMin.step}
        value={activity.durationMin}
        aria-describedby={`${base}-dur-hint`}
        onChange={(e) => {
          update({
            durationMin: wholeNumber(e.target.value, {
              min: LIMITS.durationMin.min,
              max: maxMinutes,
            }),
          });
        }}
      />
      <span id={`${base}-dur-hint`} className="visually-hidden">
        Up to {maxMinutes} minutes, so the activity ends by midnight.
      </span>
      <label className="check">
        <input
          type="checkbox"
          checked={activity.flexible}
          onChange={(e) => {
            update({ flexible: e.target.checked });
          }}
        />{' '}
        Time can change
      </label>
    </>
  );
}

/** One editable activity: what, where, how hard, when and for how long. */
export function ActivityRow({
  activity,
  dispatch,
}: {
  activity: Activity;
  dispatch: Dispatch<Action>;
}) {
  const update: UpdateActivity = (patch) => {
    dispatch({ type: 'updateActivity', id: activity.id, patch });
  };
  const base = `act-${activity.id}`;
  return (
    <fieldset className="activity">
      <legend className="visually-hidden">{activity.label}</legend>
      <ActivityKind activity={activity} base={base} update={update} />
      <ActivityTime activity={activity} base={base} update={update} />
      <button
        type="button"
        className="secondary"
        aria-label={`Remove ${activity.label}`}
        onClick={() => {
          dispatch({ type: 'removeActivity', id: activity.id });
        }}
      >
        Remove
      </button>
    </fieldset>
  );
}

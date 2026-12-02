import type { Member } from '../../../shared/types.js';
import { useAreaAlert } from '../hooks/useAreaAlert.js';
import { PRECAUTION_ADVICE, PRECAUTION_LABEL } from '../labels.js';

const DEMO = { name: 'New Delhi (demo)', latitude: 28.6139, longitude: 77.209 };

/**
 * Area alerts: while the page is open, Hawa Prahari watches the device location (rounded to ~1 km),
 * checks live air for each new ~5 km area and alerts at Minor, Moderate or Severe for this household.
 */
export function AreaAlert({ members }: { members: readonly Member[] }) {
  const { state, start, stop, check } = useAreaAlert(members);
  return (
    <section aria-labelledby="alert-heading" className="card">
      <h2 id="alert-heading">Area alerts</h2>
      <p className="small muted">
        Get a Minor, Moderate or Severe alert when you enter an area where the air calls for care
        for <em>your</em> household (stricter with a child or senior at home). Works while this page
        is open; location is rounded to about 1 km and never stored.
      </p>
      <div className="row">
        {state.watching ? (
          <button type="button" className="secondary" onClick={stop}>
            Stop area alerts
          </button>
        ) : (
          <button type="button" onClick={start}>
            Alert me as I move
          </button>
        )}
        <button
          type="button"
          className="link"
          onClick={() => void check(DEMO.latitude, DEMO.longitude, DEMO.name)}
        >
          Demo: simulate entering New Delhi (live data)
        </button>
      </div>
      <p role="status" className="small muted">
        {state.status}
      </p>
      {state.alert && (
        <div role="alert" className={`precaution p-${state.alert.level}`}>
          <h3>
            {PRECAUTION_LABEL[state.alert.level]} in {state.alert.place}
          </h3>
          <p>
            Indicative index {state.alert.index}. {PRECAUTION_ADVICE[state.alert.level]}
          </p>
        </div>
      )}
    </section>
  );
}

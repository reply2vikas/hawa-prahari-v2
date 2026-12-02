import { useCallback, useMemo, useReducer, useState, type Dispatch } from 'react';
import { analyse, type Analysis } from '../../shared/analyse.js';
import { toAirInputs } from './airInputs.js';
import { AirNow } from './components/AirNow.js';
import { AreaAlert } from './components/AreaAlert.js';
import { Alternatives } from './components/Alternatives.js';
import { DayPlan } from './components/DayPlan.js';
import { Explanation } from './components/Explanation.js';
import { Governance, type AuditEntry, type AuditFn } from './components/Governance.js';
import { HouseholdEditor } from './components/HouseholdEditor.js';
import { PlacePicker } from './components/PlacePicker.js';
import { RoutineInput } from './components/RoutineInput.js';
import { WindowPlanner } from './components/WindowPlanner.js';
import { useAir, type AirState } from './hooks/useAir.js';
import { newId } from './ids.js';
import { initialState, reducer, type Action, type State } from './state.js';

function useAudit(): { audit: AuditEntry[]; add: AuditFn } {
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const add = useCallback<AuditFn>((entry) => {
    const time = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' });
    setAudit((list) => [...list, { ...entry, time }].slice(-20));
  }, []);
  return { audit, add };
}

interface AirPanelProps {
  air: AirState;
  inputs: { date: string } | null;
  analysis: Analysis | null;
}

function AirPanel({ air, inputs, analysis }: AirPanelProps) {
  if (air.status === 'idle') return null;
  if (air.status === 'loading')
    return (
      <p role="status" className="card">
        Fetching live air for {air.place.name}…
      </p>
    );
  if (air.status === 'error')
    return (
      <p role="alert" className="card warning">
        {air.message}
      </p>
    );
  return (
    <>
      <AirNow
        place={air.place}
        data={air.data}
        analysis={analysis}
        planDate={inputs?.date ?? null}
      />
      {!inputs && (
        <p role="alert" className="card warning">
          The hourly forecast is unavailable, so the day plan cannot be built right now. Try again
          shortly.
        </p>
      )}
    </>
  );
}

interface PlanProps {
  state: State;
  dispatch: Dispatch<Action>;
  analysis: Analysis | null;
  outdoor: readonly number[] | null;
  add: AuditFn;
}

function PlanSections({ state, dispatch, analysis, outdoor, add }: PlanProps) {
  return (
    <>
      {analysis && (
        <Explanation
          recommendations={analysis.recommendations}
          facts={analysis.facts}
          onAudit={add}
        />
      )}
      <section aria-labelledby="household-heading" className="card">
        <h2 id="household-heading">Your household</h2>
        <RoutineInput
          onApply={(draft) => {
            dispatch({ type: 'applyDraft', draft, idPrefix: newId('draft') });
          }}
          onAudit={add}
        />
        <HouseholdEditor
          members={state.household.members}
          activities={state.household.activities}
          dispatch={dispatch}
        />
      </section>
      {analysis && <DayPlan plans={analysis.plans} />}
      {analysis && outdoor && (
        <WindowPlanner
          household={state.household}
          outdoor={outdoor}
          plan={analysis.window}
          dispatch={dispatch}
        />
      )}
      {analysis && (
        <Alternatives
          commute={state.household.commute}
          swaps={analysis.swaps}
          dispatch={dispatch}
        />
      )}
    </>
  );
}

export function App({ now = Date.now }: { now?: () => number }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const air = useAir(state.place);
  const { audit, add } = useAudit();
  const data = air.status === 'ready' ? air.data : null;
  const inputs = useMemo(() => (data ? toAirInputs(data, now()) : null), [data, now]);
  const analysis = useMemo(
    () => (inputs ? analyse(state.household, inputs) : null),
    [state.household, inputs],
  );

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="site">
        <h1>
          Hawa Prahari <span lang="hi">हवा प्रहरी</span>
        </h1>
        <p>
          Your family&apos;s air-quality action companion: when to go out, when to open the window,
          and what each choice changes.
        </p>
      </header>
      <main id="main">
        <PlacePicker
          place={state.place}
          sampleId={state.sampleId}
          onPlace={(place) => {
            dispatch({ type: 'setPlace', place });
          }}
          onSample={(id) => {
            dispatch({ type: 'loadSample', id });
          }}
        />
        <AirPanel air={air} inputs={inputs} analysis={analysis} />
        <PlanSections
          state={state}
          dispatch={dispatch}
          analysis={analysis}
          outdoor={inputs?.pm25Day ?? null}
          add={add}
        />
        <AreaAlert members={state.household.members} />
        <Governance data={data} facts={analysis?.facts ?? []} audit={audit} />
      </main>
      <footer className="site">
        <p>
          Built for PromptWars Virtual Challenge 6. Data: OpenAQ, Open-Meteo (CAMS). Explanations:
          Google Gemini. Not medical advice.
        </p>
      </footer>
    </>
  );
}

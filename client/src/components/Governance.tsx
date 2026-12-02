import { ROOM_ASSUMPTIONS } from '../../../shared/assumptions.js';
import type { AirData } from '../../../shared/apiSchemas.js';
import { SOURCES } from '../../../shared/sources.js';
import type { Fact } from '../../../shared/types.js';
import { formatFact } from '../../../shared/format.js';
import { KIND_LABEL } from '../labels.js';

export interface AuditEntry {
  time: string;
  action: string;
  model: string | null;
  outcome: string;
}

export type AuditFn = (entry: Omit<AuditEntry, 'time'>) => void;

interface Props {
  data: AirData | null;
  facts: readonly Fact[];
  audit: readonly AuditEntry[];
}

/** Say exactly why station data is or is not used; an outage is not "no station nearby". */
function stationStatus(data: AirData | null): string {
  if (!data) return 'not loaded yet';
  if (data.measured) return `OpenAQ station "${data.measured.stationName}"`;
  const reasons: Record<Exclude<AirData['measuredStatus'], 'ok'>, string> = {
    'none-nearby': 'no fresh OpenAQ station within 25 km',
    unavailable: 'OpenAQ did not respond, so no station data this time',
    'not-configured': 'station data (OpenAQ) is not configured on this deployment',
  };
  return data.measuredStatus === 'ok' ? 'OpenAQ station' : reasons[data.measuredStatus];
}

export function Governance({ data, facts, audit }: Props) {
  return (
    <section aria-labelledby="gov-heading" className="card governance">
      <h2 id="gov-heading">7. How this advice was made</h2>
      <ul>
        <li>
          <strong>Air data</strong> comes from live providers, never from the AI:{' '}
          {stationStatus(data)}; hourly forecast from Open-Meteo (CAMS model).
        </li>
        <li>
          <strong>Every number is calculated by code</strong> (see the table below). Gemini only
          reads your routine and words the advice; its text may refer to numbers only by id, and any
          text with a number of its own is replaced by the built-in wording.
        </li>
        <li>
          <strong>You stay in control:</strong> a routine read by AI changes nothing until you apply
          it.
        </li>
        <li>
          <strong>Privacy:</strong> your location is rounded to about 1 km before it leaves this
          device. Your household stays in this browser tab; nothing is stored on a server.
        </li>
        <li>
          <strong>Not medical advice.</strong> Hawa Prahari does not diagnose. If anyone has trouble
          breathing, chest pain or a worsening cough, contact a doctor.
        </li>
      </ul>
      <details>
        <summary>Numbers on this page and where they come from</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Fact</th>
              <th scope="col">Value</th>
              <th scope="col">Type</th>
              <th scope="col">Source</th>
            </tr>
          </thead>
          <tbody>
            {facts.map((f) => (
              <tr key={f.id}>
                <th scope="row">{f.label}</th>
                <td>{formatFact(f)}</td>
                <td>{KIND_LABEL[f.kind]}</td>
                <td>{SOURCES[f.source].title}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <details>
        <summary>Model assumptions you can question</summary>
        <ul>
          {ROOM_ASSUMPTIONS.map((a) => (
            <li key={a.id}>
              {a.label}: {a.value} {a.unit} ({SOURCES[a.source].title})
            </li>
          ))}
        </ul>
      </details>
      <details>
        <summary>AI activity in this session ({audit.length})</summary>
        {audit.length === 0 ? (
          <p className="small">No AI calls yet.</p>
        ) : (
          <ol className="small">
            {audit.map((e, i) => (
              <li key={`${e.time}-${i}`}>
                {e.time}: {e.action}, {e.model ?? 'no model'}, {e.outcome}
              </li>
            ))}
          </ol>
        )}
      </details>
    </section>
  );
}

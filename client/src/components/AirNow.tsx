import type { Analysis } from '../../../shared/analyse.js';
import type { AirData } from '../../../shared/apiSchemas.js';
import type { Place } from '../../../shared/samples.js';
import { hourLabel, PRECAUTION_ADVICE, PRECAUTION_LABEL } from '../labels.js';

interface Props {
  place: Place;
  data: AirData;
  analysis: Analysis | null;
  planDate: string | null;
}

const when = (iso: string): string =>
  new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

function MeasuredLine({ data }: { data: AirData }) {
  const m = data.measured;
  if (m) {
    return (
      <p>
        <span className="badge measured">Measured</span> PM2.5{' '}
        <strong>{Math.round(m.values.pm25 ?? 0)} µg/m³</strong> at {m.stationName} ({m.provider}),{' '}
        {m.distanceKm.toFixed(1)} km away, observed {when(m.observedAt)}
        {m.freshness === 'delayed' ? ' (delayed reading)' : ''}. Source: OpenAQ.
      </p>
    );
  }
  const reason = {
    ok: '',
    'none-nearby': 'No measuring station reported within 25 km in the last 6 hours.',
    unavailable: 'The station network (OpenAQ) did not respond.',
    'not-configured': 'Station data is not configured on this deployment.',
  }[data.measuredStatus];
  return (
    <p>
      <span className="badge model">Model estimate</span> {reason} Showing the CAMS model estimate
      instead
      {data.model?.current.pm25 != null ? (
        <>
          : PM2.5 <strong>{Math.round(data.model.current.pm25)} µg/m³</strong> for{' '}
          {data.model.current.time.replace('T', ' ')} IST
        </>
      ) : null}
      . Source: Open-Meteo (CAMS, about 45 km grid).
    </p>
  );
}

export function AirNow({ place, data, analysis, planDate }: Props) {
  const index = analysis?.index;
  const cleanest = analysis?.facts.find((f) => f.id === 'air.cleanestHour');
  return (
    <section aria-labelledby="air-heading" className="card" aria-live="polite">
      <h2 id="air-heading">2. Air in {place.name} now</h2>
      <MeasuredLine data={data} />
      {index && (
        <p className={`level cat-${index.category.replace(' ', '-').toLowerCase()}`}>
          Indicative index <strong>{index.index}</strong> ({index.category}, mainly{' '}
          {index.dominant.toUpperCase()}). Calculated with the CPCB method from live values; the
          official index uses 24-hour averages.
        </p>
      )}
      {analysis && (
        <div className={`precaution p-${analysis.precaution}`}>
          <h3>{PRECAUTION_LABEL[analysis.precaution]}</h3>
          <p>{PRECAUTION_ADVICE[analysis.precaution]}</p>
          <p className="muted small">
            Hawa Prahari&apos;s own levels; stricter when a child under 12 or someone 60+ is at
            home.
          </p>
        </div>
      )}
      {planDate && cleanest && (
        <p className="muted">
          Plan day: {planDate}. Cleanest forecast hour: <strong>{hourLabel(cleanest.value)}</strong>
          .
        </p>
      )}
      <p className="muted small">Fetched {when(data.retrievedAt)}.</p>
    </section>
  );
}

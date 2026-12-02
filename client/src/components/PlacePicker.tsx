import { useEffect, useId, useState } from 'react';
import { roundCoord } from '../../../shared/geo.js';
import { SAMPLES, type Place } from '../../../shared/samples.js';
import { searchPlaces } from '../api.js';

interface Props {
  place: Place | null;
  sampleId: string | null;
  onPlace: (place: Place) => void;
  onSample: (id: string) => void;
}

function useSearch(query: string): { results: Place[]; error: string } {
  const [found, setFound] = useState<{ query: string; places: Place[]; error: string }>({
    query: '',
    places: [],
    error: '',
  });
  const q = query.trim();
  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchPlaces(q, controller.signal)
        .then((places) => {
          setFound({
            query: q,
            places,
            error: places.length === 0 ? 'No Indian place found with that name.' : '',
          });
        })
        .catch(() => {
          if (!controller.signal.aborted)
            setFound({
              query: q,
              places: [],
              error: 'Place search is unavailable. Pick a sample or use your location.',
            });
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);
  return found.query === q
    ? { results: found.places, error: found.error }
    : { results: [], error: '' };
}

/** Browser location, rounded to ~1 km on the device before it is used anywhere. */
function useLocate(onPlace: (place: Place) => void) {
  const [error, setError] = useState('');
  const locate = () => {
    if (!('geolocation' in navigator)) {
      setError('This browser cannot share your location. Search for a place instead.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setError('');
        onPlace({
          name: 'Your area',
          region: 'approximate, rounded to about 1 km',
          latitude: roundCoord(pos.coords.latitude),
          longitude: roundCoord(pos.coords.longitude),
        });
      },
      () => {
        setError('Location permission was not given. Search for a place instead.');
      },
      { maximumAge: 600_000, timeout: 10_000 },
    );
  };
  return { error, locate };
}

function SampleChips({ sampleId, onSample }: Pick<Props, 'sampleId' | 'onSample'>) {
  return (
    <div className="chips" role="group" aria-label="Sample households">
      {SAMPLES.map((s) => (
        <button
          key={s.id}
          type="button"
          className="chip"
          aria-pressed={sampleId === s.id}
          onClick={() => {
            onSample(s.id);
          }}
        >
          {s.title}
        </button>
      ))}
    </div>
  );
}

export function PlacePicker({ place, sampleId, onPlace, onSample }: Props) {
  const [query, setQuery] = useState('');
  const { results, error } = useSearch(query);
  const geo = useLocate(onPlace);
  const inputId = useId();
  const message = geo.error || error;
  return (
    <section aria-labelledby="where-heading" className="card">
      <h2 id="where-heading">1. Where are you?</h2>
      <p className="muted">
        Try a sample household in one click. Air data is always fetched live for the place shown.
      </p>
      <SampleChips sampleId={sampleId} onSample={onSample} />
      <div className="row">
        <label htmlFor={inputId}>Search an Indian city or town</label>
        <input
          id={inputId}
          type="search"
          value={query}
          maxLength={60}
          autoComplete="off"
          onChange={(e) => {
            setQuery(e.target.value);
          }}
        />
        <button type="button" onClick={geo.locate}>
          Use my location
        </button>
      </div>
      {message && (
        <p role="alert" className="warning">
          {message}
        </p>
      )}
      {results.length > 0 && (
        <ul className="results" aria-label="Matching places">
          {results.map((p) => (
            <li key={`${p.latitude},${p.longitude}`}>
              <button
                type="button"
                className="link"
                onClick={() => {
                  onPlace(p);
                  setQuery('');
                }}
              >
                {p.name}
                {p.region ? `, ${p.region}` : ''}
              </button>
            </li>
          ))}
        </ul>
      )}
      {place && (
        <p className="selected">
          Selected: <strong>{place.name}</strong>
          {place.region ? `, ${place.region}` : ''}
        </p>
      )}
    </section>
  );
}

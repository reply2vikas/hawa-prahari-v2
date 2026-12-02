import { useEffect, useState } from 'react';
import type { AirData } from '../../../shared/apiSchemas.js';
import type { Place } from '../../../shared/samples.js';
import { fetchAir } from '../api.js';

export type AirState =
  | { status: 'idle' }
  | { status: 'loading'; place: Place }
  | { status: 'error'; place: Place; message: string }
  | { status: 'ready'; place: Place; data: AirData };

type Settled = Extract<AirState, { status: 'error' | 'ready' }>;

/**
 * Live air for the selected place. A result is only shown while its place is still selected,
 * and changing place cancels the old request, so one city's readings never appear for another.
 */
export function useAir(place: Place | null): AirState {
  const [settled, setSettled] = useState<Settled | null>(null);
  useEffect(() => {
    if (!place) return;
    const controller = new AbortController();
    fetchAir(place, controller.signal)
      .then((data) => {
        setSettled({ status: 'ready', place, data });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message = error instanceof Error ? error.message : 'Could not load air data.';
        setSettled({ status: 'error', place, message });
      });
    return () => {
      controller.abort();
    };
  }, [place]);
  if (!place) return { status: 'idle' };
  return settled?.place === place ? settled : { status: 'loading', place };
}

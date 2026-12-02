import { useCallback, useEffect, useRef, useState } from 'react';
import { areaKey, shouldAlert, type AreaReading } from '../../../shared/areaAlert.js';
import { roundCoord } from '../../../shared/geo.js';
import { indicativeIndex } from '../../../shared/naqi.js';
import { householdPrecaution, type PrecautionLevel } from '../../../shared/precaution.js';
import type { Member } from '../../../shared/types.js';
import { fetchAir } from '../api.js';
import { PRECAUTION_LABEL } from '../labels.js';

export interface AreaAlertState {
  watching: boolean;
  status: string;
  alert: { level: PrecautionLevel; place: string; index: number } | null;
}

function notify(level: PrecautionLevel, place: string, index: number): void {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  new Notification(`${PRECAUTION_LABEL[level]}: ${place}`, {
    body: `Indicative air index ${index}. Open Hawa Prahari for what to do.`,
    tag: 'hawa-prahari-area',
  });
}

/** Check live air for an area and alert the household when it calls for a precaution. */
export function useAreaAlert(members: readonly Member[]) {
  const [state, setState] = useState<AreaAlertState>({ watching: false, status: '', alert: null });
  const last = useRef<AreaReading | null>(null);
  const watchId = useRef<number | null>(null);

  const check = useCallback(
    async (latitude: number, longitude: number, place: string) => {
      const at = {
        name: place,
        region: '',
        latitude: roundCoord(latitude),
        longitude: roundCoord(longitude),
      };
      try {
        const data = await fetchAir(at, new AbortController().signal);
        const now = data.measured?.values ?? { pm25: data.model?.current.pm25 ?? undefined };
        const index =
          indicativeIndex(
            Object.fromEntries(Object.entries(now).filter(([, v]) => v !== undefined)),
          )?.index ?? null;
        const reading = {
          key: areaKey(at.latitude, at.longitude),
          level: householdPrecaution(index, members),
        };
        const alert = index !== null && shouldAlert(last.current, reading);
        last.current = reading;
        if (alert) notify(reading.level, place, index);
        setState((s) => ({
          ...s,
          status: `Checked ${place}: ${PRECAUTION_LABEL[reading.level]}.`,
          alert: alert ? { level: reading.level, place, index } : s.alert,
        }));
      } catch {
        setState((s) => ({ ...s, status: 'Could not check the air for this area just now.' }));
      }
    },
    [members],
  );

  const stop = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    setState((s) => ({ ...s, watching: false, status: 'Area alerts are off.' }));
  }, []);

  const start = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setState((s) => ({ ...s, status: 'This browser cannot share your location.' }));
      return;
    }
    if (typeof Notification !== 'undefined' && Notification.permission === 'default')
      void Notification.requestPermission();
    setState((s) => ({ ...s, watching: true, status: 'Watching while this page is open…' }));
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => void check(pos.coords.latitude, pos.coords.longitude, 'your current area'),
      () => {
        setState((s) => ({ ...s, watching: false, status: 'Location permission was not given.' }));
      },
      { maximumAge: 300_000, timeout: 20_000 },
    );
  }, [check]);

  useEffect(
    () => () => {
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    },
    [],
  );

  return { state, start, stop, check };
}

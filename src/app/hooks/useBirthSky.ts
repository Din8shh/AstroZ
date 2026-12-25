// What the engine gives back while a person is being asked about (Design 3.0): the star of a name as it is typed and
// the day a birth date fell on. The last answer stays until the next one is ready, so nothing blinks between keys.
import { useEffect, useState } from 'react';
import { getEngine, initEngine } from '../../engine/client';
import type { DayPanchangam, NamaResult } from '../../engine/api';
import type { Place } from '../places';

/** The nama nakshatra of the name so far; null while there is no name or no star for its first sound. */
export function useNameStar(name: string): { nama: NamaResult | null; known: boolean } {
  const [state, setState] = useState<{ name: string; nama: NamaResult | null }>({ name: '', nama: null });
  const typed = name.trim();
  useEffect(() => {
    if (!typed) { setState({ name: '', nama: null }); return; }
    let live = true;
    initEngine().then(() => getEngine().namaNakshatra(typed)).then((nama) => { if (live) setState({ name: typed, nama }); }).catch(() => undefined);
    return () => { live = false; };
  }, [typed]);
  return { nama: typed ? state.nama : null, known: state.name === typed };
}

/** The panchangam of a civil date at a place: weekday, paksham, tithi and that day's sunrise and sunset. */
export function useBirthDay(date: string | null, place: Place | null): DayPanchangam | null {
  const [state, setState] = useState<{ key: string; day: DayPanchangam } | null>(null);
  const key = date && place ? `${date}@${place.id}` : '';
  useEffect(() => {
    if (!date || !place) return;
    let live = true;
    initEngine().then(() => getEngine().panchangam(date, { lat: place.lat, lon: place.lon, tz: place.tz }))
      .then((day) => { if (live) setState({ key, day }); }).catch(() => undefined);
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state && state.key === key ? state.day : null;
}

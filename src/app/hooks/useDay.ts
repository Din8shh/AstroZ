import { useEffect, useState } from 'react';
import type { DayGlance, DayPanchangam, DayPeriodView } from '../../engine/api';
import { getEngine, initEngine } from '../../engine/client';
import { DEFAULT_PLACE, placeById, type Place } from '../places';
import type { Profile } from '../profiles';

export type DayState =
  | { status: 'loading' }
  | { status: 'ready'; panchangam: DayPanchangam; periods: DayPeriodView[] }
  | { status: 'error'; error: string };

/** Panchangam + day periods for a civil date and place, computed in the engine worker. */
export function useDay(date: string, place: Place): DayState {
  const [state, setState] = useState<DayState>({ status: 'loading' });
  useEffect(() => {
    let live = true;
    setState({ status: 'loading' });
    const geo = { lat: place.lat, lon: place.lon, tz: place.tz };
    (async () => {
      await initEngine();
      const engine = getEngine();
      const [panchangam, periods] = await Promise.all([engine.panchangam(date, geo), engine.dayPeriods(date, geo)]);
      if (live) setState({ status: 'ready', panchangam, periods });
    })().catch((err: unknown) => {
      if (live) setState({ status: 'error', error: err instanceof Error ? err.name : 'Error' });
    });
    return () => { live = false; };
  }, [date, place.lat, place.lon, place.tz]);
  return state;
}

/** Ticks once a minute so "now" markers move. */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** The place for an id from public/data/cities.json; Hyderabad until it loads or if the id is unknown. */
export function usePlace(id: string): Place {
  const [place, setPlace] = useState<Place>(DEFAULT_PLACE);
  useEffect(() => {
    let live = true;
    placeById(id).then((p) => { if (live) setPlace(p ?? DEFAULT_PLACE); }).catch(() => undefined);
    return () => { live = false; };
  }, [id]);
  return place;
}

export type GlanceState = { status: 'loading' } | { status: 'ready'; by: Record<string, DayGlance> } | { status: 'error' };

/**
 * How the day looks for each person, by id: one mark for each part of it, with the tarabalam and chandrabalam behind
 * the mark. People without a birth star are left out. While another day is worked out the state is loading.
 */
export function useDayGlance(people: Profile[], date: string | null, place: Place): GlanceState {
  const asks = people.flatMap((p) => (p.birth && p.derived?.nakshatra && p.derived.rasi ? [{ id: p.id, nakshatra: p.derived.nakshatra, rasi: p.derived.rasi }] : []));
  const key = JSON.stringify([date, place.id, asks]);
  const [state, setState] = useState<{ key: string; value: GlanceState }>({ key: '', value: { status: 'loading' } });
  useEffect(() => {
    if (!date) return;
    let live = true;
    (async () => {
      await initEngine();
      const list = asks.length ? await getEngine().dayGlance(asks, date, { lat: place.lat, lon: place.lon, tz: place.tz }) : [];
      if (live) setState({ key, value: { status: 'ready', by: Object.fromEntries(list.map((g) => [g.id, g])) } });
    })().catch(() => { if (live) setState({ key, value: { status: 'error' } }); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state.key === key ? state.value : { status: 'loading' };
}

import { useEffect, useState } from 'react';
import type { GoodWindow } from '../../engine/api';
import { getEngine, initEngine } from '../../engine/client';
import type { Place } from '../places';

export type GoodWindowState = { status: 'loading' } | { status: 'ready'; window: GoodWindow | null } | { status: 'error' };

/**
 * The next clear good time of a town from the engine (rule table good-window.json). `at` is now for the running day
 * and null for another day, which is then read from its sunrise. Asked again only when the answer changes: when the
 * window shown starts or ends, not at every tick of the clock.
 */
export function useGoodWindow(date: string | null, at: number | null, place: Place): GoodWindowState {
  const [state, setState] = useState<{ key: string; value: GoodWindowState }>({ key: '', value: { status: 'loading' } });
  const w = state.value.status === 'ready' ? state.value.window : null;
  const turnsAt = !w || at === null ? Infinity : w.when === 'now' ? w.end.jdUt : w.start.jdUt;
  const key = [date, at === null ? 'day' : 'now', place.id].join('|');
  const due = state.key !== key || (at !== null && at >= turnsAt);
  useEffect(() => {
    if (!date || !due) return;
    let live = true;
    (async () => {
      await initEngine();
      const found = await getEngine().goodWindow({ date, ...(at !== null && { at }), place: { lat: place.lat, lon: place.lon, tz: place.tz } });
      if (live) setState({ key, value: { status: 'ready', window: found } });
    })().catch(() => { if (live) setState({ key, value: { status: 'error' } }); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, due]);
  return state.key === key ? state.value : { status: 'loading' };
}

// Sunrise for places on a date, from the engine (sunTimes). Used where a town or a birthplace answers with its own
// sunrise (Design 3.0). Times come back as HH:mm, the way the app shows every time.
import { useEffect, useState } from 'react';
import { getEngine, initEngine } from '../../engine/client';
import type { SunTimes } from '../../engine/api';
import type { Place } from '../places';

export type SunByPlace = Record<string, SunTimes>;

/** Sun times by place id; a place is missing until it is worked out, or when it cannot be. */
export function useSunTimes(places: Place[], dateFor: (p: Place) => string | null): SunByPlace {
  const [sun, setSun] = useState<{ key: string; by: SunByPlace }>({ key: '', by: {} });
  const asks = places.map((p) => ({ p, date: dateFor(p) })).filter((x): x is { p: Place; date: string } => !!x.date);
  const key = asks.map((x) => `${x.p.id}@${x.date}`).join('|');
  useEffect(() => {
    if (!key) return;
    let live = true;
    (async () => {
      await initEngine();
      const engine = getEngine();
      const all = await Promise.all(asks.map(async ({ p, date }) => [p.id, await engine.sunTimes(date, { lat: p.lat, lon: p.lon, tz: p.tz }).catch(() => null)] as const));
      if (live) setSun({ key, by: Object.fromEntries(all.filter((x): x is [string, SunTimes] => x[1] !== null)) });
    })().catch(() => undefined);
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return sun.key === key ? sun.by : {};
}

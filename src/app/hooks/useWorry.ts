import { useEffect, useMemo, useState } from 'react';
import type { WorryKind, WorryPerson, WorryReading } from '../../engine/api';
import { getEngine, initEngine } from '../../engine/client';
import { todayIn } from '../dates';
import { useMind } from '../mindStore';
import { placeById } from '../places';
import { activeProfile, useProfiles, type Profile } from '../profiles';
import { useSettings } from '../store/settings';
import { usePlace } from './useDay';
import { birthInput } from './useEngine';

export type WorryState = { status: 'loading' } | { status: 'ready'; readings: WorryReading[] } | { status: 'error' };

/** The id of a name that was typed and not saved. */
export const TYPED = 'typed';

/**
 * Guru balam or Elinati Shani for everyone given, worked out in the worker, on the calendar of the reader's town. A
 * person without birth details is answered from the first sound of the name; one whose sound has no star is left out.
 */
export function useWorry(kind: WorryKind, people: Pick<Profile, 'id' | 'name' | 'birth'>[], today: string, tz: string, ready: boolean): WorryState {
  const [state, setState] = useState<WorryState & { key?: string }>({ status: 'loading' });
  const key = JSON.stringify([kind, today, tz, people.map((p) => [p.id, p.birth ?? p.name])]);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    (async () => {
      const asked = await Promise.all(people.map(async (p): Promise<WorryPerson> => {
        const place = p.birth && (await placeById(p.birth.placeId));
        return { id: p.id, name: p.name, ...(p.birth && place && { birth: birthInput(p.birth, place) }) };
      }));
      await initEngine();
      const readings = await getEngine().worry({ kind, people: asked, from: today, tz });
      if (live) setState({ status: 'ready', readings, key });
    })().catch(() => { if (live) setState({ status: 'error', key }); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);
  // An answer for other people, or for another question, is never shown as this one.
  return state.key === key ? state : { status: 'loading' };
}

export type Asked = Pick<Profile, 'id' | 'name' | 'birth'>;

/** Everyone who can be asked about: the people saved on this phone, or the one name typed when nobody is. */
export function useAsked(kind: WorryKind) {
  const people = useProfiles((st) => st.profiles);
  const loaded = useProfiles((st) => st.loaded);
  const person = useProfiles(activeProfile);
  const typed = useMind((st) => st.typed);
  const homeId = useSettings((st) => st.homePlaceId);
  const home = usePlace(homeId);
  const all = useMemo((): Asked[] => (people.length ? people : typed ? [{ id: TYPED, name: typed }] : []), [people, typed]);
  const who = all.find((p) => p.id === person?.id) ?? all[0];
  const today = todayIn(home.tz);
  const state = useWorry(kind, all, today, home.tz, loaded && home.id === homeId && all.length > 0);
  return { people: all, who, today, loaded, state };
}

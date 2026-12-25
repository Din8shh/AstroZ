// What a person chose to keep on Today (Design 3.0): a muhurtham they picked, or the date a worry changes. Nothing is
// ever kept for them. Saved in IndexedDB beside the people it is about; never in a route, a log or a share card.
import { create } from 'zustand';
import { del, get, set } from 'idb-keyval';
import type { Door, EventId } from '../engine/api';
import type { Profile } from './profiles';

type Moment = { date: string; time: string };

export type KeptMuhurtham = {
  kind: 'muhurtham';
  id: string;
  /** The screen it was kept from, and goes back to. */
  base: 'muhurtham' | 'house';
  event: EventId;
  /** The panchangam day the finder lists it under; the window itself can start after midnight. */
  date: string;
  start: Moment;
  end: Moment;
  placeId: string;
  peopleIds: string[];
  door?: Door;
};
/** The day Guru balam comes back or moves on, or the day Elinati Shani ends, for one person. */
export type KeptWorry = {
  kind: 'guru-balam' | 'shani';
  id: string;
  personId: string;
  /** The rasi the date was worked out for: once the birth details change, the date no longer holds. */
  rasi: number;
  date: string;
  /** Guru balam is with the person and the date is its last day: shown, and never counted down to. */
  ends?: true;
};
export type Kept = (KeptMuhurtham | KeptWorry) & { /** Its card has risen into Today once. */ seen?: true };

const KEY = 'kept';

type State = {
  loaded: boolean;
  items: Kept[];
  /** The kept date being opened from Today, so its own screen can work it out again. In memory only. */
  opening: string | null;
  load: () => Promise<void>;
  keep: (item: Kept) => void;
  drop: (id: string) => void;
  markSeen: (ids: string[]) => void;
  open: (id: string | null) => void;
  clear: () => Promise<void>;
};

const persist = (items: Kept[]) => { (items.length ? set(KEY, items) : del(KEY)).catch(() => undefined); };

export const useKept = create<State>()((setState, getState) => {
  const put = (items: Kept[]) => { setState({ items }); persist(items); };
  return {
    loaded: false,
    items: [],
    opening: null,
    load: async () => {
      try {
        setState({ items: (await get<Kept[]>(KEY)) ?? [], loaded: true });
      } catch {
        setState({ loaded: true });
      }
    },
    keep: (item) => put([...getState().items.filter((x) => x.id !== item.id), item]),
    drop: (id) => put(getState().items.filter((x) => x.id !== id)),
    markSeen: (ids) => {
      if (getState().items.some((x) => ids.includes(x.id) && !x.seen)) put(getState().items.map((x) => (ids.includes(x.id) ? { ...x, seen: true } : x)));
    },
    open: (opening) => setState({ opening }),
    clear: async () => {
      setState({ items: [], opening: null });
      try { await del(KEY); } catch { /* nothing stored */ }
    },
  };
});

export const muhurthamId = (x: Pick<KeptMuhurtham, 'event' | 'date' | 'placeId' | 'peopleIds'>) => ['muhurtham', x.event, x.date, x.placeId, ...[...x.peopleIds].sort()].join('|');
export const worryId = (kind: KeptWorry['kind'], personId: string) => `${kind}|${personId}`;

/** The date a kept thing is about: the window's own civil date, not the panchangam day it is listed under. */
export const keptDate = (x: Kept) => (x.kind === 'muhurtham' ? x.start.date : x.date);

/**
 * What still belongs on Today. A muhurtham and Elinati Shani leave the day after their date, Guru balam when its date
 * arrives, or the day after it moved on. A person who was removed, or whose birth details changed, takes a kept worry along.
 * Soonest first; Elinati Shani comes last whatever its date, because it is not something to look forward to.
 */
export function keptNow(items: Kept[], people: Profile[], today: string): Kept[] {
  return items
    .filter((x) => {
      if (x.kind === 'muhurtham') return today <= x.start.date;
      return people.find((p) => p.id === x.personId)?.derived?.rasi === x.rasi && (x.kind === 'guru-balam' && !x.ends ? today < x.date : today <= x.date);
    })
    .sort((a, b) => Number(a.kind === 'shani') - Number(b.kind === 'shani') || (keptDate(a) < keptDate(b) ? -1 : keptDate(a) > keptDate(b) ? 1 : 0));
}

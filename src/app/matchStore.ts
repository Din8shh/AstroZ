// The pair being matched. Names and birth details never go in the URL, and typed names are kept in memory only.
// Which two saved people were matched last is remembered on the phone, so Today can offer to pick it up.
import { create } from 'zustand';
import { del, get as read, set as write } from 'idb-keyval';
import type { Profile } from './profiles';

export type MatchBasis = 'chart' | 'names';
export type Slot = 'bride' | 'groom';

type Pair = { brideId: string; groomId: string };

type State = {
  basis: MatchBasis;
  /** Profile ids (chart basis). */
  brideId: string | null;
  groomId: string | null;
  /** Typed names (names basis) and the chosen nama-nakshatra candidate for each. */
  brideName: string;
  groomName: string;
  brideChoice: number;
  groomChoice: number;
  /** The last reading shown (score and the two names), for the Wishes marriage card. In memory only. */
  last: LastMatch | null;
  /** The two saved people of the last chart match, by id; null when there was none, undefined until the phone's storage was read. */
  pair: Pair | null | undefined;
  loadPair: () => Promise<void>;
  setBasis: (b: MatchBasis) => void;
  assign: (slot: Slot, id: string | null) => void;
  setName: (slot: Slot, name: string) => void;
  setChoice: (slot: Slot, i: number) => void;
  setLast: (last: LastMatch | null) => void;
  /** Bring a saved person into the pair. With a name only they are matched by names. */
  bring: (p: Profile, slot?: Slot) => void;
  reset: () => void;
};

export type LastMatch = { score: number; max: number; a: string; b: string };

const PAIR = 'lastPair';

/** The two saved people a match starts with when nobody was chosen: the last pair, else the first woman and man with birth details. */
export function usualPair(profiles: Profile[], pair: Pair | null): Pair | null {
  const born = profiles.filter((p) => p.birth);
  if (pair && [pair.brideId, pair.groomId].every((id) => born.some((p) => p.id === id))) return pair;
  const bride = born.find((p) => p.gender === 'f'), groom = born.find((p) => p.gender === 'm');
  return bride && groom ? { brideId: bride.id, groomId: groom.id } : null;
}

export const useMatch = create<State>()((set, get) => ({
  basis: 'chart',
  brideId: null,
  groomId: null,
  brideName: '',
  groomName: '',
  brideChoice: 0,
  groomChoice: 0,
  last: null,
  pair: undefined,
  loadPair: async () => {
    try { set({ pair: (await read<Pair>(PAIR)) ?? null }); } catch { set({ pair: null }); /* storage blocked */ }
  },
  setBasis: (basis) => set({ basis }),
  assign: (slot, id) => set(slot === 'bride' ? { brideId: id } : { groomId: id }),
  setName: (slot, name) => set(slot === 'bride' ? { brideName: name, brideChoice: 0 } : { groomName: name, groomChoice: 0 }),
  setChoice: (slot, i) => set(slot === 'bride' ? { brideChoice: i } : { groomChoice: i }),
  setLast: (last) => {
    set({ last });
    const { basis, brideId, groomId } = get();
    if (!last || basis !== 'chart' || !brideId || !groomId) return;
    set({ pair: { brideId, groomId } });
    write(PAIR, { brideId, groomId }).catch(() => undefined);
  },
  bring: (p, slot) => {
    const st = get();
    if (!p.birth) {
      const free = st.brideName.trim() ? 'groom' : 'bride';
      const to = slot ?? (p.gender === 'f' ? 'bride' : p.gender === 'm' ? 'groom' : free);
      st.setName(to, p.name);
      st.setBasis('names');
      return;
    }
    st.setBasis('chart');
    if (!slot && (st.brideId === p.id || st.groomId === p.id)) return;
    st.assign(slot ?? (p.gender === 'f' ? 'bride' : p.gender === 'm' ? 'groom' : st.brideId ? 'groom' : 'bride'), p.id);
  },
  reset: () => {
    set({ basis: 'chart', brideId: null, groomId: null, brideName: '', groomName: '', brideChoice: 0, groomChoice: 0, last: null, pair: null });
    del(PAIR).catch(() => undefined);
  },
}));

// The pair being matched. In memory only (names and birth details never go in the URL).
import { create } from 'zustand';
import type { Profile } from './profiles';

export type MatchBasis = 'chart' | 'names';
export type Slot = 'bride' | 'groom';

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

export const useMatch = create<State>()((set, get) => ({
  basis: 'chart',
  brideId: null,
  groomId: null,
  brideName: '',
  groomName: '',
  brideChoice: 0,
  groomChoice: 0,
  last: null,
  setBasis: (basis) => set({ basis }),
  assign: (slot, id) => set(slot === 'bride' ? { brideId: id } : { groomId: id }),
  setName: (slot, name) => set(slot === 'bride' ? { brideName: name, brideChoice: 0 } : { groomName: name, groomChoice: 0 }),
  setChoice: (slot, i) => set(slot === 'bride' ? { brideChoice: i } : { groomChoice: i }),
  setLast: (last) => set({ last }),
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
  reset: () => set({ basis: 'chart', brideId: null, groomId: null, brideName: '', groomName: '', brideChoice: 0, groomChoice: 0, last: null }),
}));

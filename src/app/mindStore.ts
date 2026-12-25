// What the Ask tab and the worry answers remember for this visit only (Design 3.0): the mood of the tab, a name typed
// when nobody is saved, the screen an answer was opened from, and which roads have been drawn once. In memory: none of
// it is stored, and none of it goes into a route.
import { create } from 'zustand';
import type { WorryAnswer, WorryKind, WorryReading } from '../engine/api';
import type { Profile } from './profiles';

export type Mood = 'plan' | 'mind';

type State = {
  mood: Mood;
  setMood: (m: Mood) => void;
  /** A name asked about without being saved. */
  typed: string | null;
  setTyped: (name: string | null) => void;
  /** Where the birth time leaves two rasis open: the one being looked at, for each person. */
  rasi: Record<string, number>;
  setRasi: (personId: string, rasi: number) => void;
  /** The route each answer was opened from, as "tab/rest". */
  from: Partial<Record<WorryKind, string>>;
  setFrom: (kind: WorryKind, route: string) => void;
  /** Everyone was deleted: nothing asked about them stays. */
  forget: () => void;
};

export const useMind = create<State>()((set) => ({
  mood: 'plan',
  setMood: (mood) => set({ mood }),
  typed: null,
  setTyped: (typed) => set({ typed }),
  rasi: {},
  setRasi: (id, rasi) => set((st) => ({ rasi: { ...st.rasi, [id]: rasi } })),
  from: {},
  setFrom: (kind, route) => set((st) => ({ from: { ...st.from, [kind]: route } })),
  forget: () => set({ typed: null, rasi: {}, from: {} }),
}));

/** Where more than one rasi is open: the answer being looked at. It starts with the star the reader gave this name. */
export function openAnswer(reading: WorryReading, picked: number | undefined, person: Profile | undefined): WorryAnswer {
  const own = person?.nameStar && reading.stars?.find((x) => x.number === person.nameStar!.nakshatra && x.pada === person.nameStar!.pada)?.rasi;
  return reading.answers.find((a) => a.rasi === (picked ?? own)) ?? reading.answers[0]!;
}

const drawn = new Set<string>();
/** True the first time it is asked for a key: a road draws itself once, not on every visit. */
export function firstTime(key: string): boolean {
  if (drawn.has(key)) return false;
  drawn.add(key);
  return true;
}

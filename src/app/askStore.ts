// The person being asked about, one question at a time (Design 3.0, "the sky asks"). In memory only: a half-given
// answer is never stored, and nothing of it goes into a route. The steps' routes hold no more than the step's name.
import { create } from 'zustand';
import type { Birth, Gender, Profile, RelationChoice } from './profiles';
import { RELATION_CHOICES, relationChoice } from './profiles';
import type { Place } from './places';
import { cameFrom, here, navigate } from './router';

export const STEPS = ['who', 'name', 'date', 'time', 'place'] as const;
export type Step = (typeof STEPS)[number];

export type Draft = {
  /** Set when these answers complete a person who is already saved (birth details added later). */
  id?: string;
  relation: RelationChoice | null;
  gender?: Gender | undefined;
  name: string;
  /** YYYY-MM-DD, or null until a date that exists is typed. */
  date: string | null;
  /** HH:mm, or null. `timeUnknown` is the reader saying so; skipping leaves both empty. */
  time: string | null;
  timeUnknown: boolean;
  place: Place | null;
  /** The route the reader came from ("wishes/marriage"), so Reveal can lead back there. */
  from: string | null;
};

const EMPTY: Draft = { relation: null, name: '', date: null, time: null, timeUnknown: false, place: null, from: null };

type State = {
  draft: Draft | null;
  /**
   * Where the last finished person was asked for, so Reveal's main button returns there. `seen`: their Reveal has been
   * left once, so opening it again plays the sky like anyone's. In memory only.
   */
  finished: { id: string; from: string | null; seen?: true } | null;
  set: (patch: Partial<Draft>) => void;
  begin: (patch?: Partial<Draft>) => void;
  finish: (id: string) => void;
  see: (id: string) => void;
  reset: () => void;
};

export const useAsk = create<State>()((set) => ({
  draft: null,
  finished: null,
  set: (patch) => set((s) => ({ draft: { ...(s.draft ?? EMPTY), ...patch } })),
  begin: (patch = {}) => set({ draft: { ...EMPTY, ...patch }, finished: null }),
  finish: (id) => set((s) => ({ draft: null, finished: { id, from: s.draft?.from ?? null } })),
  see: (id) => set((s) => (s.finished?.id === id ? { finished: { ...s.finished, seen: true } } : s)),
  reset: () => set({ draft: null, finished: null }),
}));

/** Where a new question starts from: the screen before this one, unless that is the asking flow itself. */
export function askedFrom(): string | null {
  const from = cameFrom();
  return from && !from.startsWith('family/new') ? from : null;
}

/** Ask for the birth details of someone saved with just a name; Reveal leads back to `from`. */
export function askBirthOf(p: Profile, from: string | null = here(), go = navigate): void {
  useAsk.getState().begin({ id: p.id, relation: relationChoice(p), gender: p.gender, name: p.name, from });
  go('family', 'new', 'date');
}

/** The answers as a profile. Unanswered things are left out, never guessed; a skipped birthplace is marked as such. */
export function profileFrom(d: Draft, name: string, home: Place, base: { id: string; createdAt: number }): Profile {
  const choice = RELATION_CHOICES.find((r) => r.id === (d.relation ?? 'other'))!;
  const gender = choice.gender ?? d.gender;
  const timeKnown = !d.timeUnknown && !!d.time;
  const birth: Birth | null = d.date
    ? { date: d.date, ...(timeKnown && { time: d.time! }), timeKnown, placeId: (d.place ?? home).id, ...(!d.place && { placeKnown: false as const }) }
    : null;
  return { ...base, name, relation: choice.relation, ...(gender && { gender }), ...(birth && { birth }) };
}

import { useEffect, useState } from 'react';
import type { BirthChart, BirthInput, FutureDetail, FutureOutlook, JobOutlook, MuhurthamQuery, MuhurthamResult, Name, NamaResult, YearOutlook } from '../../engine/api';
import { getEngine, initEngine } from '../../engine/client';
import { placeById, type Place } from '../places';
import type { Profile } from '../profiles';
import { answerTo, ask } from '../work';

/** A profile's birth details as the engine takes them: the place resolved to coordinates and time zone. */
export const birthInput = (b: NonNullable<Profile['birth']>, place: Place): BirthInput => ({
  date: b.date, ...(b.time && { time: b.time }), timeKnown: b.timeKnown, ...(b.placeKnown === false && { placeKnown: false }), place: { lat: place.lat, lon: place.lon, tz: place.tz },
});

type Names = { rasis: Name[]; rasisCompound: Name[]; nakshatras: Name[]; tithis: Name[]; futureHorizons: { options: number[]; default: number }; kootas: Record<string, Name>; classes: Record<string, Name> };
let namesCache: Promise<Names> | null = null;

/** Rasi / nakshatra names from the engine tables (loaded once). */
export function useNames(): Names | null {
  const [names, setNames] = useState<Names | null>(null);
  useEffect(() => {
    let live = true;
    namesCache ??= initEngine().then(() => getEngine().names());
    namesCache.then((n) => { if (live) setNames(n); }).catch(() => { namesCache = null; });
    return () => { live = false; };
  }, []);
  return names;
}

export type ChartState =
  | { status: 'loading' }
  | { status: 'ready'; chart: BirthChart | null; nama: NamaResult | null; place?: Place }
  | { status: 'error' };

/** Birth chart (when birth details exist) and nama nakshatra for a profile, computed in the worker. */
export function useChart(profile: Profile | undefined): ChartState {
  const [state, setState] = useState<ChartState>({ status: 'loading' });
  const key = profile ? JSON.stringify([profile.name, profile.birth]) : '';
  useEffect(() => {
    if (!profile) return;
    let live = true;
    setState({ status: 'loading' });
    readPerson(profile).then((read) => { if (live) setState({ status: 'ready', ...read }); }).catch(() => { if (live) setState({ status: 'error' }); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

/** The numbers stored on a profile (SPEC §5 `derived`), from a computed chart. Lagna only when the time is known. */
export function derivedFrom(chart: BirthChart | null, nama: NamaResult | null): NonNullable<Profile['derived']> {
  const namaNakshatra = nama ? [...new Set(nama.candidates.map((c) => c.nakshatra))] : undefined;
  return {
    ...(chart && { rasi: chart.moon.rasi, nakshatra: chart.moon.nakshatra, pada: chart.moon.pada }),
    ...(chart?.lagna && { lagna: chart.lagna.rasi }),
    ...(namaNakshatra?.length && { namaNakshatra }),
  };
}

/** One person's birth chart (null without a birth date) and nama nakshatra, worked out now. */
export async function readPerson(p: Pick<Profile, 'name' | 'birth'>): Promise<{ chart: BirthChart | null; nama: NamaResult | null; place?: Place }> {
  await initEngine();
  const engine = getEngine();
  const nama = await engine.namaNakshatra(p.name);
  if (!p.birth) return { chart: null, nama };
  const place = await placeById(p.birth.placeId);
  if (!place) throw new Error('unknown place');
  return { chart: await engine.birthChart(birthInput(p.birth, place)), nama, place };
}

export type MatchState = { status: 'loading' } | { status: 'ready'; reading: import('../../engine/api').MatchReading } | { status: 'error' } | { status: 'incomplete' };

/** Runs the match for the pair in the match store (chart basis: saved people; names basis: typed names). */
export function useMatchReading(sel: {
  basis: 'chart' | 'names';
  bride?: Profile | undefined; groom?: Profile | undefined;
  brideName: string; groomName: string; brideChoice: number; groomChoice: number;
}): MatchState {
  const [state, setState] = useState<MatchState>({ status: 'loading' });
  const key = JSON.stringify([sel.basis, sel.bride?.id, sel.bride?.birth, sel.groom?.id, sel.groom?.birth, sel.brideName, sel.groomName, sel.brideChoice, sel.groomChoice]);
  useEffect(() => {
    let live = true;
    (async () => {
      await initEngine();
      const engine = getEngine();
      const person = async (p: Profile) => {
        const place = p.birth ? await placeById(p.birth.placeId) : undefined;
        if (!p.birth || !place) throw new Error('no birth details');
        return { name: p.name, birth: birthInput(p.birth, place) };
      };
      let reading;
      if (sel.basis === 'chart') {
        if (!sel.bride || !sel.groom) { if (live) setState({ status: 'incomplete' }); return; }
        reading = await engine.match({ basis: 'chart', bride: await person(sel.bride), groom: await person(sel.groom) });
      } else {
        if (!sel.brideName.trim() || !sel.groomName.trim()) { if (live) setState({ status: 'incomplete' }); return; }
        reading = await engine.match({ basis: 'names', bride: { name: sel.brideName, namaChoice: sel.brideChoice }, groom: { name: sel.groomName, namaChoice: sel.groomChoice } });
      }
      if (live) setState({ status: 'ready', reading });
    })().catch(() => { if (live) setState({ status: 'error' }); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

export type MuhurthamState = { status: 'idle' } | { status: 'loading' } | { status: 'ready'; result: MuhurthamResult } | { status: 'error' };

/** Runs findMuhurtham in the worker on demand (not on every render): call `run(query)`. */
export function useMuhurthamSearch(): [MuhurthamState, (q: MuhurthamQuery) => Promise<MuhurthamResult | null>] {
  const [state, setState] = useState<MuhurthamState>({ status: 'idle' });
  const run = async (q: MuhurthamQuery) => {
    setState({ status: 'loading' });
    try {
      await initEngine();
      const result = await getEngine().findMuhurtham(q);
      setState({ status: 'ready', result });
      return result;
    } catch {
      setState({ status: 'error' });
      return null;
    }
  };
  return [state, run];
}

export type Load<T> = { status: 'idle' } | { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error' };

export type Town = { lat: number; lon: number; tz: string };
type Work<T> = { key: string; run: () => Promise<T> };

/** Several questions of one kind to the worker, answered one by one in the order given; a missing one stays idle. */
function useWorks<T>(works: (Work<T> | null)[]): Load<T>[] {
  const [done, setDone] = useState<Record<string, Load<T>>>({});
  const keys = works.map((w) => w?.key ?? '');
  useEffect(() => {
    let live = true;
    const put = (key: string, load: Load<T>) => { if (live) setDone((d) => ({ ...d, [key]: load })); };
    for (const w of works) {
      if (w && answerTo(w.key) === undefined) ask(w.key, w.run).then((data) => put(w.key, { status: 'ready', data }), () => put(w.key, { status: 'error' }));
    }
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys.join('\n')]);
  return works.map((w): Load<T> => {
    if (!w) return { status: 'idle' };
    const data = answerTo<T>(w.key);
    return data !== undefined ? { status: 'ready', data } : done[w.key] ?? { status: 'loading' };
  });
}

/** A question about one saved person: the birthplace is looked up, then the worker is asked. */
function about<T>(what: string, p: Profile | undefined, rest: unknown[], place: Town, run: (person: { id: string; birth: BirthInput }, town: Town) => Promise<T>): Work<T> | null {
  const birth = p?.birth;
  if (!p || !birth) return null;
  const town = { lat: place.lat, lon: place.lon, tz: place.tz };
  return {
    key: JSON.stringify([what, p.id, birth, ...rest, town]),
    run: async () => {
      const at = await placeById(birth.placeId);
      if (!at) throw new Error('no birthplace');
      await initEngine();
      return run({ id: p.id, birth: birthInput(birth, at) }, town);
    },
  };
}

/** Job outlook for saved people (each needs birth details) over `days` from `from`. */
export const useJobOutlooks = (people: (Profile | undefined)[], from: string, days: number, place: Town): Load<JobOutlook>[] =>
  useWorks(people.map((p) => about('job', p, [from, days], place, (person, town) => getEngine().jobOutlook({ person, from, days, place: town }))));

/** The Ugadi year containing `date` for each janma rasi given. */
export const useYearOutlooks = (rasis: (number | undefined)[], date: string, place: Town): Load<YearOutlook>[] =>
  useWorks(rasis.map((rasi) => {
    if (!rasi) return null;
    const town = { lat: place.lat, lon: place.lon, tz: place.tz };
    return { key: JSON.stringify(['year', rasi, date, town]), run: async () => { await initEngine(); return getEngine().yearOutlook({ rasi, date, place: town }); } };
  }));

/** Dasha timeline and transits for a saved person (needs birth details). */
export const useFutureOutlook = (profile: Profile | undefined, from: string, years: number | null, place: Town): Load<FutureOutlook> =>
  useWorks([years === null ? null : about('future', profile, [from, years], place, (person, town) => getEngine().futureOutlook({ person, from, years, place: town }))])[0]!;

/** One Future period in detail (a year, a month, a chapter or a mahadasha). */
export const useFutureDetail = (profile: Profile | undefined, start: string, end: string, place: Town): Load<FutureDetail> =>
  useWorks([about('period', profile, [start, end], place, (person, town) => getEngine().futureDetail({ person, start, end, place: town }))])[0]!;

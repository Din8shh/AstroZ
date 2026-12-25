// Guru balam and Elinati Shani for saved people, or for a name alone: whose rasi is asked about, where the planet stands
// from day to day, and the rules' answer as dates in the reader's town. Rules: rules/worry.ts and its tables.
import { DateTime } from 'luxon';
import type { BirthInput, WorryAnswer, WorryInput, WorryPerson, WorryReading } from '../api';
import type { Ephemeris } from '../ephemeris/types';
import nakshatras from '../tables/nakshatras.json';
import { angles } from './panchangam';
import { nakshatraName, rasiName, rasiOf } from './chart';
import { namaNakshatra } from './nama';
import { addDays, jdFromUnixMs, resolveLocal, startOfLocalDay, toLocal } from './time';
import { worryAnswer, worryRule, type Answer, type Piece, type RasiStay } from '../rules/worry';

const SECOND = 1 / 86_400;
/** Guru and Shani move under a quarter of a degree a day, so two days never hide a whole rasi. */
const STEP = 2;

/** Every stay of a planet in one rasi over [from, to]. The first and the last are cut at the ends of the range. */
export function rasiStays(e: Ephemeris, planet: 'jupiter' | 'saturn', from: number, to: number): RasiStay[] {
  const rasi = (t: number) => rasiOf(e.position(planet, t).longitude);
  const out: RasiStay[] = [];
  let start = from;
  const enter = (a: number, b: number) => {
    const r = rasi(a);
    if (rasi(b) === r) return;
    let lo = a, hi = b;
    while (hi - lo > SECOND) { const mid = (lo + hi) / 2; if (rasi(mid) === r) lo = mid; else hi = mid; }
    out.push({ start, end: hi, rasi: r });
    start = hi;
  };
  for (let a = from; a < to; a += STEP) {
    const b = Math.min(to, a + STEP);
    const va = e.position(planet, a).speed;
    if (va * e.position(planet, b).speed < 0) {
      // It turns inside this step: look at the turning point too, so a rasi it only just touches is not missed.
      let lo = a, hi = b;
      while (hi - lo > SECOND) { const mid = (lo + hi) / 2; if (e.position(planet, mid).speed * va > 0) lo = mid; else hi = mid; }
      enter(a, lo);
      enter(lo, b);
    } else enter(a, b);
  }
  out.push({ start, end: to, rasi: rasi(to) });
  return out;
}

/**
 * The rasis the Moon can have been in at birth. One, unless the time is unknown and the Moon changed rasi that day. When
 * the birthplace was skipped, its clock is a stand-in's: Indian time counts too, and a difference is a doubt.
 */
export function birthRasis(e: Ephemeris, birth: BirthInput): number[] {
  const moon = angles(e).moon;
  const zones = birth.placeKnown === false ? [...new Set([birth.place.tz, 'Asia/Kolkata'])] : [birth.place.tz];
  const seen = zones.flatMap((tz) => {
    if (birth.timeKnown && birth.time) return [rasiOf(moon(resolveLocal({ date: birth.date, time: birth.time, tz }).jdUt))];
    return [rasiOf(moon(startOfLocalDay(birth.date, tz))), rasiOf(moon(startOfLocalDay(addDays(birth.date, 1), tz) - SECOND))];
  });
  // In the order the Moon passes them, also across Meena to Mesha.
  return [...new Set(seen)].sort((a, b) => (((a - b + 18) % 12) - 6));
}

/** Whole years and months between two civil dates. */
function yearsMonths(from: string, to: string): { years: number; months: number } {
  const d = DateTime.fromISO(to, { zone: 'UTC' }).diff(DateTime.fromISO(from, { zone: 'UTC' }), ['years', 'months', 'days']);
  return { years: d.years, months: d.months };
}

const shift = (jd: number, by: { years?: number; months?: number }) => jdFromUnixMs(DateTime.fromMillis(Math.round((jd - 2440587.5) * 86_400_000), { zone: 'UTC' }).plus(by).toMillis());

export function worry(e: Ephemeris, staysOf: (planet: 'jupiter' | 'saturn', from: number, to: number) => RasiStay[], q: WorryInput): WorryReading[] {
  const { view } = worryRule(q.kind);
  const planet = q.kind === 'guru-balam' ? 'jupiter' : 'saturn';
  const now = resolveLocal({ date: q.from, time: '12:00', tz: q.tz }).jdUt;
  // Far enough back for the start of a running Elinati Shani (about eight years), and past the end of the long view.
  const stays = staysOf(planet, shift(now, { years: -12 }), shift(now, { years: view.years + 4 }));
  const L = (jd: number) => toLocal(jd, q.tz);
  const piece = ({ start, end }: Piece) => ({ start: L(start), end: L(end) });

  const answerView = (rasi: number): WorryAnswer => {
    const a: Answer = worryAnswer(q.kind, rasi, stays, now);
    const stay = (s: Answer['now']) => ({ ...s, rasiName: rasiName(s.rasi), start: L(s.start), end: L(s.end) });
    const start = shift(Math.min(now, a.run?.start ?? now), { months: -view.backMonths }), end = shift(now, { years: view.years });
    return {
      rasi, rasiName: rasiName(rasi),
      state: a.state, ...(a.status && { status: a.status }),
      now: stay(a.now),
      ...(a.date !== undefined && { date: L(a.date), days: Math.round(DateTime.fromISO(L(a.date).date, { zone: 'UTC' }).diff(DateTime.fromISO(q.from, { zone: 'UTC' }), 'days').days) }),
      soon: a.soon,
      ...(a.returns !== undefined && { returns: L(a.returns) }),
      ledger: a.ledger.map((r) => ({ ...r, pieces: r.pieces.map(piece) })),
      ...(a.part && { part: a.part }),
      ...(a.run && { run: { ...piece(a.run), behind: yearsMonths(L(a.run.start).date, q.from), ahead: yearsMonths(q.from, L(a.run.end).date) } }),
      ...(a.pause && { pause: piece(a.pause) }),
      ...(a.next !== undefined && { next: L(a.next) }),
      ...(a.ashtama && { ashtama: { until: L(a.ashtama.until), breaks: a.ashtama.breaks.map(piece) } }),
      stays: a.stays.filter((s) => s.end > start && s.start < end).map(stay),
      stretches: a.stretches.filter((x) => x.end > start && x.start < end).map((x) => ({ ...piece(x), kind: x.kind })),
      view: { start: L(start).date, end: L(end).date, years: view.years },
      todos: a.todos, remedies: a.remedies, reasons: a.reasons,
    };
  };

  return q.people.flatMap((p): WorryReading[] => {
    const who = rasisOf(e, p);
    if (!who) return [];
    const answers = who.rasis.map(answerView);
    const first = answers[0]!;
    const agree = answers.every((a) => a.state === first.state && a.date?.date === first.date?.date && a.ashtama?.until.date === first.ashtama?.until.date);
    const rasiCertain = who.basis === 'birth' && who.rasis.length === 1;
    return [{ id: p.id, kind: q.kind, basis: who.basis, ...(who.star && { star: who.star }), rasiCertain, approximate: !rasiCertain, answers, agree }];
  });
}

/** Birth details first; a name alone gives the rasi of its first sound (the first of several, as in name matching). */
function rasisOf(e: Ephemeris, p: WorryPerson): { basis: WorryReading['basis']; rasis: number[]; star?: WorryReading['star'] } | null {
  if (p.birth) return { basis: 'birth', rasis: birthRasis(e, p.birth) };
  const c = p.name ? namaNakshatra(p.name)?.candidates[0] : undefined;
  if (!c) return null;
  const rasi = rasiOf((c.nakshatra - 1) * nakshatras.spanDegrees + (c.pada - 0.5) * (nakshatras.spanDegrees / 4));
  return { basis: 'name', rasis: [rasi], star: { number: c.nakshatra, name: nakshatraName(c.nakshatra) } };
}

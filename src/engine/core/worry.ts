// Guru balam and Elinati Shani for saved people, or for a name alone: whose rasi is asked about, where the planet stands
// from day to day, and the rules' answer as dates in the reader's town. Rules: rules/worry.ts and its tables.
import { DateTime } from 'luxon';
import type { BirthInput, WorryAnswer, WorryInput, WorryPerson, WorryReading } from '../api';
import type { Ephemeris } from '../ephemeris/types';
import { angles } from './panchangam';
import { nakshatraName, rasiName, rasiOf } from './chart';
import { nameStars } from './nama';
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
 * the birthplace was skipped, its clock is a stand-in's: Indian time counts too, and a difference is a doubt. With one
 * rasi left the answer is still approximate, because the real birthplace can have had another clock again.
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
  const { view, planet } = worryRule(q.kind);
  const now = resolveLocal({ date: q.from, time: '12:00', tz: q.tz }).jdUt;
  // Far enough on both sides for a whole Elinati Shani (up to nine years) that is running now, or at the end of the long view.
  const stays = staysOf(planet, shift(now, { years: -12 }), shift(now, { years: view.years + 10 }));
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
    const agree = answers.every((a) => sameAnswer(a, first));
    const rasiCertain = who.basis === 'birth' && who.rasis.length === 1;
    return [{ id: p.id, kind: q.kind, basis: who.basis, ...(who.stars && { stars: who.stars }), ...(who.open && { open: who.open }), rasiCertain, approximate: !rasiCertain || p.birth?.placeKnown === false, answers, agree }];
  });
}

/** The same state with the same dates. When the next Elinati Shani starts is left out: it is never the same from two rasis. */
function sameAnswer(a: WorryAnswer, b: WorryAnswer): boolean {
  const dates = (x: WorryAnswer) => JSON.stringify([x.state, x.date?.date, x.returns?.date, x.ashtama?.until.date, x.ledger.map((r) => [r.kind, r.part, r.pieces.map((p) => [p.start.date, p.end.date])])]);
  return dates(a) === dates(b);
}

type Who = { basis: WorryReading['basis']; rasis: number[]; stars?: WorryReading['stars']; open?: WorryReading['open'] };

/** Birth details first; a name alone gives the rasis of the stars its first sound fits. */
function rasisOf(e: Ephemeris, p: WorryPerson): Who | null {
  if (p.birth) {
    const rasis = birthRasis(e, p.birth);
    return { basis: 'birth', rasis, ...(rasis.length > 1 && { open: p.birth.timeKnown && p.birth.time ? 'place' : 'time' }) };
  }
  const stars = (p.name ? nameStars(p.name) : []).map((c) => ({ number: c.nakshatra, pada: c.pada, name: nakshatraName(c.nakshatra), rasi: c.rasi }));
  if (!stars.length) return null;
  const rasis = [...new Set(stars.map((c) => c.rasi))];
  return { basis: 'name', rasis, stars, ...(rasis.length > 1 && { open: 'name' }) };
}

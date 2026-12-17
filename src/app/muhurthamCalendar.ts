// Design 2.0 diya calendar (handover section 5, design/handoff-2/Muhurtham.dc.html): month grids, the diya's size
// by score, whole-period hatching and the mini day wheel's arc. Display mapping only: every date, window and
// exclusion comes from engine.findMuhurtham (results[] and days[]).
import type { MuhurthamResult, MuhurthamWindowView } from '../engine/api';
import { ang, arcPath, pt, sunMinutes, toMinutes, type SunMinutes } from './dayWheel';

/**
 * Exclusions that cover a whole stretch of days (a month rule, a season, a combust planet): hatched on the
 * calendar with one legend line each. Exclusions of a single day (tithi, nakshatra, tarabalam…) stay plain.
 */
export const WHOLE_PERIOD: ReadonlySet<string> = new Set([
  'mh.x.kharmas', 'mh.x.adhika', 'mh.x.kshaya', 'mh.x.chaturmas', 'mh.x.combust', 'mh.x.pitruPaksha', 'mh.x.month',
]);

const utc = (date: string) => { const [y, m, d] = date.split('-').map(Number); return Date.UTC(y!, m! - 1, d!); };
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** "2027-02" for a date. */
export const monthOf = (date: string) => date.slice(0, 7);

/** The month n months after `month` (YYYY-MM). */
export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  return iso(Date.UTC(y!, m! - 1 + n, 1)).slice(0, 7);
}

/** Every month (YYYY-MM) touched by the searched range, first to last. */
export function monthsIn(from: string, days: number): string[] {
  const last = monthOf(iso(utc(from) + (Math.max(1, days) - 1) * 86_400_000));
  const out = [monthOf(from)];
  while (out[out.length - 1]! < last) out.push(shiftMonth(out[out.length - 1]!, 1));
  return out;
}

/** The month's dates and the weekday of its first day (0 = Sunday, the board's first column). */
export function monthDays(month: string): { lead: number; dates: string[] } {
  const first = utc(`${month}-01`);
  const n = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  return { lead: new Date(first).getUTCDay(), dates: Array.from({ length: n }, (_, i) => iso(first + i * 86_400_000)) };
}

export type DayCell = {
  date: string;
  day: number;
  /** Inside the searched range. Days outside it are disabled. */
  inRange: boolean;
  /** The day's best window, when it has one (keyed by panchangam day, as the engine reports it). */
  window?: MuhurthamWindowView;
  /** The top-ranked day of the whole search. */
  best: boolean;
  /** The day's main exclusion, when it had no window, and its values (a combust planet, a door…). */
  exclusion?: string;
  values?: Record<string, unknown>;
  /** That exclusion covers a whole period: the cell is hatched. */
  whole: boolean;
};

/** Cells for one month of a search. */
export function calendarCells(result: Pick<MuhurthamResult, 'results' | 'days'>, month: string): { lead: number; cells: DayCell[] } {
  const { lead, dates } = monthDays(month);
  const byDate = new Map(result.results.map((w) => [w.date, w]));
  const days = new Map(result.days.map((d) => [d.date, d]));
  const best = result.results[0]?.date;
  return {
    lead,
    cells: dates.map((date) => {
      const d = days.get(date);
      const w = byDate.get(date);
      const exclusion = d?.exclusion?.ruleId;
      return {
        date, day: Number(date.slice(8)), inRange: !!d, best: date === best,
        ...(w && { window: w }), ...(exclusion && { exclusion, values: d!.exclusion!.values }),
        whole: !!exclusion && WHOLE_PERIOD.has(exclusion),
      };
    }),
  };
}

/** Lit days in a month (the "{n} good dates" line). */
export const litCount = (cells: DayCell[]) => cells.filter((c) => c.window).length;

/** Whole-period exclusions in a month, in the order they first appear: one legend line each. */
export function legendRules(cells: DayCell[]): string[] {
  return [...new Set(cells.filter((c) => c.whole).map((c) => c.exclusion!))];
}

/**
 * The diya for a score, as on the board: the flame scales from 0.7 at 70 to 1.15 at 100 and its glow from
 * r 9 to 15; from 90 the flame burns orange. Scores under 70 get the smallest diya.
 */
export function diyaOf(score: number): { flame: number; glow: number; hot: boolean } {
  const k = Math.max(0, Math.min(1, (score - 70) / 30));
  return { flame: Math.round((0.7 + k * 0.45) * 100) / 100, glow: Math.round((9 + k * 6) * 10) / 10, hot: score >= 90 };
}

/** A window's minutes on its panchangam day (t past 1440 after midnight), and its length as the clock shows it. */
export function windowSpan(w: MuhurthamWindowView): { start: number; end: number; minutes: number; sun: SunMinutes } {
  const start = toMinutes(w.start, w.date), end = toMinutes(w.end, w.date);
  return { start, end, minutes: end - start, sun: sunMinutes({ date: w.date, ...w.sun }) };
}

/** Mini wheel geometry (the board's 86 px wheel): centre and radius in its viewBox. */
export const MINI = 86;
export const MINI_C = 43;
export const MINI_R = 35;

/** The window as an arc on the mini wheel (same ang() as Today), with its start point for the dot. */
export function miniArc(w: MuhurthamWindowView, r = MINI_R, c = MINI_C): { d: string; len: number; start: [number, number] } {
  const { start, end, sun } = windowSpan(w);
  const { d, len } = arcPath(start, Math.max(end, start + 1), r, sun, c);
  const [x, y] = pt(ang(start, sun), r, c);
  return { d, len: Math.max(len, 1), start: [Math.round(x * 10) / 10, Math.round(y * 10) / 10] };
}

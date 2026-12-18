// Design 2.0 day wheel: geometry and time helpers (handover sections 5 and 7). Pure display mapping, no
// astrology: every time comes from the engine as a LocalTime and is turned into minutes here.
//
// t is minutes from local midnight of the panchangam date, running past 1440 until the next sunrise.
// Angles: 0° = east (right), counter-clockwise positive. The day fills the upper half (sunrise at the
// left, sunset at the right); the night fills the lower half (sunset back round to the next sunrise).
import type { LocalTime } from '../engine/api';
import type { SunMinutes } from './sky';

export type { SunMinutes };

/** Wheel viewBox size and centre (the 340 px dial). */
export const WHEEL = 340;
export const CENTRE = WHEEL / 2;

/** A period on the wheel, in minutes. */
export type WheelPeriod<K = string> = { key: K; start: number; end: number; status: 'good' | 'avoid' };

const DAY_MS = 86_400_000;

/** Whole days from date a to date b (both YYYY-MM-DD). */
function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}

/**
 * Minutes t for a LocalTime: minutes since local midnight of the panchangam date `dayDate`, plus 1440 when its
 * date is the next day. Seconds are dropped, so t matches the HH:mm the app shows everywhere.
 */
export function toMinutes(x: LocalTime, dayDate: string): number {
  const h = Number(x.time.slice(0, 2)), m = Number(x.time.slice(3, 5));
  return daysBetween(dayDate, x.date) * 1440 + h * 60 + m;
}

/** Sunrise, sunset and next sunrise of a panchangam day, in minutes. */
export function sunMinutes(day: { date: string; sunrise: LocalTime; sunset: LocalTime; nextSunrise: LocalTime }): SunMinutes {
  return { sr: toMinutes(day.sunrise, day.date), ss: toMinutes(day.sunset, day.date), nsr: toMinutes(day.nextSunrise, day.date) };
}

/** Angle in degrees for minute t: 180 at sunrise, 0 at sunset, −180 at the next sunrise. */
export function ang(t: number, { sr, ss, nsr }: SunMinutes): number {
  return t <= ss ? 180 - (180 * (t - sr)) / (ss - sr) : (-180 * (t - ss)) / (nsr - ss);
}

/** Point at angle a (degrees) and radius r, in viewBox coordinates. */
export function pt(a: number, r: number, c = CENTRE): [number, number] {
  const q = (a * Math.PI) / 180;
  return [c + r * Math.cos(q), c - r * Math.sin(q)];
}

/** SVG path for the arc from t1 to t2 at radius r (clockwise on screen), and its length for stroke drawing. */
export function arcPath(t1: number, t2: number, r: number, sun: SunMinutes, c = CENTRE): { d: string; len: number } {
  const a1 = ang(t1, sun), a2 = ang(t2, sun);
  const [x1, y1] = pt(a1, r, c), [x2, y2] = pt(a2, r, c);
  const sweep = a1 - a2;
  return {
    d: `M${x1.toFixed(1)} ${y1.toFixed(1)}A${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    len: Math.ceil((r * sweep * Math.PI) / 180),
  };
}

/**
 * Minute of the day under a pointer at client (x, y) over a wheel whose box is `rect`. Uses only the angle
 * from the centre (atan2), so the whole dial is the drag target. Upper half: the day; lower half: the night.
 */
export function timeAt(x: number, y: number, rect: { left: number; top: number; width: number; height: number }, { sr, ss, nsr }: SunMinutes): number {
  const dx = x - (rect.left + rect.width / 2), dy = y - (rect.top + rect.height / 2);
  const a = (Math.atan2(-dy, dx) * 180) / Math.PI;
  return a >= 0 ? sr + ((180 - a) / 180) * (ss - sr) : ss + (-a / 180) * (nsr - ss);
}

/** Keeps t on the wheel: from sunrise to the next sunrise. */
export const clampT = (t: number, { sr, nsr }: SunMinutes) => Math.max(sr, Math.min(nsr, t));

export type WheelStatus<K> =
  | { kind: 'avoid' | 'good'; period: WheelPeriod<K>; endsIn: number }
  | { kind: 'clear'; next: WheelPeriod<K> | null; nextIn: number | null };

const contains = (p: WheelPeriod<unknown>, t: number) => t >= p.start && t < p.end;

/**
 * The verdict at minute t. Avoid beats good, good beats clear. For avoid and good: whole minutes until it
 * ends. For clear: the next period to start (either kind) and whole minutes until it does, or none.
 */
export function statusAt<K>(t: number, periods: readonly WheelPeriod<K>[], prefer?: K | null): WheelStatus<K> {
  const tm = Math.floor(t);
  // Among overlapping periods of the winning kind, the one the person tapped (prefer) names the verdict.
  const pickOf = (status: 'good' | 'avoid') => {
    const all = periods.filter((p) => p.status === status && contains(p, tm));
    return all.find((p) => prefer !== undefined && prefer !== null && p.key === prefer) ?? all[0];
  };
  const avoid = pickOf('avoid');
  if (avoid) return { kind: 'avoid', period: avoid, endsIn: avoid.end - tm };
  const good = pickOf('good');
  if (good) return { kind: 'good', period: good, endsIn: good.end - tm };
  const next = periods.filter((p) => p.start > tm).sort((a, b) => a.start - b.start)[0] ?? null;
  return { kind: 'clear', next, nextIn: next ? next.start - tm : null };
}

/** HH:mm for minute t (wraps past midnight; drops seconds like a clock). */
export function hm(t: number): string {
  const m = ((Math.floor(t) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** A duration in whole minutes (at least 1) split into hours and minutes, for the time.hm / time.h / time.m keys. */
export function splitDuration(minutes: number): { h: number; m: number } {
  const total = Math.max(1, Math.round(minutes));
  return { h: Math.floor(total / 60), m: total % 60 };
}

/** Moon lit fraction for tithi n (1 to 30): 0 at amavasya, 1 at purnima; waxing for n ≤ 15. */
export function moonLit(n: number): { lit: number; waxing: boolean } {
  return { lit: (1 - Math.cos((Math.PI * (n - 0.5)) / 15)) / 2, waxing: n <= 15 };
}

/** How much of a span has passed at t, 0 to 1. */
export function progress(t: number, start: number, end: number): number {
  return end > start ? Math.max(0, Math.min(1, (t - start) / (end - start))) : 1;
}

/** Ease in-out cubic, used by every wheel tween. */
export const easeInOutCubic = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

/**
 * Minute t of "now" for a panchangam day: the clock in the day's zone, as minutes from local midnight of
 * `dayDate` (plus 1440 after midnight). `nowLocal` is the current LocalTime-like date and time in that zone.
 */
export function nowMinutes(nowLocal: { date: string; time: string }, dayDate: string): number {
  return daysBetween(dayDate, nowLocal.date) * 1440 + Number(nowLocal.time.slice(0, 2)) * 60 + Number(nowLocal.time.slice(3, 5)) + Number(nowLocal.time.slice(6, 8) || 0) / 60;
}

/** Keyboard steps on the wheel slider (handover section 5): arrows 5 min, Page Up/Down 60 min, Home, End. */
export function keyStep(key: string, t: number, sun: SunMinutes): number | null {
  switch (key) {
    case 'ArrowRight': case 'ArrowUp': return clampT(Math.floor(t) + 5, sun);
    case 'ArrowLeft': case 'ArrowDown': return clampT(Math.floor(t) - 5, sun);
    case 'PageUp': return clampT(Math.floor(t) + 60, sun);
    case 'PageDown': return clampT(Math.floor(t) - 60, sun);
    case 'Home': return sun.sr;
    case 'End': return sun.nsr;
    default: return null;
  }
}

/**
 * SVG path (centred on 0,0) of the lit part of the Moon for tithi n (1 to 30), radius r. Waxing (shukla) is lit
 * on the right, waning (krishna) on the left; the terminator is a half-ellipse whose width follows cos(elongation).
 */
export function moonPath(n: number, r: number): string {
  const e = ((n - 0.5) * 12) % 360; // elongation in degrees at the middle of the tithi
  const k = Math.cos((e * Math.PI) / 180);
  const rx = Math.abs(k * r).toFixed(2);
  if (e < 180) return `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${e > 90 ? 1 : 0} 0 ${-r}Z`;
  return `M0 ${-r}A${r} ${r} 0 0 0 0 ${r}A${rx} ${r} 0 0 ${e < 270 ? 0 : 1} 0 ${-r}Z`;
}

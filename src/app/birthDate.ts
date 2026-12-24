// Typing a birth date or time as numbers (Design 3.0, steps 3 and 4). Three boxes that check only what a calendar can
// know: is it a real day, not in the future, and within the years the ephemeris covers. No astrology here.

/** Earliest date the bundled ephemeris files cover (swisseph .se1, 1800 to 2400). */
export const MIN_DATE = '1800-01-01';

export type DateParts = { d: string; m: string; y: string };
export type DateCheck =
  | { state: 'partial' }
  | { state: 'ok'; date: string }
  /** The month has fewer days: offer its last one. */
  | { state: 'fix'; why: 'day'; date: string; lastDay: number }
  /** The day and month are swapped: offer them the other way round. */
  | { state: 'fix'; why: 'month'; date: string; month: number }
  | { state: 'bad' };

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
export const isoDate = (y: number, m: number, d: number) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Checks the three boxes once all of them are filled in; `today` is the latest date allowed (YYYY-MM-DD). */
export function checkDate({ d, m, y }: DateParts, today: string): DateCheck {
  if (!d || !m || y.length < 4) return { state: 'partial' };
  const day = Number(d), month = Number(m), year = Number(y);
  const inRange = (date: string) => date >= MIN_DATE && date <= today;
  if (day < 1 || month < 1) return { state: 'bad' };
  if (month > 12) {
    const swapped = isoDate(year, day, month);
    return day <= 12 && month <= daysInMonth(year, day) && inRange(swapped) ? { state: 'fix', why: 'month', date: swapped, month } : { state: 'bad' };
  }
  const last = daysInMonth(year, month);
  if (day > last) {
    const date = isoDate(year, month, last);
    return day <= 31 && inRange(date) ? { state: 'fix', why: 'day', date, lastDay: last } : { state: 'bad' };
  }
  const date = isoDate(year, month, day);
  return inRange(date) ? { state: 'ok', date } : { state: 'bad' };
}

export const partsOf = (date: string | null): DateParts => {
  const [y = '', m = '', d = ''] = (date ?? '').split('-');
  return { d, m, y };
};

/** Month number by name, in English and Telugu, long and short, from the browser's own calendar words. */
let monthNames: Map<string, number> | null = null;
function monthByName(word: string): number | undefined {
  if (!monthNames) {
    monthNames = new Map();
    for (const locale of ['en-GB', 'en-US', 'te-IN']) for (const month of ['long', 'short'] as const) {
      const f = new Intl.DateTimeFormat(locale, { month, timeZone: 'UTC' });
      for (let i = 0; i < 12; i++) monthNames.set(f.format(Date.UTC(2001, i, 1)).replace(/\./g, '').toLowerCase(), i + 1);
    }
  }
  return monthNames.get(word.replace(/\./g, '').toLowerCase());
}

/**
 * A pasted date as day, month and year, or null when it is not one or can be read two ways: 02/11/1968 is November in
 * India and February in the United States, so the reader types that one. A named month, 1996-03-25, 25/03/1996 and
 * 03/25/1996 can only mean one day.
 */
export function readPastedDate(text: string): DateParts | null {
  const words = text.trim().replace(/(\d)(st|nd|rd|th)\b/gi, '$1').split(/[\s/.,-]+/).filter(Boolean);
  const out = (d: string, m: string | number, y: string): DateParts | null => {
    const D = Number(d), M = Number(m);
    return D >= 1 && D <= 31 && M >= 1 && M <= 12 && /^\d{4}$/.test(y) ? { d: pad(D), m: pad(M), y } : null;
  };
  const numbers = (a: string, b: string, y: string) => {
    if (Number(a) <= 12 && Number(b) <= 12 && Number(a) !== Number(b)) return null;
    return Number(b) > 12 ? out(b, a, y) : out(a, b, y);
  };
  if (words.length === 1) {
    const all = /^(\d{2})(\d{2})(\d{4})$/.exec(words[0]!);
    return all ? numbers(all[1]!, all[2]!, all[3]!) : null;
  }
  if (words.length !== 3) return null;
  const [a, b, c] = words as [string, string, string];
  const num = (x: string) => /^\d+$/.test(x);
  if (num(a) && !num(b)) { const m = monthByName(b); return m ? out(a, m, c) : null; } // 25 March 1996
  if (!num(a) && num(b)) { const m = monthByName(a); return m ? out(b, m, c) : null; } // March 25, 1996
  if (!num(a) || !num(b) || !num(c)) return null;
  if (a.length === 4) return out(c, b, a); // 1996-03-25
  return numbers(a, b, c);
}

export type TimeCheck = { state: 'partial' } | { state: 'ok'; time: string } | { state: 'bad' };

/** Two boxes, 24-hour clock. The hour alone is not a time yet. */
export function checkTime(h: string, m: string): TimeCheck {
  if (!h || m.length < 2) return Number(h) > 23 || Number(m) > 59 ? { state: 'bad' } : { state: 'partial' };
  return Number(h) > 23 || Number(m) > 59 ? { state: 'bad' } : { state: 'ok', time: `${pad(Number(h))}:${m}` };
}

/** A pasted time: 05:42, 5.42 or 5:42 pm. */
export function readPastedTime(text: string): { h: string; m: string } | null {
  const x = /^\s*(\d{1,2})[:.](\d{2})(?::\d{2})?\s*(am|pm)?\s*$/i.exec(text);
  if (!x) return null;
  let h = Number(x[1]);
  const half = x[3]?.toLowerCase();
  if (half && (h < 1 || h > 12)) return null;
  if (half) h = (h % 12) + (half === 'pm' ? 12 : 0);
  return h <= 23 && Number(x[2]) <= 59 ? { h: pad(h), m: x[2]! } : null;
}

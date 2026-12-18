// Diya calendar helpers (src/app/muhurthamCalendar.ts): month grids, cells from a search, the diya's size and
// the mini wheel's arc. Display mapping only; the windows come from the engine.
import { describe, expect, it } from 'vitest';
import type { LocalTime, MuhurthamResult, MuhurthamWindowView } from '../../src/engine/api';
import { calendarCells, diyaOf, legendRules, litCount, miniArc, monthDays, monthsIn, shiftMonth, windowSpan, WHOLE_PERIOD } from '../../src/app/muhurthamCalendar';
import { monthTitle, weekdaysShort } from '../../src/app/dates';

const lt = (date: string, time: string, jdUt = 0): LocalTime => ({ date, time: `${time}:00`, jdUt } as LocalTime);
const win = (date: string, start: [string, string], end: [string, string], score: number): MuhurthamWindowView => ({
  date, score, status: 'mixed', start: lt(start[0], start[1]), end: lt(end[0], end[1]),
  // Hyderabad, 11 Feb 2027: sunrise 06:44, sunset 18:16, next sunrise 06:43 (board values r.sr / r.ss).
  sun: { sunrise: lt(date, '06:44'), sunset: lt(date, '18:16'), nextSunrise: lt(next(date), '06:43') },
} as unknown as MuhurthamWindowView);
function next(date: string) { return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10); }

describe('months', () => {
  it('lists every month a search touches', () => {
    expect(monthsIn('2026-12-17', 90)).toEqual(['2026-12', '2027-01', '2027-02', '2027-03']);
    expect(monthsIn('2027-01-01', 59)).toEqual(['2027-01', '2027-02']);
    expect(monthsIn('2027-02-03', 1)).toEqual(['2027-02']);
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
  });

  it('lays a month out from Sunday, as the board does', () => {
    expect(monthDays('2027-01')).toMatchObject({ lead: 5 }); // 1 Jan 2027 is a Friday (board: first = 5)
    expect(monthDays('2027-02')).toMatchObject({ lead: 1 }); // 1 Feb 2027 is a Monday (board: first = 1)
    expect(monthDays('2027-02').dates).toHaveLength(28);
    expect(monthDays('2028-02').dates).toHaveLength(29);
    expect(weekdaysShort('en')).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    expect(monthTitle('2027-02', 'en')).toBe('February 2027');
  });
});

describe('cells', () => {
  const result: Pick<MuhurthamResult, 'results' | 'days'> = {
    results: [win('2027-02-11', ['2027-02-11', '12:08'], ['2027-02-11', '12:53'], 94), win('2027-01-14', ['2027-01-15', '02:13'], ['2027-01-15', '06:49'], 90)],
    days: [
      ...Array.from({ length: 13 }, (_, i) => ({ date: `2027-01-${String(i + 1).padStart(2, '0')}`, exclusion: { ruleId: 'mh.x.kharmas', values: {} } })),
      { date: '2027-01-14' }, { date: '2027-01-15', exclusion: { ruleId: 'mh.x.tithi', values: {} } },
      { date: '2027-02-11' },
    ],
  };

  it('lights days with a window, keyed by panchangam day, and marks the best', () => {
    const jan = calendarCells(result, '2027-01').cells;
    const d14 = jan.find((c) => c.date === '2027-01-14')!;
    expect(d14.window?.score).toBe(90); // the 02:13 window before dawn on the 15th belongs to the 14th
    expect(d14.best).toBe(false);
    const feb = calendarCells(result, '2027-02').cells;
    expect(feb.find((c) => c.date === '2027-02-11')).toMatchObject({ best: true, inRange: true });
    expect(litCount(feb)).toBe(1);
    expect(feb.find((c) => c.date === '2027-02-12')!.inRange).toBe(false); // not searched: disabled
  });

  it('hatches only whole-period exclusions and lists each once for the legend', () => {
    const jan = calendarCells(result, '2027-01').cells;
    expect(jan.find((c) => c.date === '2027-01-05')).toMatchObject({ exclusion: 'mh.x.kharmas', whole: true });
    expect(jan.find((c) => c.date === '2027-01-15')).toMatchObject({ exclusion: 'mh.x.tithi', whole: false });
    expect(legendRules(jan)).toEqual(['mh.x.kharmas']);
    for (const id of ['mh.x.kharmas', 'mh.x.adhika', 'mh.x.kshaya', 'mh.x.chaturmas', 'mh.x.combust', 'mh.x.pitruPaksha', 'mh.x.month']) expect(WHOLE_PERIOD.has(id)).toBe(true);
    for (const id of ['mh.x.tithi', 'mh.x.nakshatra', 'mh.x.tarabalam', 'mh.x.period']) expect(WHOLE_PERIOD.has(id)).toBe(false);
  });
});

describe('diya and mini wheel', () => {
  it('scales the diya with the score as on the board', () => {
    expect(diyaOf(94)).toEqual({ flame: 1.06, glow: 13.8, hot: true });
    expect(diyaOf(75)).toMatchObject({ glow: 10, hot: false });
    expect(Math.abs(diyaOf(75).flame - 0.775)).toBeLessThanOrEqual(0.0051);
    expect(diyaOf(100).flame).toBe(1.15);
    expect(diyaOf(40).flame).toBe(0.7);
  });

  it('measures the window as the clock shows it, past midnight too', () => {
    expect(windowSpan(win('2027-02-11', ['2027-02-11', '12:08'], ['2027-02-11', '12:53'], 94)).minutes).toBe(45);
    const dawn = windowSpan(win('2027-01-14', ['2027-01-15', '02:13'], ['2027-01-15', '06:49'], 90));
    expect([dawn.start, dawn.end, dawn.minutes]).toEqual([1440 + 133, 1440 + 409, 276]);
  });

  it('draws a midday window at the top of the mini wheel and a pre-dawn one at the lower left', () => {
    const noon = miniArc(win('2027-02-11', ['2027-02-11', '12:08'], ['2027-02-11', '12:53'], 94));
    expect(noon.start[1]).toBeLessThan(10); // near the top (y = 43 − 35)
    expect(Math.abs(noon.start[0] - 43)).toBeLessThan(5);
    const dawn = miniArc(win('2027-01-14', ['2027-01-15', '02:13'], ['2027-01-15', '06:49'], 90));
    expect(dawn.start[1]).toBeGreaterThan(43); // the night is the lower half
    expect(dawn.start[0]).toBeLessThan(43); // after midnight: past the bottom, towards sunrise on the left
    expect(dawn.d).toMatch(/^M[\d.]+ [\d.]+A35 35 0 0 1 [\d.]+ [\d.]+$/);
  });
});

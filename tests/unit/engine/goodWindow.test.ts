// The next clear good time (tables/good-window.json). Expected times are the Design 3.0 boards' own values: engine
// output for the app's Hyderabad on 24 and 25 December 2026.
import { describe, expect, it } from 'vitest';
import { createEngine } from '../../../src/engine/core/engine';
import type { DayPeriod, PeriodKind } from '../../../src/engine/core/dayPeriods';
import { loadEphemeris } from '../../../src/engine/ephemeris';
import { nextGoodWindow } from '../../../src/engine/rules/goodWindow';
import table from '../../../src/engine/tables/good-window.json';
import periodsTable from '../../../src/engine/tables/day-periods.json';

const P = (kind: PeriodKind, start: number, end: number): DayPeriod => ({ kind, start, end, name: { en: kind, te: null }, status: kind === 'abhijit' || kind === 'amrita' ? 'good' : 'avoid', verified: true });

describe('nextGoodWindow (pure rule)', () => {
  it('takes the earliest good period that has not ended', () => {
    const list = [P('amrita', 5, 6), P('abhijit', 2, 3)];
    expect(nextGoodWindow(list, 0, 10)?.period.kind).toBe('abhijit');
    expect(nextGoodWindow(list, 2.5, 10)?.period.kind).toBe('abhijit'); // running
    expect(nextGoodWindow(list, 3, 10)?.period.kind).toBe('amrita'); // over at its last second
    expect(nextGoodWindow(list, 6, 10)).toBeNull();
  });
  it.each(['rahu', 'yamagandam', 'gulika', 'durmuhurtham', 'varjyam'] as const)('leaves out a window that %s overlaps, whole', (kind) => {
    const r = nextGoodWindow([P('abhijit', 2, 3), P(kind, 2.9, 4), P('amrita', 5, 6)], 0, 10)!;
    expect(r.period.kind).toBe('amrita');
    expect(r.skipped).toMatchObject([{ by: [kind], period: { kind: 'abhijit' } }]);
    expect(r.reasons.at(-1)).toEqual({ ruleId: 'goodWindow.skipped', values: { kind: 'abhijit', by: [kind] } });
  });
  it('a period that only touches the window does not spoil it', () => {
    expect(nextGoodWindow([P('abhijit', 2, 3), P('varjyam', 3, 4), P('rahu', 1, 2)], 0, 10)?.period.kind).toBe('abhijit');
  });
  it('the table only names kinds the day periods know, good ones to offer and avoid ones to stay clear of', () => {
    const status = (k: string) => (periodsTable.kinds as Record<string, { status: string }>)[k]?.status;
    expect(table.kinds.map(status)).toEqual(table.kinds.map(() => 'good'));
    expect(table.clearOf.map(status)).toEqual(table.clearOf.map(() => 'avoid'));
    const avoid = Object.entries(periodsTable.kinds).filter(([, k]) => k.status === 'avoid').map(([id]) => id);
    expect([...table.clearOf].sort()).toEqual(avoid.sort()); // no avoid period is forgotten
  });
});

describe('engine.goodWindow', () => {
  const engine = createEngine(() => loadEphemeris());
  const hyd = { lat: 17.384, lon: 78.4564, tz: 'Asia/Kolkata' };
  const at = (iso: string) => Date.parse(iso) / 86_400_000 + 2440587.5;
  const hm = (x: { time: string }) => x.time.slice(0, 5);

  it('24 Dec 2026, 13:13: Amrita kalam 17:04 to 18:28 is next', async () => {
    const w = (await engine.goodWindow({ date: '2026-12-24', at: at('2026-12-24T13:13:00+05:30'), place: hyd }))!;
    expect([w.when, w.kind, w.start.date, hm(w.start), hm(w.end), w.status]).toEqual(['next', 'amrita', '2026-12-24', '17:04', '18:28', 'good']);
  });
  it('17:20 the same day: it is running', async () => {
    const w = (await engine.goodWindow({ date: '2026-12-24', at: at('2026-12-24T17:20:00+05:30'), place: hyd }))!;
    expect([w.when, w.kind]).toEqual(['now', 'amrita']);
  });
  it('22:15: tomorrow at 20:43, because Rahu kalam and Varjyam both run into tomorrow’s Abhijit', async () => {
    const w = (await engine.goodWindow({ date: '2026-12-24', at: at('2026-12-24T22:15:00+05:30'), place: hyd }))!;
    expect([w.when, w.kind, w.start.date, hm(w.start), hm(w.end)]).toEqual(['tomorrow', 'amrita', '2026-12-25', '20:43', '22:08']);
    expect(w.skipped.map((s) => [s.kind, hm(s.start), hm(s.end), s.by.map((b) => b.name.en)])).toEqual([['abhijit', '11:53', '12:38', ['Rahu kalam', 'Varjyam']]]);
  });
  it('by the strict rule Abhijit is only ever offered on Thursday and Saturday (table notes)', async () => {
    const seen = new Set<string>();
    for (let i = 0; i < 90; i++) {
      const date = new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10);
      const w = (await engine.goodWindow({ date, place: hyd }))!;
      if (w.kind === 'abhijit') seen.add(new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' }).format(Date.parse(`${w.start.date}T00:00:00Z`)));
    }
    expect([...seen].sort()).toEqual(['Saturday', 'Thursday']);
  });
  it('without a time: the first clear window of that day', async () => {
    const w = (await engine.goodWindow({ date: '2026-12-24', place: hyd }))!;
    expect(w.start.date).toBe('2026-12-24');
    expect(w.when).toBe('next');
  });
  it('for 60 days in three towns, no window offered overlaps an avoid period', async () => {
    const towns = [hyd, { lat: 41.85003, lon: -87.65005, tz: 'America/Chicago' }, { lat: 51.50853, lon: -0.12574, tz: 'Europe/London' }];
    for (const place of towns) {
      for (let i = 0; i < 60; i++) {
        const date = new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10);
        const w = await engine.goodWindow({ date, place });
        expect(w, `${place.tz} ${date}`).not.toBeNull();
        const days = [-1, 0, 1].map((k) => new Date(Date.parse(`${w!.start.date}T00:00:00Z`) + k * 86_400_000).toISOString().slice(0, 10));
        const avoid = (await Promise.all(days.map((d) => engine.dayPeriods(d, place)))).flat().filter((p) => p.status === 'avoid');
        expect(avoid.filter((a) => a.start.jdUt < w!.end.jdUt && a.end.jdUt > w!.start.jdUt), `${place.tz} ${date}`).toEqual([]);
      }
    }
  });
});

describe('birthplace not known', () => {
  const engine = createEngine(() => loadEphemeris());
  it('keeps the Moon and leaves the lagna out', async () => {
    const birth = { date: '1996-03-25', time: '05:42', timeKnown: true, place: { lat: 17.384, lon: 78.4564, tz: 'Asia/Kolkata' } };
    const [a, b] = await Promise.all([engine.birthChart(birth), engine.birthChart({ ...birth, placeKnown: false })]);
    expect(a.lagna).toBeDefined();
    expect(b.lagna).toBeUndefined();
    expect(b.approximate).toBe(false);
    expect(b.moon).toEqual(a.moon);
  });
});

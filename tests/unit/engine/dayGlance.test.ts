// A person's day at a glance (tables/day-glance.json). The expected marks are the Design 3.0 boards' own: engine output
// for the app's Hyderabad on 24 December 2026, for the two sample people.
import { describe, expect, it } from 'vitest';
import { createEngine } from '../../../src/engine/core/engine';
import { loadEphemeris } from '../../../src/engine/ephemeris';
import { dayGlance, markOf } from '../../../src/engine/rules/dayGlance';
import type { Status } from '../../../src/engine/rules/strength';
import table from '../../../src/engine/tables/day-glance.json';

const S = (start: number, end: number, status: Status) => ({ start, end, reading: { status, reasons: [] } });

describe('markOf (table)', () => {
  it.each([
    ['good', 'good', 'good', 'both'],
    ['good', 'avoid', 'mixed', 'star'],
    ['avoid', 'good', 'mixed', 'moon'],
    ['mixed', 'good', 'mixed', 'moon'], // Janma tara does not count as good
    ['avoid', 'avoid', 'gentle', 'gentle'],
    ['mixed', 'avoid', 'gentle', 'gentle'],
  ] as const)('tarabalam %s, chandrabalam %s → %s', (t, c, mark, line) => {
    expect(markOf(t, c)).toEqual({ mark, line });
  });
  it('the table has a mark for 0, 1 and 2 good strengths, and orders the same marks', () => {
    expect(Object.keys(table.marks).sort()).toEqual(['0', '1', '2']);
    expect([...table.order].sort()).toEqual(Object.values(table.marks).sort());
  });
});

describe('dayGlance (pure rule)', () => {
  it('cuts the day where either strength changes and says which way it turns', () => {
    const r = dayGlance([S(0, 6, 'avoid'), S(6, 10, 'good')], [S(0, 8, 'avoid'), S(8, 10, 'good')]);
    expect(r.map((x) => [x.start, x.end, x.mark])).toEqual([[0, 6, 'gentle'], [6, 8, 'mixed'], [8, 10, 'good']]);
    expect(r.map((x) => [x.line, x.turned, x.lineUntil])).toEqual([['gentle', false, 6], ['star', true, undefined], ['both', true, undefined]]);
  });
  it('a day that weakens says from when', () => {
    const r = dayGlance([S(0, 5, 'good'), S(5, 10, 'avoid')], [S(0, 10, 'good')]);
    expect(r[0]).toMatchObject({ mark: 'good', line: 'both', lineUntil: 5 });
    expect(r[1]).toMatchObject({ mark: 'mixed', line: 'moon', turned: false });
  });
  it('a line ends when the strength it names ends, also when the mark stays the same', () => {
    const r = dayGlance([S(0, 6, 'good'), S(6, 10, 'avoid')], [S(0, 6, 'avoid'), S(6, 10, 'good')]);
    expect(r.map((x) => [x.mark, x.line, x.lineUntil, x.turned])).toEqual([['mixed', 'star', 6, false], ['mixed', 'moon', undefined, false]]);
  });
  it('only the part right after a weaker one is called lighter', () => {
    const r = dayGlance([S(0, 2, 'avoid'), S(2, 10, 'good')], [S(0, 4, 'avoid'), S(4, 7, 'good'), S(7, 10, 'avoid')]);
    expect(r.map((x) => [x.mark, x.turned])).toEqual([['gentle', false], ['mixed', true], ['good', true], ['mixed', false]]);
  });
  it('a star and a rasi that begin together are one change, not two', () => {
    const r = dayGlance([S(0, 5, 'good'), S(5, 10, 'avoid')], [S(0, 5 + 1e-7, 'good'), S(5 + 1e-7, 10, 'avoid')]);
    expect(r.map((x) => x.mark)).toEqual(['good', 'gentle']);
  });
});

describe('engine.dayGlance', () => {
  const engine = createEngine(() => loadEphemeris());
  const hyd = { lat: 17.384, lon: 78.4564, tz: 'Asia/Kolkata' };
  const people = [{ id: 'm', nakshatra: 4, rasi: 2 }, { id: 'k', nakshatra: 8, rasi: 4 }];

  it('Meghana goes gently until the Moon leaves Ardra at 01:47, then it is mixed; Kiran is mixed all day', async () => {
    const [m, k] = await engine.dayGlance(people, '2026-12-24', hyd);
    expect(m!.segments.map((s) => s.mark)).toEqual(['gentle', 'mixed']);
    expect(m!.segments[0]!.lineUntil).toMatchObject({ date: '2026-12-25' });
    expect(m!.segments[0]!.lineUntil!.time.slice(0, 5)).toBe('01:47');
    expect(m!.segments[1]).toMatchObject({ turned: true, line: 'star' });
    expect(new Set(k!.segments.map((s) => s.mark))).toEqual(new Set(['mixed']));
    expect(k!.segments[0]).toMatchObject({ line: 'star', turned: false });
    expect(k!.id).toBe('k');
  });

  it('is the same reading as dayStrength, and every part covers the day without gaps, for every star over a fortnight', async () => {
    const all = Array.from({ length: 27 }, (_, i) => ({ id: String(i + 1), nakshatra: i + 1, rasi: Math.floor((i * 40) / 3 / 30) + 1 }));
    for (let d = 1; d <= 14; d++) {
      const date = `2027-01-${String(d).padStart(2, '0')}`;
      const list = await engine.dayGlance(all, date, hyd);
      for (const g of [list[0]!, list[8]!, list[26]!]) {
        const p = all.find((x) => x.id === g.id)!;
        const s = await engine.dayStrength(p, date, hyd);
        expect({ tarabalam: g.tarabalam, chandrabalam: g.chandrabalam }).toEqual(s);
      }
      for (const g of list) {
        expect(g.segments[0]!.start).toEqual(g.tarabalam[0]!.start);
        expect(g.segments.at(-1)!.end).toEqual(g.tarabalam.at(-1)!.end);
        g.segments.forEach((x, i) => {
          if (i) expect(x.start).toEqual(g.segments[i - 1]!.end);
          const mid = (x.start.jdUt + x.end.jdUt) / 2;
          const good = [g.tarabalam, g.chandrabalam].filter((l) => l.find((y) => mid >= y.start.jdUt && mid < y.end.jdUt)!.reading.status === 'good').length;
          expect(x.mark).toBe(['gentle', 'mixed', 'good'][good]);
          // What the line names holds in every part before its "until", and not in the part that starts there.
          const says = (y: typeof x) => (x.line === 'gentle' ? y.line === 'gentle' : x.line === 'both' ? y.line === 'both' : y.line === x.line || y.line === 'both');
          const rest = g.segments.slice(i), over = rest.findIndex((y) => !says(y));
          expect(x.lineUntil).toEqual(over < 0 ? undefined : rest[over]!.start);
        });
      }
    }
  });
});

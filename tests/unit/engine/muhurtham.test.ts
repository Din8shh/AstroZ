// Muhurtham scorer (tables/muhurtham.json, rules/muhurtham.ts, engine.findMuhurtham).
// SPEC §9 Phase 6 done-when: a 90-day search < 2 s, and no suggested window overlaps an avoid period (property test).
import { nameStar } from '../../../src/engine/core/nama';
import { describe, expect, it } from 'vitest';
import table from '../../../src/engine/tables/muhurtham.json';
import dayPeriodTable from '../../../src/engine/tables/day-periods.json';
import { dayExclusions, scoreDay, EVENT_IDS, type DayContext, type EventId } from '../../../src/engine/rules/muhurtham';
import type { DayPeriod } from '../../../src/engine/core/dayPeriods';
import { createEngine } from '../../../src/engine/core/engine';
import { loadEphemeris } from '../../../src/engine/ephemeris';
import { addDays } from '../../../src/engine/core/time';
import { amantaMasa } from '../../../src/engine/core/panchangam';
import type { Door, MuhurthamWindowView } from '../../../src/engine/api';

const HOUR = 1 / 24;
const VARAS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

describe('muhurtham table', () => {
  it('has the five events with valid lists and a source each', () => {
    expect(EVENT_IDS.sort()).toEqual(['business', 'gruhapravesam', 'job', 'vehicle', 'vivaham']);
    for (const id of EVENT_IDS) {
      const ev = table.events[id] as unknown as { source: string; nakshatras: { good: number[]; avoid: number[] }; tithis: { good: number[]; avoid: number[] }; varas: { good: string[]; avoid: string[] }; window: string; name: { en: string; te: string } };
      expect(ev.source.trim(), id).not.toBe('');
      expect(['daytime', 'fullDay']).toContain(ev.window);
      expect(ev.name.te, id).toMatch(/[ఀ-౿]/);
      for (const n of [...ev.nakshatras.good, ...ev.nakshatras.avoid]) expect(n).toBeGreaterThanOrEqual(1), expect(n).toBeLessThanOrEqual(27);
      for (const t of [...ev.tithis.good, ...ev.tithis.avoid]) expect(t).toBeGreaterThanOrEqual(1), expect(t).toBeLessThanOrEqual(15);
      for (const v of [...ev.varas.good, ...ev.varas.avoid]) expect(VARAS).toContain(v);
      expect(ev.varas.good.filter((v) => ev.varas.avoid.includes(v))).toEqual([]);
    }
  });

  it('removes every avoid-kind day period (so the property test covers all of them)', () => {
    const avoidKinds = Object.entries(dayPeriodTable.kinds).filter(([, k]) => k.status === 'avoid').map(([id]) => id);
    expect([...table.general.removePeriods].sort()).toEqual(avoidKinds.sort());
    const goodKinds = Object.entries(dayPeriodTable.kinds).filter(([, k]) => k.status === 'good').map(([id]) => id);
    expect([...table.general.preferPeriods].sort()).toEqual(goodKinds.sort());
  });

  it('entry groups split tithis 1–15 (amavasya aside) and doors map only to groups that exist', () => {
    const e = table.events.gruhapravesam.entry;
    expect(Object.values(e.groups).flat().sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    for (const g of Object.values(e.byDoor)) if (g) expect(Object.keys(e.groups)).toContain(g);
    expect(Object.values(e.byDoor)).not.toContain('rikta');
  });

  it.todo('pandit review: new-job table is unverified; gruhapravesam north/west doors have no tithi rule (sources disagree); chaturmas limits are the standard definition');
});

/** A plain day for unit tests: 06:00–18:00 sunrise/sunset, one span of each anga all day. */
function plainDay(over: Partial<DayContext> = {}): DayContext {
  const sunrise = 2461400.5 + 0.5 / 24; // arbitrary: 06:00 IST-ish in UT terms; only differences matter
  const sunset = sunrise + 12 * HOUR, nextSunrise = sunrise + 24 * HOUR;
  const span = (n: number) => [{ number: n, name: { en: '', te: null }, start: sunrise - HOUR, end: nextSunrise + HOUR }];
  const base = {
    date: '2027-02-11', sunrise, sunset, nextSunrise, vara: 'fri' as const,
    masa: { number: 11, adhika: false, kshaya: false }, sunriseTithi: 3, sunRasi: 10,
    planets: { venus: { separation: 30, retrograde: false }, jupiter: { separation: 60, retrograde: false } },
    tithi: span(3), nakshatra: span(4), yoga: span(16), karana: span(2),
    moonRasi: [{ start: sunrise - HOUR, end: nextSunrise + HOUR, index: 2 }],
    periods: [],
    ...over,
  };
  return {
    ...base,
    masaSpans: over.masaSpans ?? [{ start: sunrise - HOUR, end: nextSunrise + HOUR, ...base.masa }],
    sunRasiSpans: over.sunRasiSpans ?? [{ start: sunrise - HOUR, end: nextSunrise + HOUR, index: base.sunRasi }],
  };
}
const period = (kind: DayPeriod['kind'], start: number, end: number): DayPeriod => ({ kind, name: { en: kind, te: null }, status: 'avoid', start, end, verified: true });

describe('day-level exclusions', () => {
  const ids = (e: EventId, d: DayContext) => dayExclusions(e, d).map((r) => r.ruleId);
  it('vivaham: adhika, kshaya, chaturmas, kharmas, combust Venus/Jupiter', () => {
    expect(ids('vivaham', plainDay())).toEqual([]);
    expect(ids('vivaham', plainDay({ masa: { number: 5, adhika: true, kshaya: false } }))).toContain('mh.x.adhika');
    expect(ids('vivaham', plainDay({ masa: { number: 9, adhika: false, kshaya: true } }))).toContain('mh.x.kshaya');
    expect(ids('vivaham', plainDay({ masa: { number: 4, adhika: false, kshaya: false }, sunriseTithi: 11 }))).toContain('mh.x.chaturmas');
    expect(ids('vivaham', plainDay({ masa: { number: 4, adhika: false, kshaya: false }, sunriseTithi: 10 }))).not.toContain('mh.x.chaturmas');
    expect(ids('vivaham', plainDay({ masa: { number: 8, adhika: false, kshaya: false }, sunriseTithi: 10 }))).toContain('mh.x.chaturmas');
    expect(ids('vivaham', plainDay({ masa: { number: 8, adhika: false, kshaya: false }, sunriseTithi: 11 }))).not.toContain('mh.x.chaturmas');
    expect(ids('vivaham', plainDay({ sunRasi: 9 }))).toContain('mh.x.kharmas');
    expect(ids('vivaham', plainDay({ planets: { venus: { separation: 9, retrograde: false }, jupiter: { separation: 60, retrograde: false } } }))).toContain('mh.x.combust');
    // Retrograde Venus: 8° orb, so 9° is clear.
    expect(ids('vivaham', plainDay({ planets: { venus: { separation: 9, retrograde: true }, jupiter: { separation: 60, retrograde: false } } }))).not.toContain('mh.x.combust');
    expect(ids('vivaham', plainDay({ planets: { venus: { separation: 30, retrograde: false }, jupiter: { separation: 10.5, retrograde: false } } }))).toContain('mh.x.combust');
  });
  it('gruhapravesam: only its months; business: pitru paksha; vehicle has no month rules', () => {
    expect(ids('gruhapravesam', plainDay({ masa: { number: 9, adhika: false, kshaya: false } }))).toEqual(['mh.x.month']);
    expect(ids('gruhapravesam', plainDay({ masa: { number: 2, adhika: false, kshaya: false } }))).toEqual([]);
    expect(ids('business', plainDay({ masa: { number: 6, adhika: false, kshaya: false }, sunriseTithi: 20 }))).toEqual(['mh.x.pitruPaksha']);
    expect(ids('business', plainDay({ masa: { number: 6, adhika: false, kshaya: false }, sunriseTithi: 10 }))).toEqual([]);
    expect(ids('vehicle', plainDay({ sunRasi: 9, masa: { number: 4, adhika: true, kshaya: false } }))).toEqual([]);
  });
});

describe('windows within a day', () => {
  const people = [{ id: 'a', nakshatra: 4, rasi: 2 }];
  it('month rules are judged per stretch: a new moon or sankranti after sunrise changes the month mid-day', () => {
    const d = plainDay({ masa: { number: 3, adhika: false, kshaya: false }, vara: 'thu' });
    const nm = d.sunrise + 5 * HOUR; // Jyeshtha ends 5 h after sunrise; Ashadha is not a gruhapravesam month
    const masaSpans = [{ start: d.sunrise, end: nm, number: 3, adhika: false, kshaya: false }, { start: nm, end: d.nextSunrise, number: 4, adhika: false, kshaya: false }];
    const span2 = [{ number: 2, name: { en: '', te: null }, start: d.sunrise - HOUR, end: d.nextSunrise + HOUR }];
    const r = scoreDay('gruhapravesam', { ...d, masaSpans, tithi: span2 }, [], 'west'); // tithi 2 is bhadra = the west door
    expect(r.windows.length).toBeGreaterThan(0);
    for (const w of r.windows) expect(w.end).toBeLessThanOrEqual(nm + 1e-9);
    // Sun enters Dhanus 6 h after sunrise: vivaham windows stop there.
    const sk = d.sunrise + 6 * HOUR;
    const v = scoreDay('vivaham', { ...d, masa: { number: 9, adhika: false, kshaya: false }, masaSpans: [{ start: d.sunrise, end: d.nextSunrise, number: 9, adhika: false, kshaya: false }], sunRasiSpans: [{ start: d.sunrise, end: sk, index: 8 }, { start: sk, end: d.nextSunrise, index: 9 }] }, []);
    expect(v.windows.length).toBeGreaterThan(0);
    for (const w of v.windows) expect(w.end).toBeLessThanOrEqual(sk + 1e-9);
  });
  it('cuts out avoid periods and keeps the rest', () => {
    const d = plainDay();
    const rahu = period('rahu', d.sunrise + 3 * HOUR, d.sunrise + 4.5 * HOUR);
    const r = scoreDay('vehicle', { ...d, periods: [rahu] }, people);
    expect(r.windows.length).toBeGreaterThan(0);
    for (const w of r.windows) expect(w.end <= rahu.start || w.start >= rahu.end).toBe(true);
  });
  it('excludes rikta tithis, avoid yogas, Vishti karana, strict-list nakshatras and avoid varas', () => {
    const one = (over: Partial<DayContext>, e: EventId = 'vivaham', ppl = people) => scoreDay(e, plainDay(over), ppl);
    const span = (n: number, d = plainDay()) => [{ number: n, name: { en: '', te: null }, start: d.sunrise - HOUR, end: d.nextSunrise + HOUR }];
    expect(one({}).best).not.toBeNull();
    expect(one({ tithi: span(4) }).excluded[0]!.ruleId).toBe('mh.x.tithi');
    expect(one({ tithi: span(19) }).excluded[0]!.ruleId).toBe('mh.x.tithi'); // krishna chavithi is rikta too
    expect(one({ tithi: span(30) }).excluded[0]!.ruleId).toBe('mh.x.tithi');
    expect(one({ yoga: span(17) }).excluded[0]!.ruleId).toBe('mh.x.yoga');
    expect(one({ karana: span(8) }).excluded[0]!.ruleId).toBe('mh.x.karana'); // k = 8 is Vishti
    expect(one({ nakshatra: span(1) }).excluded[0]!.ruleId).toBe('mh.x.nakshatra'); // Ashwini is not on the vivaham list
    expect(one({ nakshatra: span(10) }, 'vehicle', []).best).not.toBeNull(); // non-strict events only score an unlisted star lower
    expect(one({ vara: 'sat' }).excluded[0]!.ruleId).toBe('mh.x.vara');
  });
  it("a participant's avoid tara removes the window; weak chandrabalam keeps it as mixed", () => {
    const d = plainDay();
    // Day star Rohini (4): from Krittika (3) the count is 2 (Sampat, good); from Ashwini (1) it is 4 (Kshema); from Mrigashira (5) it is 27 → tara 9.
    expect(scoreDay('vivaham', d, [{ id: 'x', nakshatra: 2, rasi: 2 }]).best).toBeNull(); // Bharani → Rohini = 3 (Vipat)
    const weakMoon = scoreDay('vivaham', d, [{ id: 'y', nakshatra: 3, rasi: 3 }]); // Moon in Vrishabha = 12th from Mithuna
    expect(weakMoon.best?.status).toBe('mixed');
    expect(weakMoon.best?.people[0]).toMatchObject({ chandraStatus: 'avoid', taraStatus: 'good' });
  });
  it('a gruhapravesam door limits tithis to its group (strict)', () => {
    const d = plainDay({ masa: { number: 11, adhika: false, kshaya: false }, vara: 'thu' });
    const east = scoreDay('gruhapravesam', d, [], 'east'); // tithi 3 is jaya; east = purna → strict: no window
    expect(east.best).toBeNull();
    expect(east.excluded[0]).toMatchObject({ ruleId: 'mh.x.door', values: { door: 'east', group: 'purna' } });
    const span2 = [{ number: 2, name: { en: '', te: null }, start: d.sunrise - HOUR, end: d.nextSunrise + HOUR }];
    const west2 = scoreDay('gruhapravesam', { ...d, tithi: span2 }, [], 'west'); // tithi 2 is bhadra; west = bhadra
    expect(west2.best?.door).toEqual({ door: 'west', group: 'bhadra', fits: true });
    expect(west2.best!.reasons.find((r) => r.ruleId === 'mh.door')!.values.fits).toBe(true);
    const north = scoreDay('gruhapravesam', d, [], 'north'); // tithi 3 is jaya; north = jaya
    expect(north.best?.door).toEqual({ door: 'north', group: 'jaya', fits: true });
    expect(north.best!.reasons.some((r) => r.ruleId === 'mh.door')).toBe(true);
  });
  it('reasons carry rule ids and values only, strongest first', () => {
    const w = scoreDay('vivaham', plainDay(), people).best!;
    for (const r of w.reasons) expect(Object.keys(r).sort()).toEqual(['ruleId', 'values']);
    expect(w.reasons[0]!.ruleId).toBe('mh.nakshatra');
  });
});

// ---------------------------------------------------------------------------------------------
describe('engine.findMuhurtham', () => {
  const engine = createEngine(() => loadEphemeris());
  const PLACES = {
    hyderabad: { lat: 17.385, lon: 78.4867, tz: 'Asia/Kolkata' },
    vijayawada: { lat: 16.5062, lon: 80.648, tz: 'Asia/Kolkata' },
    tirupati: { lat: 13.6288, lon: 79.4192, tz: 'Asia/Kolkata' },
    dallas: { lat: 32.7767, lon: -96.797, tz: 'America/Chicago' },
  };
  const couple = [{ id: 'a', nakshatra: 4, rasi: 2 }, { id: 'b', nakshatra: 13, rasi: 6 }];

  it('90-day search runs in under 2 s (SPEC §9 Phase 6)', async () => {
    await engine.init();
    const t0 = performance.now();
    const r = await engine.findMuhurtham({ event: 'vivaham', from: '2026-11-21', days: 90, place: PLACES.hyderabad, people: couple });
    const ms = performance.now() - t0;
    console.log(`findMuhurtham vivaham 90 days: ${ms.toFixed(0)} ms (engine ${r.ms} ms), ${r.results.length} days`);
    expect(ms).toBeLessThan(2000);
    expect(r.results.length).toBeGreaterThan(0);
  }, 20_000);

  it('a name alone counts as the star of its first sound, marked approximate; a name with no known sound counts for nothing', async () => {
    const q = { event: 'vivaham' as const, from: '2027-01-15', days: 40, place: PLACES.hyderabad };
    const star = nameStar('Kiran')!;
    const byName = await engine.findMuhurtham({ ...q, people: [couple[0]!, { id: 'k', name: 'Kiran' }, { id: 'x', name: '??' }] });
    const byStar = await engine.findMuhurtham({ ...q, people: [couple[0]!, { id: 'k', nakshatra: star.nakshatra, rasi: star.rasi }] });
    const plain = (r: typeof byName) => r.results.map((w) => ({ ...w, people: w.people.map(({ approximate: _, ...p }) => p) }));
    expect(byName.results.length).toBeGreaterThan(0);
    expect(plain(byName)).toEqual(plain(byStar));
    for (const w of byName.results) expect(w.people.map((p) => [p.id, p.approximate ?? false])).toEqual([['a', false], ['k', true]]);
    for (const w of byStar.results) expect(w.people.every((p) => !p.approximate)).toBe(true);
  }, 20_000);

  it('results are ranked and carry three reasons, panchanga, people and lagna', async () => {
    const r = await engine.findMuhurtham({ event: 'vivaham', from: '2026-11-21', days: 90, place: PLACES.hyderabad, people: couple });
    for (let i = 1; i < r.results.length; i++) expect(r.results[i - 1]!.score).toBeGreaterThanOrEqual(r.results[i]!.score);
    const w = r.results[0]!;
    expect(w.top).toHaveLength(3);
    expect(w.top.map((r) => r.ruleId)).not.toContain('mh.clear');
    expect(w.people.map((p) => p.id)).toEqual(['a', 'b']);
    expect(w.lagna.rasi).toBeGreaterThanOrEqual(1);
    expect(new Set(r.results.map((x) => x.date)).size).toBe(r.results.length); // one window per day
    // Kharmas (Sun in Dhanus, mid-Dec → mid-Jan) keeps vivaham out of those days.
    expect(r.exclusions.find((x) => x.ruleId === 'mh.x.kharmas')?.days).toBeGreaterThan(20);
  }, 20_000);

  it('nothing in range → nearest good day after it', async () => {
    // Gruhapravesam months are Magha, Phalguna, Vaishakha, Jyeshtha: a week in late November has none.
    const r = await engine.findMuhurtham({ event: 'gruhapravesam', from: '2026-11-22', days: 7, place: PLACES.hyderabad, people: couple, door: 'east' });
    expect(r.results).toEqual([]);
    expect(r.exclusions[0]).toMatchObject({ ruleId: 'mh.x.month', days: 7 });
    expect(r.nearest).toBeDefined();
    expect(r.nearest!.date > '2026-11-28').toBe(true);
    expect(r.nearest!.panchanga.masa.number).toBeOneOf([11, 12, 2, 3]); // the window's own month
    // Vivaham in the Dhanus kharmas: nothing that week, nearest after the Sun leaves Dhanus.
    const k = await engine.findMuhurtham({ event: 'vivaham', from: '2026-12-20', days: 7, place: PLACES.hyderabad, people: [] });
    expect(k.results).toEqual([]);
    expect(k.exclusions[0]!.ruleId).toBe('mh.x.kharmas');
    expect(k.nearest!.date >= '2027-01-14').toBe(true);
  }, 30_000);

  // Design 2.0 (handover section 7): two additive fields for the diya calendar and the mini day wheel.
  it('days[]: one entry per searched day; each exclusion is the one counted in exclusions', async () => {
    const cases: { event: EventId; from: string; days: number; door?: Door }[] = [
      { event: 'vivaham', from: '2026-11-21', days: 90 },
      { event: 'gruhapravesam', from: '2026-11-22', days: 30, door: 'east' },
      { event: 'business', from: '2026-09-15', days: 45 },
      { event: 'vehicle', from: '2027-03-01', days: 31 },
    ];
    for (const c of cases) {
      const r = await engine.findMuhurtham({ ...c, place: PLACES.hyderabad, people: couple });
      const label = `${c.event} ${c.from}`;
      expect(r.days.map((d) => d.date), label).toEqual(Array.from({ length: c.days }, (_, i) => addDays(c.from, i)));
      expect(r.days, label).toHaveLength(r.daysSearched);
      const withWindow = new Set(r.results.map((w) => w.date));
      for (const d of r.days) if (withWindow.has(d.date)) expect(d.exclusion, `${label} ${d.date}`).toBeUndefined();
      // For every rule, the days carrying it equal that rule's count; no day carries an uncounted rule.
      for (const x of r.exclusions) expect(r.days.filter((d) => d.exclusion?.ruleId === x.ruleId).length, `${label} ${x.ruleId}`).toBe(x.days);
      expect(r.days.filter((d) => d.exclusion).length, label).toBe(r.exclusions.reduce((n, x) => n + x.days, 0));
    }
  }, 60_000);

  it('the boards\' sample: vivaham Jan–Feb 2027, Hyderabad, Meghana and Kiran', async () => {
    const sample = [{ id: 'm', nakshatra: 4, rasi: 2 }, { id: 'k', nakshatra: 8, rasi: 4 }]; // Rohini/Vrishabha, Pushya/Karkataka
    const r = await engine.findMuhurtham({ event: 'vivaham', from: '2027-01-01', days: 59, place: PLACES.hyderabad, people: sample });
    // Dhanurmasam (Sun in Dhanus) to Makara sankranti: whole-period exclusions for the calendar's hatch.
    expect(r.days.find((d) => d.date === '2027-01-05')?.exclusion?.ruleId).toBe('mh.x.kharmas');
    expect(r.days.filter((d) => d.date <= '2027-01-13').every((d) => d.exclusion?.ruleId === 'mh.x.kharmas')).toBe(true);
    const feb11 = r.results.find((w) => w.date === '2027-02-11')!;
    expect(feb11.start.time.slice(0, 5)).toBe('12:08');
    expect(feb11.end.time.slice(0, 5)).toBe('12:53');
    expect(r.results[0]!.date).toBe('2027-02-11');
  }, 30_000);

  it('each window carries its panchangam day\'s sunrise, sunset and next sunrise', async () => {
    const r = await engine.findMuhurtham({ event: 'vehicle', from: '2027-03-01', days: 31, place: PLACES.dallas, people: couple });
    expect(r.results.length).toBeGreaterThan(5);
    for (const w of r.results) {
      const p = await engine.panchangam(w.date, PLACES.dallas);
      expect(w.sun, w.date).toEqual({ sunrise: p.sunrise, sunset: p.sunset, nextSunrise: p.nextSunrise });
      expect(w.sun.sunrise.date, w.date).toBe(w.date);
      expect(w.start.jdUt, w.date).toBeGreaterThanOrEqual(w.sun.sunrise.jdUt - 1e-9);
      expect(w.end.jdUt, w.date).toBeLessThanOrEqual(w.sun.nextSunrise.jdUt + 1e-9);
    }
  }, 30_000);

  it('regression: gruhapravesam windows after a mid-day new moon are not in the next (forbidden) month', async () => {
    const eph = await loadEphemeris();
    const allowed = table.events.gruhapravesam.exclude.months as number[];
    // Days the verifier found (2026–2028, Hyderabad, south door): amavasya ends after sunrise and the next month is not allowed.
    for (const date of ['2026-03-19', '2026-07-14', '2027-07-04', '2028-03-26']) {
      // The scenario is real: the day starts in an allowed month and a new moon moves it into a forbidden one.
      const pc = await engine.panchangam(date, PLACES.hyderabad);
      const atSunrise = amantaMasa(eph, pc.sunrise.jdUt + 1 / 86_400), atNext = amantaMasa(eph, pc.nextSunrise.jdUt - 1 / 86_400);
      expect(allowed, date).toContain(atSunrise.number);
      expect(allowed, date).not.toContain(atNext.number);
      const r = await engine.findMuhurtham({ event: 'gruhapravesam', from: date, days: 1, place: PLACES.hyderabad, people: [], door: 'south' });
      // Any window that day must end by the new moon.
      for (const w of r.results) expect(w.end.jdUt, `${date} ${w.end.time}`).toBeLessThanOrEqual(atSunrise.endNewMoon + 1e-9);
      for (const w of r.results) {
        for (const jd of [w.start.jdUt + 1 / 86_400, w.end.jdUt - 1 / 86_400]) {
          expect(allowed, `${date} ${w.start.time}`).toContain(amantaMasa(eph, jd).number);
        }
      }
    }
  }, 30_000);

  // Property: for random events, places, dates, doors and participants, every suggested window
  // (a) overlaps no avoid period of its day, the day before or the day after;
  // (b) has no avoided tithi, yoga or karana anywhere inside it;
  // (c) stays inside the event's allowed part of the day.
  it('property: no suggested window overlaps an avoid period or breaks a month rule', async () => {
    const eph = await loadEphemeris();
    /** Month facts recomputed independently at an instant (fresh amantaMasa, no cache). */
    const headAt = (jd: number, planets: Parameters<typeof dayExclusions>[1]['planets']) => {
      const sun = eph.position('sun', jd).longitude, moon = eph.position('moon', jd).longitude;
      const m = amantaMasa(eph, jd);
      return { masa: { number: m.number, adhika: m.adhika, kshaya: m.kshaya }, sunriseTithi: Math.floor((((moon - sun) % 360) + 360) % 360 / 12) + 1, sunRasi: Math.floor(sun / 30) + 1, planets };
    };
    const noCombust = { venus: { separation: 180, retrograde: false }, jupiter: { separation: 180, retrograde: false } };
    let seed = 20261121;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]!;
    const doors: Door[] = ['east', 'north', 'west', 'south'];
    const avoid = new Set(table.general.removePeriods);
    let checked = 0;
    for (let run = 0; run < 14; run++) {
      const event = pick(EVENT_IDS);
      const placeName = pick(Object.keys(PLACES) as (keyof typeof PLACES)[]);
      const place = PLACES[placeName];
      const from = addDays('2026-01-01', Math.floor(rand() * 900));
      const people = Array.from({ length: Math.floor(rand() * 3) }, (_, i) => ({ id: `p${i}`, nakshatra: 1 + Math.floor(rand() * 27), rasi: 1 + Math.floor(rand() * 12) }));
      const q = { event, from, days: 30, place, people, ...(event === 'gruhapravesam' && { door: pick(doors) }) };
      const r = await engine.findMuhurtham(q);
      const windows: MuhurthamWindowView[] = [...r.results, ...(r.nearest ? [r.nearest] : [])];
      for (const w of windows) {
        const label = `${event} ${placeName} ${w.date} ${w.start.time}–${w.end.time}`;
        expect(w.end.jdUt, label).toBeGreaterThan(w.start.jdUt);
        for (const date of [addDays(w.date, -1), w.date, addDays(w.date, 1)]) {
          for (const p of await engine.dayPeriods(date, place)) {
            if (!avoid.has(p.kind)) continue;
            const overlaps = p.start.jdUt < w.end.jdUt && p.end.jdUt > w.start.jdUt;
            expect(overlaps, `${label} overlaps ${p.kind} ${p.start.date} ${p.start.time}–${p.end.time}`).toBe(false);
          }
        }
        const pc = await engine.panchangam(w.date, place);
        const inside = (s: { start: { jdUt: number }; end: { jdUt: number } }) => s.start.jdUt < w.end.jdUt && s.end.jdUt > w.start.jdUt;
        const pt = (n: number) => (n === 30 ? 30 : ((n - 1) % 15) + 1);
        for (const t of pc.tithi.filter(inside)) expect(table.general.avoidTithis.includes(t.number) || table.general.avoidTithis.includes(pt(t.number)), `${label} tithi ${t.number}`).toBe(false);
        for (const y of pc.yoga.filter(inside)) expect(table.general.avoidYogas, `${label} yoga ${y.number}`).not.toContain(y.number);
        for (const k of pc.karana.filter(inside)) expect(k.name.en, `${label} karana`).not.toBe('Vishti');
        if (w.door?.group) expect(w.door.fits, `${label} door ${w.door.door}`).toBe(true);
        // (d) month rules (adhika, kshaya, month list, chaturmas, kharmas, pitru paksha) hold at both ends of the window.
        for (const jd of [w.start.jdUt + 1 / 86_400, w.end.jdUt - 1 / 86_400]) {
          expect(dayExclusions(event, headAt(jd, noCombust)).map((x) => x.ruleId), `${label} month rules at ${jd}`).toEqual([]);
        }
        expect(w.start.jdUt, label).toBeGreaterThanOrEqual(pc.sunrise.jdUt - 1e-9);
        const ev = table.events[event] as { window: string };
        expect(w.end.jdUt, label).toBeLessThanOrEqual((ev.window === 'daytime' ? pc.sunset.jdUt : pc.nextSunrise.jdUt) + 1e-9);
        checked++;
      }
    }
    console.log(`property: ${checked} windows checked`);
    expect(checked).toBeGreaterThan(50);
  }, 120_000);
});

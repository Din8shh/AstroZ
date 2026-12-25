// Guru balam and Elinati Shani: the days Guru and Shani change rasi against published almanacs, then the answers built
// on them. The expected dates below were read off the published rows by hand with the houses of gochara.json.
import { beforeAll, describe, expect, it } from 'vitest';
import published from '../../fixtures/ingress-published.json';
import table from '../../../src/engine/tables/worries.json';
import remedies from '../../../src/content/remedies.json';
import en from '../../../src/content/en.json';
import type { BirthInput, WorryAnswer, WorryKind, WorryReading } from '../../../src/engine/api';
import { createEngine } from '../../../src/engine/core/engine';
import { resolveLocal, toLocal } from '../../../src/engine/core/time';
import { rasiStays } from '../../../src/engine/core/worry';
import { runsOf, staysFrom, worryAnswer, worryHouses, type RasiStay } from '../../../src/engine/rules/worry';
import { loadEphemeris, type Ephemeris } from '../../../src/engine/ephemeris';

const IST = 'Asia/Kolkata';
const TOLERANCE_MIN = 2; // CLAUDE.md: other times ±2 min
const engine = createEngine(() => loadEphemeris());

describe('Guru and Shani change rasi when the almanacs say (tests/fixtures/ingress-published.json)', () => {
  let eph: Ephemeris;
  const stays: Record<string, RasiStay[]> = {};
  beforeAll(async () => {
    eph = await loadEphemeris();
    const jd = (date: string) => resolveLocal({ date, tz: IST }).jdUt;
    for (const p of ['jupiter', 'saturn'] as const) stays[p] = rasiStays(eph, p, jd('2019-01-01'), jd('2045-01-01'));
  });
  if (!published.verified) it.todo('confirm the dates with a person who keeps a printed panchangam');

  for (const r of published.rows as { source: string; planet: 'jupiter' | 'saturn'; rasi: number; date: string; time: string; tz: string; minutesApart?: number; dateApart?: boolean }[]) {
    it(`${r.planet} into rasi ${r.rasi}, ${r.date} ${r.time} (${r.source})${r.minutesApart === undefined ? '' : `: ${r.minutesApart} min apart, recorded`}`, () => {
      const at = resolveLocal({ date: r.date, time: r.time, tz: r.tz }).jdUt;
      const ours = stays[r.planet]!.filter((s) => s.rasi === r.rasi).sort((a, b) => Math.abs(a.start - at) - Math.abs(b.start - at))[0]!.start;
      expect(Math.abs((ours - at) * 1440 - (r.minutesApart ?? 0))).toBeLessThanOrEqual(TOLERANCE_MIN);
      // What a reader sees is the date.
      expect(toLocal(ours, IST).date === toLocal(at, IST).date).toBe(!r.dateApart);
    });
  }

  it('agrees with one full almanac to two minutes, but for one day when Shani is slow', () => {
    const full = published.rows.filter((r) => r.source === 'panchangbodh') as { minutesApart?: number; planet: string; date: string }[];
    expect(full.length).toBeGreaterThan(35);
    expect(full.filter((r) => r.minutesApart !== undefined).map((r) => `${r.planet} ${r.date}`)).toEqual(['saturn 2029-10-05']);
  });

  it('the stays follow one another without a gap, one rasi at a time', () => {
    for (const list of Object.values(stays)) {
      list.slice(1).forEach((s, i) => {
        expect(s.start).toBe(list[i]!.end);
        expect([1, 11]).toContain((s.rasi - list[i]!.rasi + 12) % 12);
      });
    }
  });

  it('finds a short return that a coarse look would step over', () => {
    // A made-up planet that crosses into the next rasi for less than two days around its turning point.
    const lon = (t: number) => 30.0004 - 0.0005 * (t - 101) ** 2;
    const fake = { position: (_: string, t: number) => ({ longitude: lon(t), latitude: 0, speed: -0.001 * (t - 101) }) } as unknown as Ephemeris;
    expect(rasiStays(fake, 'saturn', 90, 112).map((s) => s.rasi)).toEqual([1, 2, 1]);
  });
});

const VIJAYAWADA = { lat: 16.5062, lon: 80.648, tz: IST }, HYD = { lat: 17.384, lon: 78.4564, tz: IST }, GUNTUR = { lat: 16.2997, lon: 80.4573, tz: IST };
const birth = (date: string, time: string | null, place = HYD): BirthInput => ({ date, ...(time && { time }), timeKnown: !!time, place });
const PEOPLE = {
  meghana: birth('1996-03-25', '05:42', VIJAYAWADA), // Vrishabha
  kiran: birth('1993-08-16', '10:15'), // Karkataka
  amma: birth('1968-11-02', null, GUNTUR), // Meena all day
  revati: birth('1999-06-10', null), // Meena, then Mesha
};
const ask = async (kind: WorryKind, who: keyof typeof PEOPLE, from = '2026-12-24') => (await engine.worry({ kind, people: [{ id: who, birth: PEOPLE[who] }], from, tz: IST }))[0]!;
const only = (r: WorryReading): WorryAnswer => { expect(r.answers).toHaveLength(1); return r.answers[0]!; };
const dates = (a: WorryAnswer) => a.ledger.map((r) => [r.part ?? r.kind, r.state, ...r.pieces.map((p) => `${p.start.date}/${p.end.date}`)]);

describe('Guru balam', () => {
  it('with Kiran: names the first exit, says when it returns, and gives the gap a row', async () => {
    const r = await ask('guru-balam', 'kiran'), a = only(r);
    expect([a.rasi, a.state, a.status, a.now.rasi, a.now.house]).toEqual([4, 'with', 'good', 5, 2]);
    expect([a.date!.date, a.days, a.soon, a.returns!.date]).toEqual(['2027-01-25', 32, false, '2027-06-26']);
    expect(dates(a)).toEqual([
      ['with', 'here', '2026-10-31/2027-01-25'],
      ['between', 'ahead', '2027-01-25/2027-06-26'],
      ['with', 'ahead', '2027-06-26/2027-11-26'],
    ]);
    expect([r.rasiCertain, r.approximate, r.basis]).toEqual([true, false, 'birth']);
  });

  it('away from Meghana: names the day it returns', async () => {
    const a = only(await ask('guru-balam', 'meghana'));
    expect([a.rasi, a.state, a.status, a.now.house, a.date!.date, a.days]).toEqual([2, 'away', 'mixed', 4, '2027-11-26', 337]);
    expect(dates(a).slice(1)).toEqual([['with', 'ahead', '2027-11-26/2028-02-28'], ['with', 'ahead', '2028-07-24/2028-12-26']]);
    expect(a.ledger.filter((x) => x.state === 'here')).toHaveLength(1);
  });

  it('speaks of the coming change from 30 days before', async () => {
    expect(only(await ask('guru-balam', 'kiran', '2026-12-25')).soon).toBe(false);
    const a = only(await ask('guru-balam', 'kiran', '2026-12-28'));
    expect([a.soon, a.days, a.date!.date, a.returns!.date]).toEqual([true, 28, '2027-01-25', '2027-06-26']);
  });
});

describe('Elinati Shani', () => {
  it('Amma is in part 2 of 3: every piece of every part, and the last exit', async () => {
    const r = await ask('shani', 'amma'), a = only(r);
    expect([a.rasi, a.state, a.status, a.part, a.now.house]).toEqual([12, 'in', 'mixed', 2, 1]);
    expect(dates(a)).toEqual([
      [1, 'passed', '2022-04-29/2022-07-12', '2023-01-17/2025-03-29'],
      [2, 'here', '2025-03-29/2027-06-03', '2027-10-20/2028-02-23'],
      [3, 'ahead', '2027-06-03/2027-10-20', '2028-02-23/2029-08-08', '2029-10-05/2030-04-17'],
    ]);
    expect(a.date!.date).toBe('2030-04-17');
    expect([a.run!.behind, a.run!.ahead]).toEqual([{ years: 4, months: 7 }, { years: 3, months: 3 }]);
    // Her birth time is unknown, but both of her possible stars are in Meena: nothing about this answer is in doubt.
    expect([r.rasiCertain, r.approximate]).toEqual([true, false]);
  });

  it('a break inside it is a pause, not an end', async () => {
    const a = only(await ask('shani', 'amma', '2029-09-01'));
    expect([a.state, a.part, a.pause!.start.date, a.pause!.end.date, a.date!.date]).toEqual(['pause', 3, '2029-08-08', '2029-10-05', '2030-04-17']);
    expect(a.ledger.filter((x) => x.state === 'here').map((x) => x.part)).toEqual([3]);
    const b = only(await ask('shani', 'amma', '2022-10-01'));
    expect([b.state, b.part, b.pause!.end.date]).toEqual(['pause', 1, '2023-01-17']);
    expect(only(await ask('shani', 'amma', '2030-04-18')).state).toBe('out');
  });

  it('Kiran is not in it: no stamp, no to-dos, and the day the next one starts', async () => {
    const a = only(await ask('shani', 'kiran'));
    expect([a.state, 'status' in a, 'date' in a, a.next!.date, a.ashtama, a.now.house]).toEqual(['out', false, false, '2032-05-31', undefined, 9]);
    expect([a.todos, a.remedies, a.ledger]).toEqual([[], [], []]);
  });

  it('Ashtama Shani, for Simha: the last exit and the break before it', async () => {
    const at = resolveLocal({ date: '2026-12-24', time: '12:00', tz: IST }).jdUt;
    const e = await loadEphemeris();
    const a = worryAnswer('shani', 5, rasiStays(e, 'saturn', at - 4400, at + 12500), at);
    const d = (jd: number) => toLocal(jd, IST).date;
    expect([a.state, a.status, d(a.ashtama!.until), a.ashtama!.breaks.map((b) => [d(b.start), d(b.end)]), d(a.next!)]).toEqual(['out', undefined, '2028-02-23', [['2027-06-03', '2027-10-20']], '2034-07-13']);
  });
});

describe('whose rasi', () => {
  it('two rasis when the Moon changed rasi on a day with no birth time, in the order it passed them', async () => {
    const g = await ask('guru-balam', 'revati');
    expect(g.answers.map((a) => a.rasi)).toEqual([12, 1]);
    expect([g.rasiCertain, g.approximate, g.agree]).toEqual([false, true, false]);
    expect(g.answers.map((a) => [a.state, a.date!.date])).toEqual([['away', '2027-01-25'], ['with', '2027-01-25']]);
    const s = await ask('shani', 'revati');
    expect(s.answers.map((a) => [a.state, a.part])).toEqual([['in', 2], ['in', 1]]);
    expect(s.agree).toBe(false);
  });

  it('both answers can agree', async () => {
    // Mithuna and Karkataka: Shani in Meena is the 10th and the 9th house, so neither is in it.
    const r = (await engine.worry({ kind: 'shani', people: [{ id: 'n', birth: birth('1965-01-17', null) }], from: '2026-12-24', tz: IST }))[0]!;
    expect([r.answers.map((a) => a.rasi), r.answers.map((a) => a.state), r.agree, r.rasiCertain]).toEqual([[3, 4], ['out', 'out'], true, false]);
  });

  it('a name alone answers from its first sound and is approximate', async () => {
    const r = (await engine.worry({ kind: 'guru-balam', people: [{ id: 'x', name: 'Shiva' }], from: '2026-12-24', tz: IST }))[0]!;
    expect([r.basis, r.stars!.map((s) => s.name.en), r.answers.map((a) => a.rasi), r.open, r.rasiCertain, r.approximate]).toEqual(['name', ['Shatabhisha'], [11], undefined, false, true]);
    expect([r.answers[0]!.state, r.answers[0]!.date!.date]).toEqual(['with', '2027-01-25']);
  });

  it('a name in Latin letters that fits several stars gets an answer for each rasi, and the Telugu spelling settles it', async () => {
    const names = async (kind: 'guru-balam' | 'shani') => engine.worry({ kind, people: [{ id: 'l', name: 'Divya' }, { id: 't', name: 'దివ్య' }, { id: 'n', name: 'Naveen' }], from: '2026-12-25', tz: IST });
    const [l, t, n] = await names('shani');
    expect(l!.answers.map((a) => [a.rasi, a.state])).toEqual([[4, 'out'], [12, 'in']]);
    expect([l!.open, l!.agree, l!.stars!.map((s) => s.rasi)]).toEqual(['name', false, [4, 12]]);
    expect([t!.open, t!.answers.map((a) => [a.rasi, a.state])]).toEqual([undefined, [[12, 'in']]]);
    expect(n!.answers.map((a) => a.rasi)).toEqual([6, 8, 12]);
    const [g] = await names('guru-balam');
    expect(g!.answers.map((a) => a.state)).toEqual(['with', 'away']);
  });

  it('two rasis that are both out of it agree, and each keeps its own next date', async () => {
    const r = (await engine.worry({ kind: 'shani', people: [{ id: 'n', birth: birth('1990-01-09', null) }], from: '2026-12-25', tz: IST }))[0]!;
    expect([r.agree, r.open, r.answers.map((a) => [a.rasi, a.state, a.next!.date])]).toEqual([true, 'time', [[2, 'out', '2027-06-03'], [3, 'out', '2029-08-08']]]);
  });

  it('answers agree only when every date they show is the same', async () => {
    const people = Array.from({ length: 120 }, (_, i) => ({ id: String(i), birth: birth(new Date(Date.UTC(1990, 0, 1 + i * 3)).toISOString().slice(0, 10), null) }));
    const two = (await engine.worry({ kind: 'guru-balam', people, from: '2026-12-25', tz: IST })).filter((r) => r.answers.length > 1);
    expect(two.length).toBeGreaterThan(20);
    for (const r of two) {
      const shown = r.answers.map((a) => JSON.stringify([a.state, a.date?.date, a.returns?.date, a.ledger.map((x) => x.pieces.map((p) => [p.start.date, p.end.date]))]));
      expect(r.agree).toBe(shown[0] === shown[1]);
    }
  });

  it('a skipped birthplace is a doubt only when the other clock gives another rasi', async () => {
    const dallas = { lat: 32.7767, lon: -96.797, tz: 'America/Chicago' };
    const rasis = async (b: BirthInput) => (await engine.worry({ kind: 'shani', people: [{ id: 'x', birth: b }], from: '2026-12-24', tz: IST }))[0]!.answers.length;
    const noon = (date: string, place: typeof HYD, known = false) => rasis({ ...birth(date, '12:00', place), ...(known ? {} : { placeKnown: false }) });
    expect(await noon('1995-01-02', HYD)).toBe(1); // an Indian home town: the clock is the same either way
    expect(await noon('1995-01-02', dallas)).toBe(2); // noon in Dallas is eleven and a half hours later: the Moon has moved on
    expect(await noon('1995-01-03', dallas)).toBe(1); // later, but still in the same rasi
    expect(await noon('1995-01-02', dallas, true)).toBe(1); // born there, so there is no doubt
    const [p] = await engine.worry({ kind: 'shani', people: [{ id: 'x', birth: { ...birth('1995-01-02', '12:00', dallas), placeKnown: false } }], from: '2026-12-24', tz: IST });
    expect(p!.open).toBe('place'); // the time is known: it is the place that is missing
  });

  it('a skipped birthplace always reads approximate, also when one rasi is left', async () => {
    const at = async (b: BirthInput) => (await engine.worry({ kind: 'shani', people: [{ id: 'x', birth: b }], from: '2026-12-24', tz: IST }))[0]!;
    const known = await at(birth('1995-01-04', '12:00', HYD)), skipped = await at({ ...birth('1995-01-04', '12:00', HYD), placeKnown: false });
    expect([known.approximate, known.rasiCertain, known.answers.length]).toEqual([false, true, 1]);
    // Noon in Dallas that day is another rasi, so a home town in India proves nothing about the birth.
    expect([skipped.approximate, skipped.rasiCertain, skipped.answers.length]).toEqual([true, true, 1]);
    const dallas = await at(birth('1995-01-04', '12:00', { lat: 32.7767, lon: -96.797, tz: 'America/Chicago' }));
    expect(dallas.answers[0]!.rasi).not.toBe(skipped.answers[0]!.rasi);
  });

  it('answers several people at once in the order given and leaves out a person without a rasi', async () => {
    const r = await engine.worry({ kind: 'guru-balam', people: [{ id: 'a', birth: PEOPLE.amma }, { id: 'none' }, { id: 'k', birth: PEOPLE.kiran }], from: '2026-12-24', tz: IST });
    expect(r.map((x) => x.id)).toEqual(['a', 'k']);
  });
});

describe('for every rasi, over thirty years', () => {
  it('one row at most is under way, the end is a last exit, and the words stay calm', async () => {
    const e = await loadEphemeris();
    const jd = (date: string) => resolveLocal({ date, time: '12:00', tz: IST }).jdUt;
    const stays = { 'guru-balam': rasiStays(e, 'jupiter', jd('2008-01-01'), jd('2075-01-01')), shani: rasiStays(e, 'saturn', jd('2008-01-01'), jd('2090-01-01')) };
    for (const kind of ['guru-balam', 'shani'] as const) {
      for (let rasi = 1; rasi <= 12; rasi++) {
        for (let day = jd('2020-01-15'); day < jd('2050-01-01'); day += 47) {
          const a = worryAnswer(kind, rasi, stays[kind], day);
          expect(['good', 'mixed', undefined]).toContain(a.status);
          expect(a.ledger.filter((r) => r.state === 'here')).toHaveLength(a.state === 'out' ? 0 : 1);
          if (a.date !== undefined) expect(a.date).toBeGreaterThan(day);
          if (kind === 'guru-balam') expect(a.now.kind === 'with').toBe(a.state === 'with');
          else {
            const run = runsOf(staysFrom('shani', rasi, stays.shani), 'elinati').find((r) => r.start <= day && day < r.end);
            expect(a.date).toBe(run?.end);
            // Seven and a half years, longer when a first or a last touch comes before or after a long turn back.
            if (a.run) expect((a.run.end - a.run.start) / 365.25).toBeGreaterThan(7);
            if (a.run) expect((a.run.end - a.run.start) / 365.25).toBeLessThan(9);
            if (a.state === 'out') expect(a.next).toBeGreaterThan(day);
          }
        }
      }
    }
  });
});

describe('the long view', () => {
  it('ends no stretch of Elinati Shani before its last exit, also the one that runs past the end of the view', async () => {
    const e = await loadEphemeris();
    const jd = (date: string) => resolveLocal({ date, time: '12:00', tz: IST }).jdUt;
    const long = rasiStays(e, 'saturn', jd('2010-01-01'), jd('2085-01-01'));
    // Moons at the middle of each rasi: any birth in it will do, so ask by names that stand for one star.
    const asked = await engine.worry({ kind: 'shani', people: ['Anil', 'Uma', 'Kiran', 'Meghana', 'Padma', 'Ravi', 'Bhavani', 'Jyothi', 'Shiva'].map((name) => ({ id: name, name })), from: '2026-12-25', tz: IST });
    for (const r of asked) {
      const a = r.answers[0]!;
      const runs = runsOf(staysFrom('shani', a.rasi, long), 'elinati');
      for (const x of a.stretches.filter((y) => y.kind === 'elinati')) expect(runs.some((y) => Math.abs(y.end - x.end.jdUt) < 1 / 1440)).toBe(true);
    }
  });

  it('lists every stretch with Guru balam, and the named ones of Shani with their short breaks counted in', async () => {
    const g = only(await ask('guru-balam', 'kiran')), s = only(await ask('shani', 'amma'));
    expect(g.stretches.map((x) => x.start.date)).toEqual(g.stays.filter((x) => x.kind === 'with').map((x) => x.start.date));
    const run = s.stretches.find((x) => x.kind === 'elinati')!;
    expect([run.start.date, run.end.date]).toEqual([s.run!.start.date, s.run!.end.date]);
    expect(new Set(s.stretches.map((x) => x.kind))).toEqual(new Set(['elinati', 'ashtama', 'ardhashtama', 'support']));
    for (const list of [g.stretches, s.stretches]) expect(list.map((x) => x.start.jdUt)).toEqual(list.map((x) => x.start.jdUt).sort((a, b) => a - b));
  });

  it('puts a date in one stretch only, from every rasi', async () => {
    const jd = (date: string) => resolveLocal({ date, tz: IST }).jdUt;
    const stays = rasiStays(await loadEphemeris(), 'saturn', jd('2014-01-01'), jd('2060-01-01'));
    for (let rasi = 1; rasi <= 12; rasi += 1) {
      const all = worryAnswer('shani', rasi, stays, jd('2026-12-24')).stretches;
      for (let i = 1; i < all.length; i += 1) expect(all[i]!.start, `rasi ${rasi}`).toBeGreaterThanOrEqual(all[i - 1]!.end - 1e-6);
    }
  });
});

describe('tables/worries.json', () => {
  it('the words name the same houses as gochara.json', () => {
    const inWords = (key: 'worry.guru.why1' | 'worry.shani.why1') => en[key].match(/\d+/g)!.map(Number);
    expect(inWords('worry.guru.why1')).toEqual(worryHouses('guru-balam'));
    expect([...inWords('worry.shani.why1')].sort()).toEqual([...worryHouses('shani')].sort());
  });

  it('shows good, mixed or no stamp, with free remedies and to-dos that have words', () => {
    const ids = new Set(remedies.items.filter((r) => r.free).map((r) => r.id));
    for (const kind of Object.values(table.kinds)) {
      for (const st of Object.values(kind.states)) {
        expect(['good', 'mixed', null]).toContain(st.status);
        for (const r of st.remedies) expect(ids, r).toContain(r);
        for (const x of st.todos) expect(en, x).toHaveProperty([`todo.${x}.text`]);
      }
    }
  });
});

// Engine logic over the Ephemeris interface. Runs in the worker, and directly in Vitest.
import { DateTime } from 'luxon';
import { NoSunriseError, type AstroEngine, type BirthChart, type BirthInput, type DayGlance, type DayPanchangam, type DayPeriodView, type DayStrength, type Door, type EngineInfo, type FutureDetailInput, type FutureInput, type GeoPlace, type GoodWindow, type JobOutlookInput, type MatchPersonInput, type MatchReading, type MatchSideView, type MuhurthamDay, type MuhurthamQuery, type MuhurthamResult, type MuhurthamWindowView, type PlacementView, type PositionsResult, type SunTimes, type WorryInput, type YearOutlookInput } from '../api';
import type { Ephemeris } from '../ephemeris/types';
import { addDays, resolveLocal, startOfLocalDay, toLocal, type LocalMoment } from './time';
import { amantaMasa, angles, ayana, findCrossing, fiveAngas, names as angaNames, paksha, ruthu, samvatsara, vara, type AngaSpan, type Masa } from './panchangam';
import { dayPeriods, type DayFrame } from './dayPeriods';
import { chartAt, nakshatraName, nakshatraOf, rasiName, rasiOf, vimshottariDashas, type Placement } from './chart';
import { namaNakshatra, nameStar } from './nama';
import { chandrabalam, tarabalam } from '../rules/strength';
import { dayGlance } from '../rules/dayGlance';
import { LOOKAHEAD_DAYS, nextGoodWindow } from '../rules/goodWindow';
import { guidanceFor, matchCore, type MatchSide } from '../rules/matching';
import { verdict } from '../rules/verdict';
import { dayExclusions, scoreDay, type DayContext, type DayHead, type Participant, type VaraId, type Window } from '../rules/muhurtham';
import muhurthamTable from '../tables/muhurtham.json';
import futureTable from '../tables/future.json';
import tarabalamTable from '../tables/tarabalam.json';
import { futureDetail, futureOutlook, jobOutlook, kshayaUgadiToday, yearOutlook, type OutlookDeps } from './outlook';
import { rasiStays, worry } from './worry';
import nakshatraTable from '../tables/nakshatras.json';
import rasiTable from '../tables/rasis.json';
import kootaTable from '../tables/kootas.json';

export function createEngine(load: () => Promise<Ephemeris>): AstroEngine {
  let eph: Ephemeris | null = null;
  let info: EngineInfo | null = null;
  let loading: Promise<EngineInfo> | null = null;

  const init = (): Promise<EngineInfo> => {
    if (info) return Promise.resolve(info);
    loading ??= (async () => {
      const t0 = performance.now();
      eph = await load();
      // A broken wasm or data file shows up here rather than as wrong readings later.
      const ayanamsaJ2000 = eph.ayanamsa(2451545.0);
      if (!(Math.abs(ayanamsaJ2000 - 23.853) < 0.01)) throw new Error(`ephemeris self-check failed: ${ayanamsaJ2000}`);
      info = {
        ephemeris: eph.name,
        ayanamsa: 'lahiri',
        node: eph.options.node,
        sunrise: eph.options.sunrise,
        initMs: Math.round(performance.now() - t0),
        ayanamsaJ2000,
      };
      return info;
    })().catch((err: unknown) => {
      loading = null; // retry on the next call instead of caching the failure
      eph = null;
      throw err;
    });
    return loading;
  };

  const ready = async (): Promise<Ephemeris> => {
    await init();
    if (!eph) throw new Error('ephemeris failed to load');
    return eph;
  };

  const geo = (place: GeoPlace) => ({ lat: place.lat, lon: place.lon, ...(place.altitude !== undefined && { altitude: place.altitude }) });

  /** Sunrise on `date`, sunset after it, and the next sunrise, as JD UT. */
  const dayFrame = (e: Ephemeris, date: string, place: GeoPlace) => {
    const loc = geo(place);
    const dayStart = startOfLocalDay(date, place.tz);
    const dayEnd = startOfLocalDay(addDays(date, 1), place.tz);
    const sunrise = e.sunrise(dayStart, loc);
    if (sunrise === null || sunrise >= dayEnd) throw new NoSunriseError('no sunrise on this date at this place');
    const sunset = e.sunset(sunrise, loc);
    const nextSunrise = e.sunrise(sunrise + 1 / 1440, loc);
    if (sunset === null || nextSunrise === null) throw new NoSunriseError('no sunset or next sunrise at this place');
    const isoWeekday = DateTime.fromISO(date, { zone: place.tz }).weekday;
    return { sunrise, sunset, nextSunrise, isoWeekday };
  };

  // One day's computation serves both panchangam() and dayPeriods().
  const cache = new Map<string, ReturnType<typeof computeDay>>();
  // A lunar month spans ~30 days: reuse it for every sunrise inside it (two new-moon searches per month, not per day).
  const masas: Masa[] = [];
  const masaAt = (e: Ephemeris, jd: number) => {
    let m = masas.find((x) => jd >= x.startNewMoon && jd < x.endNewMoon);
    if (!m) {
      m = amantaMasa(e, jd);
      masas.push(m);
      if (masas.length > 8) masas.shift();
    }
    return m;
  };
  const computeDay = (e: Ephemeris, date: string, place: GeoPlace) => {
    const f = dayFrame(e, date, place);
    const angas = fiveAngas(e, f.sunrise, f.nextSunrise);
    const v = vara(f.isoWeekday);
    const masa = masaAt(e, f.sunrise);
    return { f, angas, v, masa };
  };
  const day = (e: Ephemeris, date: string, place: GeoPlace) => {
    const key = `${date}|${place.lat}|${place.lon}|${place.tz}`;
    let d = cache.get(key);
    if (!d) {
      d = computeDay(e, date, place);
      cache.set(key, d);
      if (cache.size > 16) cache.delete(cache.keys().next().value as string);
    }
    return d;
  };

  /** Spans of [from, to) where a body (Moon by default) stays in one division of `span` degrees. */
  const moonSpans = (e: Ephemeris, from: number, to: number, span: number, count: number, body: 'moon' | 'sun' = 'moon') => {
    const a = angles(e);
    const lon = a[body];
    const out: { start: number; end: number; index: number }[] = [];
    let start = from;
    let index = Math.floor(lon(start + 1 / 86_400) / span) + 1;
    while (start < to) {
      const end = Math.min(to, findCrossing(lon, (index % count) * span, start + 1 / 86_400, 1));
      out.push({ start, end, index });
      start = end;
      index = (index % count) + 1;
    }
    return out;
  };

  const periodsOf = (d: ReturnType<typeof computeDay>) =>
    dayPeriods({ sunrise: d.f.sunrise, sunset: d.f.sunset, nextSunrise: d.f.nextSunrise, vara: d.v.id as DayFrame['vara'] }, d.angas.nakshatra);

  /** The month, tithi, Sun and combust facts at one instant: enough for month rules, without the angas. */
  const dayHead = (e: Ephemeris, sunrise: number): DayHead & { masaStart: number } => {
    const pos = e.positions(sunrise);
    const sep = (x: number) => Math.abs((((x - pos.sun.longitude) % 360) + 540) % 360 - 180);
    const masa = masaAt(e, sunrise);
    const elongation = (((pos.moon.longitude - pos.sun.longitude) % 360) + 360) % 360;
    return {
      masaStart: masa.startNewMoon,
      masa: { number: masa.number, adhika: masa.adhika, kshaya: masa.kshaya },
      sunriseTithi: Math.floor(elongation / 12) + 1,
      sunRasi: rasiOf(pos.sun.longitude),
      planets: {
        venus: { separation: sep(pos.venus.longitude), retrograde: pos.venus.speed < 0 },
        jupiter: { separation: sep(pos.jupiter.longitude), retrograde: pos.jupiter.speed < 0 },
      },
    };
  };

  const dayContext = (e: Ephemeris, date: string, place: GeoPlace): { ctx: DayContext; d: ReturnType<typeof computeDay> } => {
    const d = day(e, date, place);
    const prev = day(e, addDays(date, -1), place);
    const { f, angas, v } = d;
    const periods = [...periodsOf(prev).filter((p) => p.end > f.sunrise), ...periodsOf(d)];
    // Months touching the day: a new moon after sunrise starts the next amanta month mid-day.
    const m0 = masaAt(e, f.sunrise);
    const span = (m: Masa, start: number, end: number) => ({ start, end, number: m.number, adhika: m.adhika, kshaya: m.kshaya });
    const masaSpans = m0.endNewMoon < f.nextSunrise
      ? [span(m0, f.sunrise, m0.endNewMoon), span(masaAt(e, m0.endNewMoon + 1 / 86_400), m0.endNewMoon, f.nextSunrise)]
      : [span(m0, f.sunrise, f.nextSunrise)];
    const { masaStart: _m, ...head } = dayHead(e, f.sunrise);
    void _m;
    const ctx: DayContext = {
      date, sunrise: f.sunrise, sunset: f.sunset, nextSunrise: f.nextSunrise,
      vara: v.id as VaraId,
      ...head,
      masaSpans,
      sunRasiSpans: moonSpans(e, f.sunrise, f.nextSunrise, rasiTable.spanDegrees, 12, 'sun'),
      tithi: angas.tithi, nakshatra: angas.nakshatra, yoga: angas.yoga, karana: angas.karana,
      moonRasi: moonSpans(e, f.sunrise, f.nextSunrise, rasiTable.spanDegrees, 12),
      periods,
    };
    return { ctx, d };
  };

  /** Someone whose strength counts; `approximate` when only a name was given. */
  type Asked = Participant & { approximate?: true };
  const windowView = (e: Ephemeris, raw: Window, ctx: DayContext, d: ReturnType<typeof computeDay>, place: GeoPlace, event: MuhurthamQuery['event'], asked: Asked[]): MuhurthamWindowView => {
    const L = (jd: number) => toLocal(jd, place.tz);
    // Shown to the minute: round inward so the displayed window never touches a neighbouring avoid period.
    const w = { ...raw, start: Math.ceil(raw.start * 1440 - 1e-6) / 1440, end: Math.floor(raw.end * 1440 + 1e-6) / 1440 };
    const span = (spans: AngaSpan[], n: number, name: (k: number) => { en: string; te: string | null }) => {
      const s = spans.find((x) => x.number === n && x.start < w.end && x.end > w.start) ?? spans[0]!;
      return { number: n, name: name(n), start: L(s.start), end: L(s.end) };
    };
    // An earlier karana is mentioned only when it was one the window had to avoid (e.g. "Vishti until 08:10").
    const avoidK = [...muhurthamTable.general.avoidKaranas, ...(muhurthamTable.events[event].avoidKaranas as string[])];
    const before = ctx.karana.filter((k) => k.end <= w.start && k.end > ctx.sunrise && avoidK.includes(angaNames.karana(k.number).en)).pop();
    const lagnaRasi = rasiOf(e.ascendant(w.start, { lat: place.lat, lon: place.lon }));
    const wm = masaAt(e, w.start); // the window's own month (a new moon after sunrise starts the next one)
    const taraName = (n: number) => { const t = tarabalamTable.taras.find((x) => x.tara === n)!; return { en: t.en, te: t.te ?? null }; };
    return {
      date: ctx.date, start: L(w.start), end: L(w.end), score: w.score, status: w.status,
      reasons: w.reasons,
      // The three strongest reasons that say something: no empty "preferred period", no always-true "clear of periods".
      top: w.reasons.filter((r) => !(r.ruleId === 'mh.preferred' && !r.values.kind) && r.ruleId !== 'mh.clear').slice(0, 3),
      panchanga: {
        vara: d.v, paksha: paksha(w.panchanga.tithi), masa: { number: wm.number, name: wm.name },
        tithi: span(ctx.tithi, w.panchanga.tithi, angaNames.tithi),
        nakshatra: span(ctx.nakshatra, w.panchanga.nakshatra, angaNames.nakshatra),
        yoga: span(ctx.yoga, w.panchanga.yoga, angaNames.yoga),
        karana: span(ctx.karana, w.panchanga.karana, angaNames.karana),
        ...(before && before.number !== w.panchanga.karana && { karanaBefore: { number: before.number, name: angaNames.karana(before.number), end: L(before.end) } }),
        moonRasi: { number: w.panchanga.moonRasi, name: rasiName(w.panchanga.moonRasi) },
      },
      people: w.people.map((p) => {
        const { nakshatra, rasi, approximate } = asked.find((x) => x.id === p.id)!;
        return { id: p.id, nakshatra, rasi, ...(approximate && { approximate }), tara: { number: p.tara, name: taraName(p.tara) }, taraStatus: p.taraStatus, house: p.house, chandraStatus: p.chandraStatus };
      }),
      lagna: { rasi: lagnaRasi, name: rasiName(lagnaRasi) },
      ...(w.door && { door: w.door }),
      sun: { sunrise: L(ctx.sunrise), sunset: L(ctx.sunset), nextSunrise: L(ctx.nextSunrise) },
    };
  };

  // Decades of Guru's and Shani's moves are the same for everyone and for every question of the day.
  const stayCache = new Map<string, ReturnType<typeof rasiStays>>();
  const staysOf = (e: Ephemeris) => (planet: 'jupiter' | 'saturn', from: number, to: number) => {
    const key = `${planet}|${from}|${to}`;
    let s = stayCache.get(key);
    if (!s) {
      s = rasiStays(e, planet, from, to);
      stayCache.set(key, s);
      if (stayCache.size > 4) stayCache.delete(stayCache.keys().next().value as string);
    }
    return s;
  };

  const outlookDeps = async (): Promise<OutlookDeps> => {
    const e = await ready();
    return {
      eph: e,
      birthChart: (b) => api.birthChart(b),
      findMuhurtham: (q) => api.findMuhurtham(q),
      masaAt: (jd) => masaAt(e, jd),
      sunriseOf: (date, place) => dayFrame(e, date, place).sunrise,
      tithiAtSunrise: (date, place) => day(e, date, place).angas.tithi[0]!.number,
    };
  };

  const api: AstroEngine = {
    init,

    async positions(at: LocalMoment): Promise<PositionsResult> {
      const e = await ready();
      const r = resolveLocal(at);
      return { jdUt: r.jdUt, utc: r.utc, note: r.note, ayanamsa: e.ayanamsa(r.jdUt), bodies: e.positions(r.jdUt) };
    },

    async sunTimes(date: string, place: GeoPlace): Promise<SunTimes> {
      const e = await ready();
      const loc = geo(place);
      const dayStart = startOfLocalDay(date, place.tz);
      const dayEnd = startOfLocalDay(addDays(date, 1), place.tz);
      // Polar night: the library returns null. A sunrise on a later civil date is not this date's.
      const found = e.sunrise(dayStart, loc);
      const sunrise = found !== null && found < dayEnd ? found : null;
      const sunset = e.sunset(sunrise ?? dayStart, loc);
      const nextSunrise = sunrise === null ? null : e.sunrise(sunrise + 1 / 1440, loc);
      const local = (jd: number | null) => (jd === null ? null : toLocal(jd, place.tz));
      return { sunrise: local(sunrise), sunset: local(sunset), nextSunrise: local(nextSunrise) };
    },

    async ascendant(at: LocalMoment, place: GeoPlace): Promise<number> {
      const e = await ready();
      return e.ascendant(resolveLocal(at).jdUt, { lat: place.lat, lon: place.lon });
    },

    async panchangam(date: string, place: GeoPlace): Promise<DayPanchangam> {
      const e = await ready();
      const { f, angas, v, masa } = day(e, date, place);
      const L = (jd: number) => toLocal(jd, place.tz);
      const anga = (s: AngaSpan) => ({ number: s.number, name: s.name, start: L(s.start), end: L(s.end) });
      const firstTithi = angas.tithi[0];
      if (!firstTithi) throw new Error('no tithi at sunrise');
      return {
        date,
        tz: place.tz,
        sunrise: L(f.sunrise),
        sunset: L(f.sunset),
        nextSunrise: L(f.nextSunrise),
        vara: v,
        tithi: angas.tithi.map(anga),
        nakshatra: angas.nakshatra.map((s) => ({ ...anga(s), padas: s.padas.map((p) => ({ pada: p.pada, end: L(p.end) })) })),
        yoga: angas.yoga.map(anga),
        karana: angas.karana.map(anga),
        paksha: paksha(firstTithi.number),
        masa: { number: masa.number, name: masa.name, adhika: masa.adhika, kshaya: masa.kshaya },
        ruthu: ruthu(masa.ruthu),
        ayana: ayana(e.position('sun', f.sunrise).longitude),
        // The year name changes at Ugadi by the same rule as yearOutlook (outlook.json year.ugadiRule).
        samvatsara: samvatsara(kshayaUgadiToday(e, masa, f.nextSunrise, (jd) => masaAt(e, jd)) ?? masa),
      };
    },

    async birthChart(input: BirthInput): Promise<BirthChart> {
      const e = await ready();
      const tz = input.place.tz;
      // Time unknown: Moon at local noon (SPEC §6); lagna is never computed. Birthplace unknown: no lagna
      // either, and the clock is a stand-in's, so the chart is approximate too.
      const known = input.timeKnown && !!input.time;
      const moment = resolveLocal({ date: input.date, time: known ? input.time! : '12:00', tz });
      const core = chartAt(e, moment.jdUt, { lat: input.place.lat, lon: input.place.lon }, known && input.placeKnown !== false);
      const view = (p: Placement): PlacementView => ({
        longitude: p.longitude, rasi: p.rasi, rasiName: rasiName(p.rasi), degree: p.degree,
        nakshatra: p.nakshatra, nakshatraName: nakshatraName(p.nakshatra), pada: p.pada, retrograde: p.retrograde,
      });
      const planets = Object.fromEntries(Object.entries(core.planets).map(([b, p]) => [b, view(p)])) as BirthChart['planets'];
      const { dashas, balanceYears } = vimshottariDashas(core.moon.longitude, moment.jdUt);
      const L = (jd: number) => toLocal(jd, tz);
      const chart: BirthChart = {
        approximate: !known || input.placeKnown === false,
        timeNote: known ? moment.note : 'noon',
        moon: view(core.moon),
        planets,
        dasha: {
          balanceYears,
          mahadashas: dashas.map((m) => ({ lord: m.lord, start: L(m.start), end: L(m.end), antardashas: m.antardashas.map((a) => ({ lord: a.lord, start: L(a.start), end: L(a.end) })) })),
        },
      };
      if (core.lagna) chart.lagna = view(core.lagna);
      if (!known) {
        const a = angles(e);
        const t0 = startOfLocalDay(input.date, tz);
        const t1 = startOfLocalDay(addDays(input.date, 1), tz) - 1 / 86_400;
        // Step forward around the circle (the Moon only moves forward): 26 → 1 is [26, 27, 1].
        const around = (x: number, y: number, count: number) => {
          const out = [x];
          for (let n = x; n !== y; ) out.push((n = (n % count) + 1));
          return out;
        };
        chart.dayRange = {
          nakshatras: around(nakshatraOf(a.moon(t0)), nakshatraOf(a.moon(t1)), 27),
          rasis: around(rasiOf(a.moon(t0)), rasiOf(a.moon(t1)), 12),
        };
      }
      return chart;
    },

    async namaNakshatra(name: string) {
      return namaNakshatra(name);
    },

    async match(input: { bride: MatchPersonInput; groom: MatchPersonInput; basis: 'chart' | 'names' }): Promise<MatchReading> {
      await ready();
      const NAK = nakshatraTable.spanDegrees;

      /** A side from a nama-nakshatra pada (names basis): Moon taken at the middle of that pada. */
      const fromName = (p: MatchPersonInput): { side: MatchSide; view: MatchSideView } | null => {
        const nama = namaNakshatra(p.name);
        const c = nama?.candidates[p.namaChoice ?? 0] ?? nama?.candidates[0];
        if (!nama || !c) return null;
        const lon = (c.nakshatra - 1) * NAK + (c.pada - 0.5) * (NAK / 4);
        const lo = (c.nakshatra - 1) * NAK + (c.pada - 1) * (NAK / 4), hi = lo + NAK / 4;
        const base = (rasiOf(lon) - 1) * 30;
        return {
          side: { nakshatra: c.nakshatra, rasi: rasiOf(lon), moonDegree: lon % 30, moonDegreeRange: [lo - base, hi - base] },
          view: { name: p.name, nakshatra: c.nakshatra, pada: c.pada, rasi: rasiOf(lon), approximate: true, aksharam: nama.aksharam, namaAmbiguous: nama.candidates.length > 1 && p.namaChoice === undefined },
        };
      };

      /** A side from a birth chart: Moon, Mars, and the lagna only when the birth time is known. */
      const fromChart = async (p: MatchPersonInput): Promise<{ side: MatchSide; view: MatchSideView }> => {
        if (!p.birth) throw new Error('birth details needed for a chart match');
        const c = await api.birthChart(p.birth);
        const side: MatchSide = { nakshatra: c.moon.nakshatra, rasi: c.moon.rasi, moonDegree: c.moon.degree, mars: { rasi: c.planets.mars.rasi } };
        if (c.lagna) side.lagnaRasi = c.lagna.rasi;
        return { side, view: { name: p.name, nakshatra: c.moon.nakshatra, pada: c.moon.pada, rasi: c.moon.rasi, approximate: c.approximate, ...(c.dayRange && { dayRange: c.dayRange }) } };
      };

      const namesB = fromName(input.bride), namesG = fromName(input.groom);
      let b: { side: MatchSide; view: MatchSideView }, g: { side: MatchSide; view: MatchSideView };
      if (input.basis === 'chart') {
        [b, g] = await Promise.all([fromChart(input.bride), fromChart(input.groom)]);
      } else {
        if (!namesB || !namesG) throw new Error('a name gives no nama nakshatra');
        b = namesB; g = namesG;
      }
      const core = matchCore(b.side, g.side);
      const names = input.basis === 'names';
      const peru = namesB && namesG ? matchCore(namesB.side, namesG.side) : null;
      const overall = verdict(b.side, g.side, core);
      const { todos, remedies } = guidanceFor(core, overall.id, names);
      return {
        basis: input.basis,
        approximate: names || b.view.approximate || g.view.approximate,
        status: overall.status, verdict: overall, score: core.score, max: core.max,
        kootas: core.kootas, rajju: core.rajju, vedha: core.vedha, kuja: core.kuja,
        bride: b.view, groom: g.view,
        ...(peru && { peruBalam: { status: peru.status, score: peru.score, max: peru.max, ambiguous: !!(namesB!.view.namaAmbiguous || namesG!.view.namaAmbiguous) } }),
        reasons: [{ ruleId: 'match.total', values: { score: core.score, max: core.max, band: core.status, basis: input.basis } }, ...overall.reasons],
        todos, remedies,
      };
    },

    async jobOutlook(q: JobOutlookInput) {
      return jobOutlook(await outlookDeps(), q);
    },

    async futureDetail(q: FutureDetailInput) {
      return futureDetail(await outlookDeps(), q);
    },

    async futureOutlook(q: FutureInput) {
      return futureOutlook(await outlookDeps(), q);
    },

    async yearOutlook(q: YearOutlookInput) {
      return yearOutlook(await outlookDeps(), q);
    },

    async findMuhurtham(q: MuhurthamQuery): Promise<MuhurthamResult> {
      const e = await ready();
      const t0 = performance.now();
      // A name alone stands for the star of its first sound; a name with no known sound counts for nothing.
      const people = q.people.flatMap((p): Asked[] => {
        if ('nakshatra' in p) return [p];
        const star = nameStar(p.name);
        return star ? [{ id: p.id, nakshatra: star.nakshatra, rasi: star.rasi, approximate: true }] : [];
      });
      const counts = new Map<string, { days: number; values: Record<string, unknown> }>();
      const scan = (date: string) => {
        let ctx: DayContext, d: ReturnType<typeof computeDay>;
        try {
          // Day-level rules first: a month or combust exclusion needs no angas, periods or windows.
          // A whole day is skipped only when the same month rule holds at both ends and nothing between can change it:
          // same amanta month and same Sun rasi at sunrise and at the next sunrise (tithi only rises within a month,
          // so a tithi range such as chaturmas that holds at both ends holds throughout).
          const f = dayFrame(e, date, q.place);
          const h0 = dayHead(e, f.sunrise), h1 = dayHead(e, f.nextSunrise - 1 / 86_400);
          const x0 = dayExclusions(q.event, h0), x1 = new Set(dayExclusions(q.event, h1).map((x) => x.ruleId));
          const whole = h0.masaStart === h1.masaStart && h0.sunRasi === h1.sunRasi ? x0.filter((x) => x1.has(x.ruleId)) : [];
          if (whole.length) return { r: { best: null, windows: [], excluded: whole.slice(0, 1) } };
          ({ ctx, d } = dayContext(e, date, q.place));
        } catch (err) { if (err instanceof NoSunriseError) return null; throw err; }
        const r = scoreDay(q.event, ctx, people, q.door);
        return { r, ctx, d };
      };
      const views: MuhurthamWindowView[] = [];
      const kept: { w: Window; ctx: DayContext; d: ReturnType<typeof computeDay> }[] = [];
      const days: MuhurthamDay[] = [];
      for (let i = 0; i < q.days; i++) {
        const date = addDays(q.from, i);
        const s = scan(date);
        if (!s) { days.push({ date }); continue; } // no sunrise (polar): nothing to show, nothing counted
        if (s.r.best && s.ctx && s.d) { kept.push({ w: s.r.best, ctx: s.ctx, d: s.d }); days.push({ date }); continue; }
        // The calendar marks each day with the same main exclusion that `exclusions` counts (at most one per day).
        const main = s.r.excluded[0];
        days.push(main ? { date, exclusion: { ruleId: main.ruleId, values: main.values } } : { date });
        for (const x of s.r.excluded) {
          const c = counts.get(x.ruleId) ?? { days: 0, values: x.values };
          c.days++;
          counts.set(x.ruleId, c);
        }
      }
      kept.sort((a, b) => b.w.score - a.w.score || a.w.start - b.w.start);
      for (const k of kept) views.push(windowView(e, k.w, k.ctx, k.d, q.place, q.event, people));
      let nearest: MuhurthamWindowView | undefined;
      if (!views.length) {
        for (let i = 0; i < muhurthamTable.nearestDays && !nearest; i++) {
          const s = scan(addDays(q.from, q.days + i));
          if (s?.r.best && s.ctx && s.d) nearest = windowView(e, s.r.best, s.ctx, s.d, q.place, q.event, people);
        }
      }
      return {
        event: q.event, results: views, ...(nearest && { nearest }), daysSearched: q.days,
        ...(q.event === 'gruhapravesam' && { guide: {
          byDoor: muhurthamTable.events.gruhapravesam.entry.byDoor as Record<Door, string | null>,
          groups: muhurthamTable.events.gruhapravesam.entry.groups,
          checklist: muhurthamTable.events.gruhapravesam.checklist,
        } }),
        exclusions: [...counts.entries()].map(([ruleId, c]) => ({ ruleId, days: c.days, values: c.values })).sort((a, b) => b.days - a.days),
        days,
        ms: Math.round(performance.now() - t0),
      };
    },

    async names() {
      return {
        rasis: rasiTable.items.map((r) => ({ en: r.en, te: r.te ?? null })),
        /** Telugu form used before రాశి / లగ్నం (e.g. వృషభ రాశి). */
        rasisCompound: rasiTable.items.map((r) => ({ en: r.en, te: r.teCompound ?? null })),
        nakshatras: nakshatraTable.items.map((r) => ({ en: r.en, te: r.te ?? null })),
        tithis: Array.from({ length: 30 }, (_, i) => angaNames.tithi(i + 1)),
        futureHorizons: { options: futureTable.horizons, default: futureTable.default },
        kootas: Object.fromEntries(Object.entries(kootaTable.kootas).map(([id, k]) => [id, { en: k.name.en, te: k.name.te ?? null }])),
        classes: Object.fromEntries(Object.entries(kootaTable.classNames).map(([id, n]) => [id, { en: n.en, te: n.te ?? null }])),
      };
    },

    async dayStrength(person: { nakshatra: number; rasi: number }, date: string, place: GeoPlace): Promise<DayStrength> {
      const e = await ready();
      const { f } = day(e, date, place);
      const L = (jd: number) => toLocal(jd, place.tz);
      // Split the day where the Moon enters a new nakshatra (tarabalam) or rasi (chandrabalam).
      const segments = (span: number, count: number) => moonSpans(e, f.sunrise, f.nextSunrise, span, count);
      return {
        tarabalam: segments(nakshatraTable.spanDegrees, 27).map((s) => ({ start: L(s.start), end: L(s.end), reading: tarabalam(person.nakshatra, s.index) })),
        chandrabalam: segments(rasiTable.spanDegrees, 12).map((s) => ({ start: L(s.start), end: L(s.end), reading: chandrabalam(person.rasi, s.index) })),
      };
    },

    async worry(q: WorryInput) {
      const e = await ready();
      return worry(e, staysOf(e), q);
    },

    async dayGlance(people: { id: string; nakshatra: number; rasi: number }[], date: string, place: GeoPlace): Promise<DayGlance[]> {
      const e = await ready();
      const { f } = day(e, date, place);
      const L = (jd: number) => toLocal(jd, place.tz);
      // The Moon's moves are the same for everyone: found once, then read for each person.
      const stars = moonSpans(e, f.sunrise, f.nextSunrise, nakshatraTable.spanDegrees, 27);
      const rasis = moonSpans(e, f.sunrise, f.nextSunrise, rasiTable.spanDegrees, 12);
      const local = <R>(s: { start: number; end: number; reading: R }) => ({ start: L(s.start), end: L(s.end), reading: s.reading });
      return people.map((p) => {
        const tara = stars.map((s) => ({ start: s.start, end: s.end, reading: tarabalam(p.nakshatra, s.index) }));
        const chandra = rasis.map((s) => ({ start: s.start, end: s.end, reading: chandrabalam(p.rasi, s.index) }));
        return {
          id: p.id,
          tarabalam: tara.map(local),
          chandrabalam: chandra.map(local),
          segments: dayGlance(tara, chandra).map(({ start, end, betterFrom, weakerFrom, ...s }) => ({
            ...s, start: L(start), end: L(end),
            ...(betterFrom !== undefined && { betterFrom: L(betterFrom) }), ...(weakerFrom !== undefined && { weakerFrom: L(weakerFrom) }),
          })),
        };
      });
    },

    async dayPeriods(date: string, place: GeoPlace): Promise<DayPeriodView[]> {
      const e = await ready();
      return periodsOf(day(e, date, place)).map((p) => ({
        kind: p.kind, name: p.name, status: p.status, verified: p.verified,
        start: toLocal(p.start, place.tz), end: toLocal(p.end, place.tz),
      }));
    },

    async goodWindow(q: { date: string; at?: number; place: GeoPlace }): Promise<GoodWindow | null> {
      const e = await ready();
      const L = (jd: number) => toLocal(jd, q.place.tz);
      const running = q.at !== undefined; // a moment; without one the question is about the day from its sunrise
      const from = q.at ?? day(e, q.date, q.place).f.sunrise;
      const asked = running ? L(from).date : q.date;
      const of = (n: number) => periodsOf(day(e, addDays(q.date, n), q.place));
      // One day further at a time, always with the day after it: a period can run past the sunrise that ends its day.
      const periods = [...of(-1), ...of(0)];
      for (let n = 0; n <= LOOKAHEAD_DAYS; n++) {
        periods.push(...of(n + 1));
        const pick = nextGoodWindow(periods, from, day(e, addDays(q.date, n), q.place).f.nextSunrise, { running });
        if (!pick) continue;
        const { period: p, reasons, skipped } = pick;
        const start = L(p.start);
        return {
          status: 'good', reasons, todos: [], remedies: [],
          when: running && from >= p.start ? 'now' : start.date === asked ? 'next' : 'tomorrow',
          kind: p.kind, name: p.name, start, end: L(p.end),
          skipped: skipped.map((x) => ({
            kind: x.period.kind, name: x.period.name, start: L(x.period.start), end: L(x.period.end),
            by: x.by.map((kind) => ({ kind, name: periods.find((y) => y.kind === kind)!.name })),
          })),
        };
      }
      return null;
    },
  };
  return api;
}

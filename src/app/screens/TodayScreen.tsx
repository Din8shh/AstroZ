// Today, Design 2.0 "living sky" (design/handoff-2/Main.dc.html, handover section 5), with the first view of
// Design 3.0 (boards Today-*): a smaller wheel, the date, the next good time and whose day it is. One time value t drives
// everything: the sky, the day wheel and its verdict, the anga tiles, and the "Through the day" timeline.
// t is live by default, set by dragging the wheel or the keyboard, and reset by Back to now.
// All values come from the engine worker (panchangam + dayPeriods); this screen only maps them onto minutes.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Anga, DayPanchangam, LocalTime } from '../../engine/api';
import { AppHeader } from '../components/AppHeader';
import { AngaTile, type AngaKind } from '../components/AngaTile';
import { AngaTimeline, dayPart, type DayPart } from '../components/AngaTimeline';
import { BestWindow } from '../components/BestWindow';
import { DateBlock } from '../components/DateBlock';
import { DayTimeline, type TimelineRow } from '../components/DayTimeline';
import { DayWheel, type WheelVerdict } from '../components/DayWheel';
import { Icon } from '../components/Icon';
import type { IconName } from '../components/icons';
import { MiniHeader } from '../components/MiniHeader';
import { OfflineBanner } from '../components/OfflineBanner';
import { Horizon, SkyBackdrop } from '../components/SkyBackdrop';
import { YourDay } from '../components/YourDay';
import { WhyLink, WhySheet } from '../components/WhySheet';
import { useDay, useNow, usePlace } from '../hooks/useDay';
import { useGoodWindow } from '../hooks/useGoodWindow';
import { prefersReducedMotion, useDayTime } from '../hooks/useDayTime';
import { formatDuration, useName, useT, type MessageKey } from '../i18n';
import { placeName } from '../places';
import { useProfiles } from '../profiles';
import { hrefFor } from '../router';
import { useSettings } from '../store/settings';
import { jdNow, localDateTime, plusDays, todayIn } from '../dates';
import { hm, keyStep, nowMinutes, progress, statusAt, sunMinutes, toMinutes, type WheelPeriod } from '../dayWheel';
import { skyAt, type SunMinutes } from '../sky';
import s from './TodayScreen.module.css';

const WISHES: { icon: IconName; label: MessageKey; href: string; tint: string }[] = [
  { icon: 'rings', label: 'wish.marriage', href: '#/wishes/marriage', tint: 'kumkum' },
  { icon: 'muhurtham', label: 'wish.muhurtham', href: '#/wishes/muhurtham', tint: 'turmeric' },
  { icon: 'house', label: 'wish.house', href: '#/wishes/house', tint: 'leaf' },
  { icon: 'briefcase', label: 'wish.job', href: '#/wishes/job', tint: 'person2' },
  { icon: 'coins', label: 'wish.income', href: '#/wishes/income', tint: 'caution' },
];

const PART_KEY: Record<DayPart, MessageKey> = {
  morning: 'today.part.morning', afternoon: 'today.part.afternoon', evening: 'today.part.evening', night: 'today.part.night', predawn: 'today.part.predawn',
};

/** A neutral sky while the day is calculating (no layout or colour jump once the real sun times arrive). */
const PLACEHOLDER_SUN: SunMinutes = { sr: 6 * 60 + 30, ss: 18 * 60, nsr: 30 * 60 + 30 };

export function TodayScreen() {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const place = usePlace(useSettings((st) => st.homePlaceId));
  const now = useNow();
  // The date follows the home city's zone and the sunrise-to-sunrise day: before today's sunrise the previous
  // panchangam day is still running. Only a date the person picks is kept in state.
  const [picked, setPicked] = useState<{ date: string; placeId: string } | null>(null);
  const civil = todayIn(place.tz, now);
  const civilDay = useDay(civil, place);
  const beforeSunrise = civilDay.status === 'ready' && jdNow(now) < civilDay.panchangam.sunrise.jdUt;
  const userDate = picked && picked.placeId === place.id ? picked.date : null;
  const liveDate = civilDay.status === 'loading' ? null : beforeSunrise ? plusDays(civil, -1) : civil;
  const decided = userDate ?? liveDate;
  const date = decided ?? civil;
  const setDate = (d: string) => setPicked(d === liveDate ? null : { date: d, placeId: place.id });
  const dayRaw = useDay(date, place);
  const day = decided && dayRaw.status === 'ready' ? dayRaw : null;
  const p = day?.panchangam ?? null;
  const city = placeName(place, lang);
  const [why, setWhy] = useState<null | 'panchangam' | 'times'>(null);
  const [allChanges, setAllChanges] = useState(false);

  const sun = useMemo(() => (p ? sunMinutes(p) : null), [p]);
  const live = !!sun && (userDate === null || userDate === liveDate);
  const nowFn = useCallback(() => {
    const m = nowMinutes(localDateTime(place.tz), date);
    return live || !sun ? m : sun.sr; // another day: the wheel starts at its sunrise
  }, [place.tz, date, live, sun]);
  const clock = useDayTime(sun, { nowMinutes: nowFn, dayKey: `${date}|${place.id}` });
  // tSweep moves the sun and the elapsed arc; tNow drives every readout. They differ only during the load intro,
  // when the sun sweeps up from sunrise but the clock, verdict, tiles and timeline stay on now: the pending wheel
  // already showed now, so counting up from sunrise would read as the clock jumping back (PR 8 review).
  const tSweep = clock.t ?? nowMinutes(localDateTime(place.tz, now), todayIn(place.tz, now));
  const tNow = clock.intro && clock.now !== null ? clock.now : tSweep;

  // Periods on the wheel, in minutes; the index is the key back into the engine's list.
  const periods = day?.periods ?? [];
  const arcs: WheelPeriod<number>[] = useMemo(
    () => (p ? periods.map((x, i) => ({ key: i, start: toMinutes(x.start, p.date), end: toMinutes(x.end, p.date), status: x.status })) : []),
    [p, periods],
  );
  // The period last tapped in the timeline names the pill when it overlaps another of the same kind. It is an
  // index into this day's periods, so it is cleared when the day or place changes and on Back to now.
  const [prefer, setPrefer] = useState<number | null>(null);
  const dayKey = `${p?.date ?? ''}|${place.id}`;
  const [preferDay, setPreferDay] = useState(dayKey);
  if (preferDay !== dayKey) { setPreferDay(dayKey); setPrefer(null); }
  const verdict = statusAt(tNow, arcs, prefer);
  const verdictKind: WheelVerdict = verdict.kind;
  const verdictKey = verdict.kind === 'clear' ? 'clear' : `${verdict.kind}-${verdict.period.key}`;
  const statusName = verdict.kind === 'clear' ? t('today.wheel.clear') : name(periods[verdict.period.key]!.name);
  const sub = verdict.kind === 'clear'
    ? verdict.next ? t('today.wheel.nextIn', { name: name(periods[verdict.next.key]!.name), duration: formatDuration(t, verdict.nextIn!) }) : t('today.wheel.clearSub')
    : t('today.wheel.endsIn', { duration: formatDuration(t, verdict.endsIn) });

  // A short tick when a drag crosses a period boundary (not under Reduce Motion, only where vibrate exists).
  const lastKey = useRef(verdictKey);
  useEffect(() => {
    if (lastKey.current !== verdictKey && clock.dragging && !prefersReducedMotion() && typeof navigator.vibrate === 'function') navigator.vibrate(8);
    lastKey.current = verdictKey;
  }, [verdictKey, clock.dragging]);

  const sky = skyAt(tNow, sun ?? PLACEHOLDER_SUN);

  // Scroll: the wheel sinks and fades, the stars drift, and a compact header slides in after 330 px.
  const dialRef = useRef<HTMLDivElement>(null);
  const starsRef = useRef<SVGSVGElement>(null);
  const [mini, setMini] = useState(false);
  useEffect(() => {
    let frame = 0;
    const apply = () => {
      frame = 0;
      const sy = Math.max(0, window.scrollY);
      setMini(sy > 330);
      if (prefersReducedMotion()) return;
      const k = Math.min(sy, 340) / 340;
      if (dialRef.current) {
        dialRef.current.style.transform = sy ? `translateY(${(sy * 0.42).toFixed(1)}px) scale(${(1 - k * 0.16).toFixed(3)})` : '';
        dialRef.current.style.opacity = sy ? (1 - k * 0.7).toFixed(2) : '';
      }
      if (starsRef.current) starsRef.current.style.transform = sy ? `translateY(${(-sy * 0.2).toFixed(1)}px)` : '';
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(apply); };
    window.addEventListener('scroll', onScroll, { passive: true });
    apply();
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, []);

  const onKey = (key: string) => {
    if (!sun) return false;
    if (key === 'Escape') { backToNow(); return true; }
    const next = keyStep(key, tNow, sun);
    if (next === null) return false;
    clock.scrubTo(next);
    return true;
  };
  const backToNow = () => { setPrefer(null); if (live) clock.backToNow(); else setPicked(null); };

  /** "15:30", or "04:57 before dawn" when the time falls after midnight. */
  const timeWords = (x: LocalTime) => {
    const hhmm = x.time.slice(0, 5);
    return p && x.date !== p.date ? t('today.at', { time: hhmm, part: t(PART_KEY[dayPart(x, p.date, p.sunset)]) }) : hhmm;
  };

  const tile = (kind: AngaKind, label: MessageKey, list: Anga[], i: number) => {
    if (!p || !sun || !list.length) return null;
    const mins = list.map((a) => ({ a, start: toMinutes(a.start, p.date), end: toMinutes(a.end, p.date) }));
    let j = mins.findIndex((m) => tNow >= m.start && tNow < m.end);
    if (j < 0) j = tNow < mins[0]!.start ? 0 : mins.length - 1;
    const cur = mins[j]!;
    const after = mins[j + 1];
    const when = cur.end <= sun.nsr ? t('today.until', { time: timeWords(cur.a.end) })
      : cur.start > sun.sr ? t('today.from', { time: timeWords(cur.a.start) })
      : t('today.allDay', { time: timeWords(cur.a.end) });
    const next = after ? t('today.anga.then', { name: name(after.a.name) }) : cur.start < sun.sr && !after ? t('today.anga.beforeSunrise') : '';
    return (
      <AngaTile key={kind} kind={kind} label={t(label)} name={name(cur.a.name)} index={j} when={when} next={next}
        progress={progress(tNow, cur.start, cur.end)} tithi={cur.a.number} delay={700 + i * 80} />
    );
  };
  const at = (list: Anga[]) => (p ? list.find((a) => tNow >= toMinutes(a.start, p.date) && tNow < toMinutes(a.end, p.date)) ?? list[0] : undefined);
  const tithiAtT = p ? at(p.tithi) : undefined, nakAtT = p ? at(p.nakshatra) : undefined;

  // The next clear good time in the town: from now on the running day, from sunrise on a day the reader picked.
  const nobody = useProfiles((st) => st.loaded && st.profiles.length === 0);
  const best = useGoodWindow(decided, live || (!sun && userDate === null) ? jdNow(now) : null, place);

  const rows = p && sun ? timelineRows(p, periods, sun, t, name) : [];
  const pick = (r: TimelineRow) => {
    setPrefer(r.id.startsWith('p') ? Number(r.id.slice(1)) : null);
    clock.glideTo(r.start + 1, 700);
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  const showBack = clock.scrubbed || (!!sun && !live);
  const label = clock.away || !live ? t('today.wheel.atTime') : t('today.wheel.now');

  return (
    <main className={s.main} id="main">
      <SkyBackdrop ref={starsRef} sky={sky} />
      <div className={s.top} data-tone={sky.tone}>
        <AppHeader sky />
        <OfflineBanner />
        <div className={s.chips}>
          <a className={s.chip} href={hrefFor('today', 'town')} data-testid="town-chip"><Icon name="location" size={18} />{city}</a>
          {showBack ? (
            <button type="button" className={s.back} data-testid="back-to-now" onClick={backToNow}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
              {t('today.wheel.back')}
            </button>
          ) : null}
        </div>
        <span className={s.land}><Horizon fill={sky.toneLow === 'dark' ? 'rgba(6, 4, 24, 0.5)' : 'rgba(150, 96, 30, 0.22)'} height={70} /></span>

        <div ref={dialRef} className={s.dial}>
          {/* The wheel is drawn at once with the clock (no engine needed), so Today's largest text paints first;
              the rest of the dial fades in when the day arrives. */}
          <DayWheel
            pending={!(p && sun)}
            sun={sun ?? PLACEHOLDER_SUN} t={tNow} bead={clock.intro ? tSweep : undefined} arcs={p && sun ? arcs : []} tone={sky.tone} tithi={tithiAtT?.number ?? 1}
            label={p && sun ? label : userDate === null ? t('today.wheel.now') : t('today.wheel.atTime')}
            verdict={verdictKind} verdictKey={verdictKey} statusName={statusName}
            sub={p && sun ? sub : dayRaw.status === 'error' ? '—' : t('today.calculating')}
            ariaLabel={t('today.wheel.label')}
            valueText={t('today.wheel.valueText', { time: hm(tNow), status: statusName, sub })}
            dragging={clock.dragging} onScrub={clock.scrubTo} onDragging={clock.setDragging} onKey={onKey}
          />
        </div>

        <p className="az-sr">{t('today.wheel.hint')}</p>
      </div>

      <div className={s.sheet}>
        <div className={s.first}>
          <DateBlock date={date} day={p} tithi={tithiAtT ? name(tithiAtT.name) : null} nakshatra={nakAtT ? name(nakAtT.name) : null} onDate={setDate} />
          {nobody ? null : (
            <BestWindow window={best.status === 'ready' ? best.window : null} loading={best.status === 'loading'} date={date} city={city} nowJd={jdNow(now)} />
          )}
          <YourDay date={p ? date : null} place={place} nowJd={jdNow(now)} endJd={p?.nextSunrise.jdUt ?? 0} />
        </div>
        {p && sun ? (
          <>
            <section className={s.panchangam} aria-labelledby="panchangam-h">
              <div className={s.titleRow}>
                <h2 className={s.h1} id="panchangam-h">{t('today.panchangam')}</h2>
                <span className={s.year}>
                  {name(p.samvatsara.name)} · {[p.masa.adhika ? t('today.adhika') : '', p.masa.kshaya ? t('today.kshaya') : '', name(p.masa.name)].filter(Boolean).join(' ')}
                </span>
              </div>
              <p className={s.kicker}>{name(p.paksha.name)} · {name(p.ayana.name)} · {name(p.ruthu.name)} · {name(p.vara.name)}</p>
              <div className={s.tiles}>
                {tile('tithi', 'today.tithi', p.tithi, 0)}
                {tile('nakshatra', 'today.nakshatram', p.nakshatra, 1)}
                {tile('yoga', 'today.yogam', p.yoga, 2)}
                {tile('karana', 'today.karanam', p.karana, 3)}
              </div>
              <div className={s.sunStrip}>
                <span className={s.sunItem}><span className={s.sunIcon}><Icon name="sunrise" size={20} /></span>{t('today.sunrise')} <b className={s.sunTime}>{hm(sun.sr)}</b></span>
                <span className={s.sunItem}><span className={`${s.sunIcon} ${s.sunset}`}><Icon name="moon" size={20} /></span>{t('today.sunset')} <b className={s.sunTime}>{hm(sun.ss)}</b></span>
              </div>
              <button type="button" className={s.allToggle} aria-expanded={allChanges} aria-controls="anga-all" onClick={() => setAllChanges(!allChanges)}>
                {t('today.anga.all')}
                <span className={s.chev} data-open={allChanges || undefined}><Icon name="chevron-down" size={20} /></span>
              </button>
              {allChanges ? (
                <div className={s.allList} id="anga-all">
                  {([['today.tithi', p.tithi], ['today.nakshatram', p.nakshatra], ['today.yogam', p.yoga], ['today.karanam', p.karana]] as [MessageKey, Anga[]][]).map(([lbl, angas], i) => (
                    <AngaTimeline key={lbl} last={i === 3} label={t(lbl)} angas={angas} date={date}
                      sunrise={p.sunrise} sunset={p.sunset} nextSunrise={p.nextSunrise} {...(live ? { nowJd: jdNow(now) } : {})} />
                  ))}
                  <p className={s.note}>{t('today.angaNote')}</p>
                </div>
              ) : null}
              <span className={s.note}>{t('today.realSunrise', { city })}</span>
              <WhyLink label={t('match.why')} onClick={() => setWhy('panchangam')} />
            </section>

            <section className={s.day} aria-labelledby="day-h">
              <h2 className={s.h2} id="day-h">{t('today.throughDay')}</h2>
              <p className={s.sub}>{t('today.throughDaySub')}</p>
              <DayTimeline rows={rows} t={tNow} nowTag={t('ribbon.now')} onPick={pick} />
              <WhyLink label={t('mhd.whyTimes')} onClick={() => setWhy('times')} />
            </section>
          </>
        ) : dayRaw.status !== 'error' ? (
          <section className={s.panchangam} aria-hidden="true">
            <div className={s.titleRow}><span className={s.h1}>{t('today.panchangam')}</span></div>
            <div className={s.tiles}><span className={s.waiting} /><span className={s.waiting} /></div>
          </section>
        ) : null}

        {/* Shown once the day is ready: rendered earlier it would jump down when the panchangam arrives. */}
        {dayRaw.status !== 'loading' && decided ? (
          <section className={s.wishes} aria-labelledby="wishes-h">
            <h2 className={s.h2} id="wishes-h">{t('today.yourWishes')}</h2>
            <div className={s.wishRow}>
              {WISHES.map((w, i) => (
                <a key={w.label} className={s.wish} data-tint={w.tint} href={w.href} style={{ animationDelay: `${i * 60}ms` }}>
                  <span className={s.wishIcon}><Icon name={w.icon} size={22} /></span>
                  <span className={s.wishLabel}>{t(w.label)}</span>
                </a>
              ))}
            </div>
          </section>
        ) : null}
        {dayRaw.status !== 'loading' && decided ? <p className={s.disclaimer} data-testid="today-disclaimer">{t('disclaimer.body')}</p> : null}
      </div>

      {p && sun ? <MiniHeader visible={mini} t={tNow} verdict={verdictKind} statusName={statusName} city={city} tone={sky.tone} /> : null}

      {why ? (
        <WhySheet title={why === 'panchangam' ? t('today.panchangam') : t('mhd.whyTimes')} kicker={t('why.kicker')} closeLabel={t('form.close')}
          method={t(why === 'panchangam' ? 'method.day' : 'method.periods')} onClose={() => setWhy(null)} />
      ) : null}
    </main>
  );
}

/** Sunrise, the periods in start order, sunset, the night periods and the next sunrise. */
function timelineRows(
  p: DayPanchangam,
  periods: { name: { en: string; te: string | null }; status: 'good' | 'avoid'; start: LocalTime; end: LocalTime }[],
  sun: SunMinutes,
  t: (key: MessageKey, vars?: Record<string, string>) => string,
  name: (n: { en: string; te: string | null }) => string,
): TimelineRow[] {
  const marks: TimelineRow[] = [
    { id: 'sunrise', start: sun.sr, end: sun.sr + 1, name: t('today.sunrise'), mark: 'sunrise' },
    { id: 'sunset', start: sun.ss, end: sun.ss + 1, name: t('today.sunset'), mark: 'sunset' },
    { id: 'nextSunrise', start: sun.nsr, end: sun.nsr + 1, name: t('today.timeline.nextSunrise'), mark: 'nextSunrise' },
  ];
  const rows: TimelineRow[] = periods.map((x, i) => {
    const start = toMinutes(x.start, p.date), end = toMinutes(x.end, p.date);
    const range = `${hm(start)} – ${hm(end)}${start >= 1440 ? ` · ${t('today.part.predawn')}` : ''}`;
    return { id: `p${i}`, start, end, name: name(x.name), status: x.status, chip: t(`status.${x.status}`), range };
  });
  // Marks come before a period that starts at the same minute (sunrise, then Yamagandam from sunrise).
  return [...marks, ...rows].sort((a, b) => a.start - b.start || (a.mark ? 0 : 1) - (b.mark ? 0 : 1));
}

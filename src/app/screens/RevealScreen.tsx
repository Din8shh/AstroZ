// Reveal, Design 2.0 (handover section 5, design/handoff-2/Reveal.dc.html): the sky rewinds to the birth moment
// while a date counter runs back from today, the birth nakshatra's asterism draws itself with the Moon beside it,
// then a paper sheet rises with "Your chart is ready", the person, four fact tiles and the way on to the wishes.
// The sheet is in the page from the start (below the sky until the reveal), so screen readers get the facts at once;
// a tap on the sky skips ahead, and Reduce Motion shows the end state straight away.
// Birth details stay on this screen: the route carries only the person's id.
import { useEffect, useRef, useState } from 'react';
import type { Name } from '../../engine/api';
import { phaseNumber, rewindDate } from '../asterism';
import { BirthSky, type SkyPhase } from '../components/BirthSky';
import { FactTile } from '../components/FactTile';
import { LangToggle } from '../components/LangToggle';
import { shortDayMonth, todayIn } from '../dates';
import { prefersReducedMotion } from '../hooks/useDayTime';
import { usePlace } from '../hooks/useDay';
import { derivedFrom, useChart, useNames } from '../hooks/useEngine';
import { useName, useT } from '../i18n';
import { placeName as placeNameOf } from '../places';
import { useProfiles } from '../profiles';
import { hrefFor } from '../router';
import { useSettings } from '../store/settings';
import s from './Reveal.module.css';

/** "25 Mar 1996" / "25 మార్చి 1996": the counter and the sheet's date. */
const fullDate = (date: string, lang: 'te' | 'en') => `${shortDayMonth(date, lang)} ${date.slice(0, 4)}`;

const REWIND_MS = 3000, SETTLE_AT = 3100, REVEAL_AT = 5200;

export function RevealScreen({ id }: { id: string }) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const profile = useProfiles((st) => st.profiles.find((p) => p.id === id));
  const save = useProfiles((st) => st.save);
  const state = useChart(profile);
  const names = useNames();
  const birthPlace = usePlace(profile?.birth?.placeId ?? '');

  // Keep the profile's stored numbers (SPEC §5 `derived`) in step with the chart.
  useEffect(() => {
    if (state.status !== 'ready' || !profile) return;
    const derived = derivedFrom(state.chart, state.nama);
    if (JSON.stringify(derived) !== JSON.stringify(profile.derived ?? {})) void save({ ...profile, derived });
  }, [state, profile, save]);

  // One timeline per run: rewind (date counter, eased) → settle (asterism, Moon, name) → reveal (sheet).
  const ready = state.status === 'ready';
  const animated = ready && !!state.chart && !!profile?.birth;
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<SkyPhase>('rewind');
  const [k, setK] = useState(0);
  const timers = useRef<{ raf: number; ids: number[] }>({ raf: 0, ids: [] });
  useEffect(() => {
    if (!ready) return;
    const stop = () => { cancelAnimationFrame(timers.current.raf); timers.current.ids.forEach((x) => clearTimeout(x)); timers.current.ids = []; };
    stop();
    if (!animated || prefersReducedMotion()) { setK(1); setPhase('reveal'); return stop; }
    setK(0);
    setPhase('rewind');
    const t0 = performance.now();
    const step = (now: number) => {
      const x = Math.min(1, (now - t0) / REWIND_MS);
      setK(x);
      if (x < 1) timers.current.raf = requestAnimationFrame(step);
    };
    timers.current.raf = requestAnimationFrame(step);
    timers.current.ids = [window.setTimeout(() => setPhase('settle'), SETTLE_AT), window.setTimeout(() => setPhase('reveal'), REVEAL_AT)];
    return stop;
  }, [ready, animated, run]);
  const skip = () => {
    if (phase === 'reveal') return;
    cancelAnimationFrame(timers.current.raf);
    timers.current.ids.forEach((x) => clearTimeout(x));
    setK(1);
    setPhase('reveal');
  };

  const header = (
    <header className={s.head}>
      <a className={s.round} href={hrefFor('family')} aria-label={t('form.close')}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </a>
      <div className={s.tools}>
        <LangToggle />
        {animated ? (
          <button type="button" className={s.round} aria-label={t('reveal.replay')} onClick={() => setRun((r) => r + 1)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
          </button>
        ) : null}
      </div>
    </header>
  );

  if (!profile) return <div className={s.screen}>{header}</div>;
  const city = placeNameOf(birthPlace, lang);

  if (state.status !== 'ready') {
    return (
      <div className={s.screen} data-phase="rewind">
        {header}
        <main className={s.calc} id="main" aria-live="polite">
          <p className={s.turning}>{state.status === 'error' ? '—' : t('reveal.turning')}</p>
          {profile.birth ? <p className={s.calcSub}>{t('reveal.calcSub', { city })}</p> : null}
        </main>
      </div>
    );
  }

  const { chart, nama, placeName } = state;
  const birthCity = placeName ? (lang === 'te' && placeName.te ? placeName.te : placeName.en) : city;
  const birth = profile.birth;
  const time = birth?.timeKnown ? birth.time : undefined;
  const list = (nums: number[], from: Name[] | undefined) => nums.map((n) => (from?.[n - 1] ? name(from[n - 1]!) : String(n))).join(' / ');
  const uncertainRasi = !!chart?.dayRange && chart.dayRange.rasis.length > 1;
  const uncertainNak = !!chart?.dayRange && chart.dayRange.nakshatras.length > 1;
  const candidates = nama?.candidates ?? [];
  const namaNames = [...new Set(candidates.map((c) => name(c.name)))].join(' / ');

  // The sky shows the birth star (the noon Moon's, when the time is unknown); with a name only, the name's first nakshatra.
  const skyNak = chart ? chart.moon.nakshatra : candidates[0]?.nakshatra;
  const prev = skyNak ? (skyNak === 1 ? 27 : skyNak - 1) : 0;
  const nakName = (n: number) => (names?.nakshatras[n - 1] ? name(names.nakshatras[n - 1]!) : '');
  const who = [profile.name, birth ? `${fullDate(birth.date, lang)}${time ? `, ${time}` : ''}` : '', birthCity].filter(Boolean).join(' · ');

  return (
    <div className={s.screen} data-phase={phase}>
      {skyNak ? (
        <BirthSky phase={phase} run={run} nakshatra={skyNak} neighbour={{ nakshatra: prev, name: nakName(prev) }}
          kicker={chart ? t('reveal.nakSub') : t('reveal.nama')}
          name={chart ? (uncertainNak ? list(chart.dayRange!.nakshatras, names?.nakshatras) : name(chart.moon.nakshatraName)) : name(candidates[0]!.name)}
          moon={chart ? phaseNumber(chart.planets.sun.longitude, chart.moon.longitude) : null} />
      ) : null}
      {/* A tap on the sky skips to the chart (pointer only: the sheet below is already readable). */}
      {phase !== 'reveal' ? <div className={s.skip} onClick={skip} aria-hidden="true" /> : null}
      {header}

      {birth ? (
        <div className={s.counter} aria-hidden="true">
          <p className={s.turning}>{t('reveal.turning')}</p>
          <p className={s.date}>{fullDate(rewindDate(todayIn(birthPlace?.tz ?? 'Asia/Kolkata'), birth.date, k), lang)}</p>
          <p className={s.timePlace}>{[time, birthCity].filter(Boolean).join(' · ')}</p>
          <p className={s.calcSub}>{t('reveal.calcSub', { city: birthCity })}</p>
        </div>
      ) : null}

      {/* Keyboard focus reaching the sheet during the animation lands it at once, so focus is never off screen. */}
      <main className={s.sheet} id="main" onFocusCapture={skip}>
        <div className={s.titleRow}>
          <svg className={s.spark} width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4Z" fill="#F5C43A" /><circle cx="19" cy="4" r="1.6" fill="#E5484D" /></svg>
          <h1 className={s.title}>{t('reveal.title')}</h1>
          <a className={s.edit} href={hrefFor('family', profile.id, 'edit')} aria-label={t('reveal.edit')}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></svg></a>
        </div>
        <p className={s.who}>{who}</p>
        <section className={s.facts} aria-label={t('reveal.factsLabel')}>
          {chart ? (
            <>
              <FactTile fact="rasi" label={t('reveal.rasi')} delay={350}
                value={uncertainRasi ? list(chart.dayRange!.rasis, names?.rasis) : name(chart.moon.rasiName)} sub={t('reveal.rasiSub')}
                segments={12} lit={uncertainRasi ? chart.dayRange!.rasis : [chart.moon.rasi]} />
              <FactTile fact="nakshatra" label={t('reveal.nakPada')} delay={460}
                value={uncertainNak ? list(chart.dayRange!.nakshatras, names?.nakshatras) : `${name(chart.moon.nakshatraName)} · ${chart.moon.pada}`}
                sub={t('reveal.nakSub')} segments={4} lit={uncertainNak ? [] : [chart.moon.pada]} />
              {chart.lagna && time ? (
                <FactTile fact="lagna" label={t('reveal.lagna')} delay={570} value={name(chart.lagna.rasiName)} sub={t('reveal.lagnaSub', { time })}
                  segments={12} lit={[chart.lagna.rasi]} valueTestId="reveal-lagna" />
              ) : (
                <FactTile fact="lagna" label={t('reveal.lagna')} delay={570} value={t('reveal.lagnaNeedsTime')} sub={t('reveal.approx')}
                  segments={12} lit={[]} subTestId="reveal-approx" />
              )}
            </>
          ) : null}
          {/* No candidates (an unusual first sound): show no nama nakshatra rather than an empty tile. */}
          {candidates.length ? (
            <FactTile fact="nama" label={t('reveal.nama')} delay={680} value={namaNames} sub={t('reveal.namaSub', { aksharam: nama!.aksharam })}
              segments={27} lit={candidates.map((c) => c.nakshatra)} valueTestId="reveal-nama" />
          ) : null}
        </section>
        <p className={s.note}>{t('reveal.note')}</p>
        <a className={s.cta} href={hrefFor('wishes')}>
          <span className={s.shimmer} aria-hidden="true" />
          <span>{t('reveal.cta')}</span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </a>
      </main>
    </div>
  );
}

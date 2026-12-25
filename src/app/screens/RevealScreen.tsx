// Reveal (Design 2.0's birth sky with the ways out of Design 3.0 wave A, boards Reveal-*). Opened from Family the sky
// rewinds to the birth moment while a date counter runs back, the birth star's pattern draws itself and a paper
// sheet rises with the chart. Straight from the asking flow the five stars have already settled there, so only the
// sheet rises. The main button leads back to whatever asked for the person. A tap on the sky skips ahead, and Reduce
// Motion shows the end state straight away. Birth details stay on this screen: the route carries only the person's id.
import { useEffect, useRef, useState } from 'react';
import type { Name } from '../../engine/api';
import { phaseNumber, rewindDate } from '../asterism';
import { askBirthOf, useAsk } from '../askStore';
import { BirthSky, type SkyPhase } from '../components/BirthSky';
import { ElderSheet } from '../components/ElderSheet';
import { AskTile, FactTile } from '../components/FactTile';
import { Icon } from '../components/Icon';
import { InstallOffer } from '../components/InstallOffer';
import { ArrowIcon } from '../components/ArrowIcon';
import { PencilIcon, ReplayIcon, Spark } from '../components/SkyGlyphs';
import { shortDayMonth, todayIn } from '../dates';
import { prefersReducedMotion } from '../hooks/useDayTime';
import { usePlace } from '../hooks/useDay';
import { derivedFrom, useChart, useNames } from '../hooks/useEngine';
import { useName, useT, type MessageKey } from '../i18n';
import { useInstall } from '../install';
import { useMatch } from '../matchStore';
import { placeName as placeNameOf } from '../places';
import { approxKey, relationChoice, useProfiles } from '../profiles';
import { hrefFor, navigate, replaceWith } from '../router';
import { useSettings } from '../store/settings';
import n from '../styles/night.module.css';
import s from './Reveal.module.css';

/** "25 Mar 1996" / "25 మార్చి 1996": the counter and the sheet's date. */
const fullDate = (date: string, lang: 'te' | 'en') => `${shortDayMonth(date, lang)} ${date.slice(0, 4)}`;

const REWIND_MS = 3000, SETTLE_AT = 3100, REVEAL_AT = 5200;

/** Tasks that ask for a person, by route: Reveal's main button goes back there with them filled in. */
const TASKS: Record<string, { back: MessageKey; task?: MessageKey }> = {
  'wishes/marriage': { back: 'exit.match' },
  'wishes/marriage/result': { back: 'exit.match' },
  'wishes/muhurtham': { back: 'exit.muhurtham' },
  'wishes/house': { back: 'exit.task', task: 'wish.house' },
  'wishes/job': { back: 'exit.task', task: 'wish.job' },
  'wishes/income': { back: 'exit.task', task: 'wish.income' },
  'wishes/guru-balam': { back: 'exit.task', task: 'worry.guru' },
  'wishes/shani': { back: 'exit.task', task: 'worry.shani' },
  future: { back: 'exit.task', task: 'nav.future' },
};

export function RevealScreen({ id }: { id: string }) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const profile = useProfiles((st) => st.profiles.find((p) => p.id === id));
  const save = useProfiles((st) => st.save);
  const setActive = useProfiles((st) => st.setActive);
  const bring = useMatch((st) => st.bring);
  const state = useChart(profile);
  const names = useNames();
  const birthPlace = usePlace(profile?.birth?.placeId ?? '');
  // The person has just been asked about: where from, and the stars are already in place.
  const [asked] = useState(() => { const f = useAsk.getState().finished; return f?.id === id ? f : null; });
  useEffect(() => () => useAsk.getState().see(id), [id]);
  const [elder, setElder] = useState(false);
  // Offered once, at the end of the first chart, where the phone can do it.
  const canInstall = useInstall((st) => st.how !== null);
  const [offer, setOffer] = useState(() => !!asked && !useSettings.getState().installOffered);
  const showOffer = offer && canInstall;
  const setInstallOffered = useSettings((st) => st.setInstallOffered);
  useEffect(() => { if (showOffer) setInstallOffered(); }, [showOffer, setInstallOffered]);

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
  const landed = !!asked && !asked.seen && run === 0;
  const [phase, setPhase] = useState<SkyPhase>(landed ? 'reveal' : 'rewind');
  const [k, setK] = useState(landed ? 1 : 0);
  const timers = useRef<{ raf: number; ids: number[] }>({ raf: 0, ids: [] });
  useEffect(() => {
    if (!ready) return;
    const stop = () => { cancelAnimationFrame(timers.current.raf); timers.current.ids.forEach((x) => clearTimeout(x)); timers.current.ids = []; };
    stop();
    if (landed || !animated || prefersReducedMotion()) { setK(1); setPhase('reveal'); return stop; }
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
  }, [ready, animated, landed, run]);
  const skip = () => {
    if (phase === 'reveal') return;
    cancelAnimationFrame(timers.current.raf);
    timers.current.ids.forEach((x) => clearTimeout(x));
    setK(1);
    setPhase('reveal');
  };

  const header = (
    <header className={`${n.hd} ${s.head}`}>
      <a className={n.rnd} href={hrefFor('family')} aria-label={t('form.close')}><Icon name="close" size={22} /></a>
      {animated ? <button type="button" className={n.rnd} aria-label={t('reveal.replay')} onClick={() => setRun((r) => r + 1)}><ReplayIcon /></button> : null}
    </header>
  );
  const screen = `${n.sky} ${n.night} ${s.screen}`;

  if (!profile) return <div className={screen}>{header}</div>;
  const city = placeNameOf(birthPlace, lang);

  if (state.status !== 'ready') {
    // From the asking flow this lasts a moment: the sky stays empty instead of telling the story again.
    return (
      <div className={screen} data-phase="rewind">
        {header}
        <main className={s.calc} id="main" aria-live="polite">
          {landed && state.status === 'loading' ? null : <p className={s.turning}>{state.status === 'error' ? '—' : t('reveal.turning')}</p>}
          {profile.birth && !landed ? <p className={s.calcSub}>{t('reveal.calcSub', { city })}</p> : null}
        </main>
      </div>
    );
  }

  const { chart, nama, place } = state;
  const birth = profile.birth;
  const birthCity = !birth || birth.placeKnown === false ? '' : place ? placeNameOf(place, lang) : city;
  const time = birth?.timeKnown ? birth.time : undefined;
  const approx = approxKey(birth);
  const list = (nums: number[], from: Name[] | undefined) => nums.map((x) => (from?.[x - 1] ? name(from[x - 1]!) : String(x))).join(' / ');
  const uncertainRasi = !!chart?.dayRange && chart.dayRange.rasis.length > 1;
  const uncertainNak = !!chart?.dayRange && chart.dayRange.nakshatras.length > 1;
  const candidates = nama?.candidates ?? [];
  const namaNames = [...new Set(candidates.map((c) => name(c.name)))].join(' / ');

  // The sky shows the birth star (the noon Moon's, when the time is unknown); with a name only, the name's first nakshatra.
  const skyNak = chart ? chart.moon.nakshatra : candidates[0]?.nakshatra;
  const prev = skyNak ? (skyNak === 1 ? 27 : skyNak - 1) : 0;
  const nakName = (x: number) => (names?.nakshatras[x - 1] ? name(names.nakshatras[x - 1]!) : '');
  const self = profile.relation === 'self';
  const title = !birth ? t('reveal.saved', { name: profile.name }) : self ? t('reveal.title') : t('reveal.titleOf', { name: profile.name });
  const born = birth ? [`${fullDate(birth.date, lang)}${time ? `, ${time}` : ''}`, birthCity].filter(Boolean).join(' · ') : '';

  const nameTile = candidates.length ? (
    // No candidates (an unusual first sound): show no nama nakshatra rather than an empty tile.
    <FactTile fact="nama" label={t('reveal.nama')} delay={chart ? 680 : 350} value={namaNames} sub={t('reveal.namaSub', { aksharam: nama!.aksharam })}
      segments={27} lit={candidates.map((c) => c.nakshatra)} valueTestId="reveal-nama" />
  ) : null;

  // Ways out: back to the task that asked, or this person's own day.
  const task = asked?.from ? TASKS[asked.from] : undefined;
  const toTask = () => {
    if (asked!.from!.startsWith('wishes/marriage')) bring(profile);
    else void setActive(profile.id);
  };
  const dayExit = { label: self ? t('exit.myday') : t('exit.day', { name: profile.name }), href: hrefFor('today'), go: () => void setActive(profile.id) };
  const main = task
    ? { label: task.task ? t(task.back, { task: t(task.task) }) : t(task.back), href: asked!.from === 'wishes/marriage/result' ? hrefFor('wishes', 'marriage') : `#/${asked!.from}`, go: toTask }
    : dayExit;

  return (
    <div className={screen} data-phase={phase} data-landed={landed || undefined} data-offer={showOffer || undefined}>
      {skyNak ? (
        <div className={s.above}>
          <BirthSky phase={phase} run={run} landed={landed && !!birth} nakshatra={skyNak} neighbour={chart ? { nakshatra: prev, name: nakName(prev) } : undefined}
            kicker={chart ? t('reveal.nakSub') : t('reveal.nama')}
            name={chart ? (uncertainNak ? list(chart.dayRange!.nakshatras, names?.nakshatras) : name(chart.moon.nakshatraName)) : name(candidates[0]!.name)}
            moon={chart ? phaseNumber(chart.planets.sun.longitude, chart.moon.longitude) : null} />
        </div>
      ) : null}
      {/* A tap on the sky skips to the chart (pointer only: the sheet below is already readable). */}
      {phase !== 'reveal' ? <div className={s.skip} onClick={skip} aria-hidden="true" /> : null}
      {header}

      {birth ? (
        <div className={s.counter} aria-hidden="true">
          <p className={s.turning}>{t('reveal.turning')}</p>
          <p className={s.date}>{fullDate(rewindDate(todayIn(birthPlace?.tz ?? 'Asia/Kolkata'), birth.date, k), lang)}</p>
          <p className={s.timePlace}>{[time, birthCity].filter(Boolean).join(' · ')}</p>
          {birthCity ? <p className={s.calcSub}>{t('reveal.calcSub', { city: birthCity })}</p> : null}
        </div>
      ) : null}
      <div className={s.gap} />

      {/* Keyboard focus reaching the sheet during the animation lands it at once, so focus is never off screen. */}
      <main className={`${n.sheet} ${s.sheet}`} id="main" onFocusCapture={skip}>
        <div className={s.titleRow}>
          <Spark size={24} />
          <h1 className={s.title}>{title}</h1>
          <a className={s.edit} href={hrefFor('family', profile.id, 'edit')} aria-label={t('reveal.edit')}><PencilIcon /></a>
        </div>
        <p className={s.who}>{birth ? <>{born}{approx ? <> · <span data-testid="reveal-approx">{t(approx)}</span></> : null}</> : t('match.namesApprox')}</p>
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
              ) : time ? (
                <AskTile testId="add-place" label={t('reveal.lagna')} segments={12} delay={570} ask={t('reveal.addPlace')} onClick={() => navigate('family', profile.id, 'edit', 'place')} />
              ) : (
                <AskTile testId="ask-lagna" label={t('reveal.lagna')} segments={12} delay={570} ask={t('reveal.askTime')} onClick={() => setElder(true)} />
              )}
              {nameTile}
            </>
          ) : (
            <>
              {nameTile}
              {birth ? null : <AskTile testId="add-birth" delay={460} ask={t('family.addBirth')} sub={`${t('reveal.nakSub')} · ${t('reveal.rasi')}`} onClick={() => askBirthOf(profile, asked?.from ?? null, replaceWith)} />}
            </>
          )}
        </section>
        <a className={`${n.go} ${s.exit}`} data-testid="reveal-exit" href={main.href} onClick={main.go}>{main.label}<ArrowIcon /></a>
        <div className={`${n.grid2} ${s.others}`}>
          {task ? <a className={n.sec} data-testid="exit-day" href={dayExit.href} onClick={dayExit.go}>{dayExit.label}</a> : null}
          <a className={n.sec} data-testid="exit-add" href={hrefFor('family', 'new')}>{t('family.add')}</a>
          {task ? null : <a className={n.sec} data-testid="exit-match" href={hrefFor('wishes', 'marriage')} onClick={() => bring(profile)}>{t('match.title')}</a>}
        </div>
        {showOffer ? <InstallOffer onDone={() => setOffer(false)} /> : null}
      </main>
      {elder ? <ElderSheet relation={relationChoice(profile)} gender={profile.gender} onClose={() => setElder(false)} /> : null}
    </div>
  );
}

// "Which town?" (Design 3.0 wave A, boards Town-*): the first question after the language, because every sunrise,
// window and festival time on Today belongs to a town. Each town answers with its own sunrise. Nothing is saved until
// the reader goes on, the phone's location is never asked for, and Today's town chip opens the same screen again.
import { useEffect, useState } from 'react';
import { ArrowIcon } from '../components/ArrowIcon';
import { BackIcon, Spark } from '../components/SkyGlyphs';
import { Horizon } from '../components/SkyBackdrop';
import { Icon } from '../components/Icon';
import { LangToggle } from '../components/LangToggle';
import { NightSky } from '../components/NightSky';
import { PlaceField } from '../components/PlaceField';
import { todayIn } from '../dates';
import { useSunTimes } from '../hooks/useSun';
import { useT } from '../i18n';
import { FIRST_TOWNS, placeName, placesById, townsOnClock, type Place } from '../places';
import { hrefFor, navigate } from '../router';
import { useSettings } from '../store/settings';
import n from '../styles/night.module.css';
import s from './Town.module.css';

const QUIET = [[0, 60, 390, 560]] as const;

type Props = { /** Opened again from Today: starts at the saved town and has a way back. */ again?: boolean };

export function TownScreen({ again = false }: Props) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const homePlaceId = useSettings((st) => st.homePlaceId);
  const setHomePlace = useSettings((st) => st.setHomePlaceId);
  const [towns, setTowns] = useState<Place[]>([]);
  // Outside India the phone's clock gives a guess and its neighbours; inside India one clock covers every Telugu town.
  const [near, setNear] = useState<Place[] | null>(null);
  const [pick, setPick] = useState<Place | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const [chips, clock] = await Promise.all([placesById(FIRST_TOWNS), again ? [] : townsOnClock(Intl.DateTimeFormat().resolvedOptions().timeZone)]);
      if (!live) return;
      setTowns(chips);
      setNear(clock);
      if (again) { const [home] = await placesById([homePlaceId]); if (live && home) setPick(home); }
      else if (clock[0]) setPick(clock[0]);
    })().catch(() => { if (live) setNear([]); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [again]);

  const guess = !!near?.length && !!pick;
  const chips = guess ? near.filter((p) => p.id !== pick.id) : towns;
  const sun = useSunTimes(pick && !chips.some((p) => p.id === pick.id) ? [...chips, pick] : chips, (p) => todayIn(p.tz));
  const rise = (p: Place) => sun[p.id]?.sunrise?.time.slice(0, 5) ?? null;
  const go = () => {
    if (!pick) return;
    setHomePlace(pick.id);
    navigate('today');
  };
  const lit = !!pick && !searching;

  const cta = pick ? (
    <button type="button" className={n.go} data-testid="town-go" onClick={go}>{t('town.go', { town: placeName(pick, lang) })}<ArrowIcon /></button>
  ) : null;
  const search = (
    <div className={s.search}>
      <PlaceField small picked={pick && !towns.some((p) => p.id === pick.id) && !guess ? pick : null} onPick={(p) => { if (p) setPick(p); }} onOpen={setSearching} testId="town-search" placeholder={t('town.search')} />
    </div>
  );

  return (
    <div className={`${n.sky} ${lit ? n.dawn : n.night} ${s.screen}`} data-testid="town-screen">
      <NightSky seed={51} count={60} height={640} quiet={QUIET} />
      {/* The sun waits below the land and rises over the town that was tapped. */}
      <svg className={lit ? `${s.sun} ${s.risen}` : s.sun} key={lit ? pick.id : 'waiting'} viewBox="0 0 390 150" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        <defs><radialGradient id="town-sun"><stop offset="0" stopColor="#FFE08A" stopOpacity=".95" /><stop offset="1" stopColor="#FF9A4D" stopOpacity="0" /></radialGradient></defs>
        {lit ? <><circle cx="236" cy="96" r="104" fill="url(#town-sun)" /><circle cx="236" cy="96" r="31" fill="#FFD27A" /></> : <circle cx="236" cy="146" r="70" fill="url(#town-sun)" opacity=".55" />}
      </svg>
      <Horizon fill="#1d1136" height={84} bottom={lit ? 91 : 69} />
      <div className={s.ground} style={{ height: lit ? 92 : 70 }} aria-hidden="true" />

      <header className={`${n.hd} ${s.head}`}>
        {again
          ? <a className={n.rnd} href={hrefFor('today')} aria-label={t('nav.back')}><BackIcon /></a>
          : <span className={s.brand}><Spark size={22} /><span>{t('app.name')}</span></span>}
        <LangToggle />
      </header>
      <main className={n.ask} id="main">
        <h1 className={n.q} id="town-q">{t(guess ? 'town.q.guess' : 'mh.where')}</h1>
        {searching ? null : <p className={n.gives}><Icon name={guess ? 'clock' : 'sunrise'} size={18} /><span>{t(guess ? 'town.guess.why' : 'mh.whereNote')}</span></p>}
        {guess && !searching ? (
          <>
            <div className={s.guess} data-testid="town-guess" aria-live="polite">
              <div><div className={s.guessName}>{placeName(pick, lang)}</div><div className={n.t14}>{pick.admin}</div></div>
              <div className={s.guessSun}><div className={n.num}>{rise(pick) ?? '––:––'}</div><div className={n.t13}>{t('today.sunrise')}</div></div>
            </div>
            <div className={s.search}>{cta}</div>
            {chips.length ? <p className={`${n.t14} ${n.b6} ${s.same}`} id="town-same">{t('town.sameClock')}</p> : null}
          </>
        ) : null}
        {searching ? null : (
          <div className={s.grid} role="group" aria-labelledby={guess ? 'town-same' : 'town-q'} data-testid="town-chips">
            {chips.map((p) => (
              <button key={p.id} type="button" className={`${n.chip} ${s.town}`} aria-pressed={p.id === pick?.id} data-testid="town-option" onClick={() => setPick(p)}>
                <span className={s.townName}>{placeName(p, lang)}</span>
                <span className={s.townSun}>{rise(p) ?? <i className={s.wait} />}</span>
              </button>
            ))}
          </div>
        )}
        {near ? search : null}
        {searching ? <p className={`${n.gives} ${s.offline}`}><Icon name="offline" size={18} /><span>{t('form.placeHint')}</span></p> : null}
      </main>
      {lit && !guess ? (
        <>
          <div className={`${n.rep} ${n.up} ${s.reply}`} key={pick.id} data-testid="sky-reply" aria-live="polite">
            <div className={n.kick}>{t('today.sunrise')} · {t('nav.today')}</div>
            <div className={`${n.num} ${s.big}`}>{rise(pick) ?? '––:––'}</div>
          </div>
          <div className={s.foot}>{cta}</div>
        </>
      ) : null}
    </div>
  );
}

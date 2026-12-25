// Muhurtham finder, Design 2.0 (handover section 5, design/handoff-2/Muhurtham.dc.html): a dusk header with the
// people and the town, event chips, then the search form until there is a result. A result shows the diya
// calendar, the dark detail card and the ranked list (MuhurthamDates); the form folds away behind the header's
// chips. Nothing found keeps the calm "nearest good date" state (design/handoff MhNothing).
import { useEffect, useRef, useState } from 'react';
import { seeded } from '../skyShapes';
import type { EventId, MuhurthamResult, MuhurthamWindowView } from '../../engine/api';
import { buttonClass } from '../components/Button';
import { CityPicker } from '../components/CityPicker';
import { Icon } from '../components/Icon';
import { LangToggle } from '../components/LangToggle';
import { WhySheet } from '../components/WhySheet';
import { daysBetween, longDate, plusDays, todayIn } from '../dates';
import { usePlace } from '../hooks/useDay';
import { prefersReducedMotion } from '../hooks/useDayTime';
import { useMuhurthamSearch } from '../hooks/useEngine';
import { useT, type MessageKey } from '../i18n';
import { firstLetter } from '../lotus';
import { useMuhurtham, type RangePreset, type Search } from '../muhurthamStore';
import { useMhText } from '../muhurthamText';
import { placeName, type Place } from '../places';
import { useProfiles } from '../profiles';
import { hrefFor, isDate, queryOf } from '../router';
import { useSettings } from '../store/settings';
import { MuhurthamDates, WindowCard } from './MuhurthamDates';
import { Choices, PeoplePicker, WindowWhy, participantsOf, useDefaultPeople, useParticipantProfiles } from './muhurthamShared';
import s from './Muhurtham.module.css';

export const FINDER_EVENTS: EventId[] = ['vivaham', 'gruhapravesam', 'vehicle', 'job', 'business'];

/** The civil-date range for a preset, starting today in the town's zone. */
export function rangeOf(preset: RangePreset, tz: string, custom: { from: string; to: string }): { from: string; days: number } {
  const today = todayIn(tz);
  if (preset === 'week') return { from: today, days: 7 };
  if (preset === 'month') {
    const [y, m] = today.split('-').map(Number);
    const last = new Date(Date.UTC(y!, m!, 0)).toISOString().slice(0, 10);
    return { from: today, days: daysBetween(today, last) + 1 };
  }
  if (preset === 'custom') return { from: custom.from, days: Math.max(1, Math.min(366, daysBetween(custom.from, custom.to) + 1)) };
  return { from: today, days: 90 };
}

/** The board's 26 stars over the dusk header, from a fixed seed. */
const STARS = (() => {
  const rnd = seeded(17);
  return Array.from({ length: 26 }, () => ({ x: rnd() * 390, y: rnd() * 150, r: 0.4 + rnd() * 1.1, d: Math.round(rnd() * 3000), tw: 2 + rnd() * 3 }));
})();

export function MuhurthamScreen() {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const homeId = useSettings((st) => st.homePlaceId);
  const home = usePlace(homeId);
  const store = useMuhurtham();
  const prev = store.flow === 'finder' ? store.search : null;
  const profiles = useParticipantProfiles();
  const { eventFor } = useMhText();
  const [event, setEvent] = useState<EventId>(prev?.event ?? 'vivaham');
  const [preset, setPreset] = useState<RangePreset>(prev?.preset ?? '90');
  const [place, setPlace] = useState<Place | null>(prev?.place ?? null);
  const [custom, setCustom] = useState(() => ({ from: prev?.from ?? todayIn(home.tz), to: prev ? plusDays(prev.from, prev.days - 1) : plusDays(todayIn(home.tz), 29) }));
  const [peopleIds, setPeopleIds] = useDefaultPeople(profiles, prev?.peopleIds);
  const [formOpen, setFormOpen] = useState(false);
  const [state, run] = useMuhurthamSearch();
  const town = place ?? home;
  const range = rangeOf(preset, town.tz, custom);

  const search = async (override?: Partial<Search>) => {
    const q: Search = { event, preset, from: range.from, days: range.days, place: town, peopleIds, ...override };
    const result = await run({ event: q.event, from: q.from, days: q.days, place: { lat: q.place.lat, lon: q.place.lon, tz: q.place.tz }, people: participantsOf(profiles, q.peopleIds) });
    if (result) {
      store.setResult('finder', q, result);
      setFormOpen(false);
      // New dates start from the top, where the calendar sits under the header (as on the board).
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
  };

  // Opened for one date ("?date=2027-02-11"): search at once with the usual people, and start from that date.
  const [asked] = useState(() => { const d = queryOf('date'); return d && isDate(d) && d >= todayIn(home.tz) ? d : null; });
  const askedOnce = useRef(false);
  const loaded = useProfiles((st) => st.loaded);
  const ready = loaded && home.id === homeId && (!profiles.length || peopleIds.length > 0);
  useEffect(() => {
    if (!asked || !ready || askedOnce.current) return;
    askedOnce.current = true;
    const today = todayIn(home.tz), near = daysBetween(today, asked) < 90;
    if (!near) { setPreset('custom'); setCustom({ from: asked, to: plusDays(asked, 29) }); }
    void search(near ? { preset: '90', from: today, days: 90 } : { preset: 'custom', from: asked, days: 30 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked, ready]);

  // Opening the form from the header chips unmounts that button: move focus into the form instead of the page.
  const formRef = useRef<HTMLElement>(null);
  const focusForm = useRef(false);
  const openForm = () => { focusForm.current = true; setFormOpen(true); };
  useEffect(() => {
    if (formOpen && focusForm.current) { focusForm.current = false; formRef.current?.focus(); }
  }, [formOpen]);

  const shown = store.flow === 'finder' && store.result && store.search ? { result: store.result, search: store.search } : null;
  const loading = state.status === 'loading';
  const showForm = formOpen || !shown;
  const chosen = profiles.filter((p) => peopleIds.includes(p.id));
  const pickEvent = (e: EventId) => {
    setEvent(e);
    if (shown && !showForm) void search({ event: e }); // with dates on screen, a new event searches at once
  };

  const chips = (
    <>
      {chosen.length ? (
        <span className={s.duskChip}>
          <span className={s.avatars} aria-hidden="true">
            {chosen.map((p, i) => <span key={p.id} className={s.av} data-i={i % 2}>{firstLetter(p.name)}</span>)}
          </span>
          {chosen.map((p) => p.name).join(', ')}
        </span>
      ) : null}
      <span className={s.duskChip}>{placeName(town, lang)}</span>
    </>
  );

  return (
    <div className={s.screen}>
      <section className={s.dusk}>
        <svg className={s.duskStars} width="390" height="196" viewBox="0 0 390 196" aria-hidden="true">
          {STARS.map((st, i) => (
            <circle key={i} cx={st.x.toFixed(1)} cy={st.y.toFixed(1)} r={st.r.toFixed(2)} className={s.star}
              style={{ animationDelay: `${st.d}ms`, animationDuration: `${st.tw.toFixed(2)}s` }} />
          ))}
        </svg>
        <svg className={s.wave} viewBox="0 0 390 28" preserveAspectRatio="none" aria-hidden="true"><path d="M0 28V14c60-12 120-16 195-14s135 8 195 14v14Z" /></svg>
        <header className={s.duskBar}>
          <a className={s.duskBack} href={hrefFor('wishes')} aria-label={t('form.close')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </a>
          <LangToggle />
        </header>
        <h1 className={s.duskTitle}>{t('mh.resultsTitle', { event: eventFor(event) })}</h1>
        {shown && !showForm ? (
          <button type="button" className={s.duskChips} aria-expanded={false} aria-controls="mh-form" onClick={openForm}>
            {chips}
            {/* The visible names and town stay in the button's name (WCAG 2.5.3); this says what it does. */}
            <span className="az-sr">{t('mh.change')}</span>
            <span className={s.duskEdit} aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></svg>
            </span>
          </button>
        ) : <div className={s.duskChips}>{chips}</div>}
      </section>

      <main className={s.sheet} id="main">
        <div className={s.events} role="radiogroup" aria-label={t('mh.what')}>
          {FINDER_EVENTS.map((e) => (
            <button key={e} type="button" role="radio" aria-checked={e === event} className={s.event} onClick={() => pickEvent(e)}>
              <span>{t(`event.${e}` as MessageKey)}</span>
            </button>
          ))}
        </div>

        {showForm ? (
          <section ref={formRef} tabIndex={-1} id="mh-form" className={`${s.card} ${s.form} ${s.inset}`} aria-label={t('mh.title')}>
            <div className={s.q}>
              <span className={s.qLabel}>{t('mh.when')}</span>
              <Choices label={t('mh.when')} value={preset} onChange={setPreset}
                options={(['90', 'week', 'month', 'custom'] as const).map((p) => ({ id: p, text: t(`mh.range.${p}`) }))} />
              {preset === 'custom' ? (
                <div className={s.range}>
                  <label className={s.dateField}>{t('mh.rangeFrom')}<input className={s.dateInput} type="date" value={custom.from} onChange={(e) => e.target.value && setCustom((c) => ({ ...c, from: e.target.value }))} /></label>
                  <label className={s.dateField}>{t('mh.rangeTo')}<input className={s.dateInput} type="date" value={custom.to} min={custom.from} onChange={(e) => e.target.value && setCustom((c) => ({ ...c, to: e.target.value }))} /></label>
                </div>
              ) : null}
              <p className={s.note} data-testid="range-label">{longDate(range.from, lang)} – {longDate(plusDays(range.from, range.days - 1), lang)}</p>
            </div>
            <div className={s.q}>
              <span className={s.qLabel}>{t('mh.where')}</span>
              <CityPicker place={town} onChange={setPlace} />
              <p className={s.note}>{t('mh.whereNote')}</p>
            </div>
            <div className={s.q}>
              <span className={s.qLabel}>{t('mh.who')}</span>
              <PeoplePicker profiles={profiles} ids={peopleIds} home={home} onChange={setPeopleIds} />
              {!peopleIds.length ? <p className={s.note}>{t('mh.noPeople')}</p> : null}
            </div>
            <button type="button" className={buttonClass('primary', true)} data-testid="mh-find" disabled={loading} onClick={() => void search()}>
              <Icon name="search" size={20} />{t('mh.cta')}
            </button>
          </section>
        ) : null}

        {loading ? <p className={s.status} role="status">{t('today.calculating')}</p> : null}
        {state.status === 'error' ? <p className={s.status} role="alert">—</p> : null}
        {!loading && shown ? (
          <Results result={shown.result} search={shown.search} date={asked ?? undefined} people={profiles.map((p) => ({ id: p.id, name: p.name }))}
            onSee90={() => { setPreset('90'); void search({ preset: '90', from: todayIn(town.tz), days: 90 }); }}
            onOtherDates={() => { setPreset('custom'); openForm(); }} />
        ) : null}
        <p className={`${s.disclaimer} ${s.inset}`}>{t('disclaimer.body')}</p>
      </main>
    </div>
  );
}

function Results({ result, search, date, people, onSee90, onOtherDates }: { result: MuhurthamResult; search: Search; date: string | undefined; people: { id: string; name: string }[]; onSee90: () => void; onOtherDates: () => void }) {
  const t = useT();
  const [why, setWhy] = useState<MuhurthamWindowView | null>(null);
  const [whyNone, setWhyNone] = useState(false);
  const { eventFor } = useMhText();
  const ev = eventFor(search.event);
  const chosen = people.filter((p) => search.peopleIds.includes(p.id));

  if (!result.results.length) {
    const main = result.exclusions[0];
    const n = result.nearest ? daysBetween(plusDays(search.from, search.days - 1), result.nearest.date) : 0;
    return (
      <section className={`${s.section} ${s.inset}`} aria-labelledby="none-h" data-testid="mh-none" data-ms={result.ms}>
        <div className={s.none}>
          <h2 className={s.noneTitle} id="none-h">{t('mh.none.title', { event: ev })}</h2>
          <p className={s.text}>{main?.ruleId === 'mh.x.tarabalam' ? t('mh.none.mh.x.tarabalam') : t('mh.none.generic', { event: ev })}</p>
          <button type="button" className={buttonClass('quiet')} onClick={() => setWhyNone(true)} style={{ alignSelf: 'flex-start' }}>
            <Icon name="why" size={18} />{t('match.why')}
          </button>
        </div>
        {result.nearest ? (
          <div className={s.nearest}>
            <h2 className={s.h2}>{t('mh.nearest')}</h2>
            <p className={s.sub}>{t(search.preset === 'week' ? 'mh.nearestAfterWeek' : 'mh.nearestAfter', { n: String(n) })}</p>
            <div className={s.outdent}>
              <WindowCard w={result.nearest} event={search.event} people={chosen} place={search.place} base="muhurtham" onWhy={() => setWhy(result.nearest!)} />
            </div>
          </div>
        ) : null}
        <div className={s.actions}>
          <button type="button" className={buttonClass('secondary', true)} onClick={onSee90}>{t('mh.see90')}</button>
          <button type="button" className={buttonClass('quiet', true)} onClick={onOtherDates}>{t('mh.otherDates')}</button>
        </div>
        {whyNone ? <ExclusionsSheet result={result} event={search.event} onClose={() => setWhyNone(false)} /> : null}
        {why ? <WindowWhy w={why} event={search.event} people={chosen} onClose={() => setWhy(null)} /> : null}
      </section>
    );
  }

  return (
    <section className={s.results} aria-label={t('mh.resultsTitle', { event: ev })} data-testid="mh-results" data-ms={result.ms}>
      <MuhurthamDates result={result} event={search.event} people={chosen} place={search.place} base="muhurtham" date={date} />
    </section>
  );
}

function ExclusionsSheet({ result, event, onClose }: { result: MuhurthamResult; event: EventId; onClose: () => void }) {
  const t = useT();
  const { eventFor } = useMhText();
  const label = (x: MuhurthamResult['exclusions'][number]) =>
    t(`mhx.${x.ruleId}` as MessageKey, { event: eventFor(event), planet: x.values.planet ? t(`planet.${String(x.values.planet)}` as MessageKey) : '', door: x.values.door ? t(`door.${String(x.values.door)}.lc` as MessageKey) : '' });
  return (
    <WhySheet title={t('mh.none.title', { event: eventFor(event) })} kicker={t('why.kicker')} closeLabel={t('form.close')} method={t('mhd.method')} onClose={onClose}
      factors={result.exclusions.map((x) => ({ label: label(x), value: t('mhx.days', { n: String(x.days) }), status: 'avoid' as const }))} />
  );
}

// New house · gruhapravesam (Design 3.0, boards House-*): the reader turns the house until its door faces the right way,
// and the best day for that door is the answer. Under it what was asked, every good date on the diya calendar and in
// order, then the entry direction by tithi and the checklist, folded. Dates come from engine.findMuhurtham.
import { useEffect, useRef, useState } from 'react';
import type { Door, MuhurthamResult, MuhurthamWindowView } from '../../engine/api';
import { AnswerBar, AnswerMini, AnswerOffline, AnswerSky, CalendarButton, Disclaimer, Heading, More, Paper, Pill, Second, Todos } from '../components/Answer';
import { CityPicker } from '../components/CityPicker';
import { Compass } from '../components/Compass';
import { DiyaCalendar } from '../components/DiyaCalendar';
import { Icon } from '../components/Icon';
import { Folds, Mark, markOf, OutlookHead, Rows, ShowMore, WaitHead, WaitRows } from '../components/Outlook';
import o3 from '../components/Outlook.module.css';
import { PencilIcon } from '../components/SkyGlyphs';
import type { TodoItem } from '../components/TodoList';
import { dayMonth, daysBetween, longDate, plusDays, shortDayMonth, todayIn, weekdayName } from '../dates';
import { usePlace } from '../hooks/useDay';
import { useMuhurthamSearch, useNames } from '../hooks/useEngine';
import { useStay } from '../hooks/useStay';
import { useName, useT, type MessageKey } from '../i18n';
import { firstTime } from '../mindStore';
import { monthOf, monthsIn } from '../muhurthamCalendar';
import { useMuhurtham, type RangePreset, type Search } from '../muhurthamStore';
import { useMhText } from '../muhurthamText';
import { placeName, type Place } from '../places';
import { useProfiles } from '../profiles';
import { hrefFor } from '../router';
import { useSettings } from '../store/settings';
import { useWindowWords } from './MuhurthamDates';
import { rangeOf } from './MuhurthamScreen';
import { bornStar, Choices, participantsOf, PeoplePicker, useCalendarExport, useDefaultPeople, useParticipantProfiles, WindowWhy, windowLabel } from './muhurthamShared';
import m from './Muhurtham.module.css';
import t3 from './Outlook.module.css';
import s from './NewHouse.module.css';

const DOORS: Door[] = ['east', 'north', 'west', 'south'];
const EVENT = 'gruhapravesam';
const PAGE = 5;
const BACK = hrefFor('wishes');

type Person = { id: string; name: string };
type Shown = { result: MuhurthamResult; search: Search };
type Stay = { open: string[]; form: boolean; month: string | null; count: number };

/** The date an answer leads with, or the nearest one when the days asked for hold none. */
const leading = (r: MuhurthamResult) => r.results[0] ?? r.nearest;

export function NewHouseScreen() {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const homeId = useSettings((st) => st.homePlaceId);
  const home = usePlace(homeId);
  const store = useMuhurtham();
  const prev = store.flow === 'house' ? store.search : null;
  const loaded = useProfiles((st) => st.loaded);
  const profiles = useParticipantProfiles();
  const [door, setDoor] = useState<Door>(prev?.door ?? 'east');
  const [preset, setPreset] = useState<RangePreset>(prev?.preset ?? '90');
  const [place, setPlace] = useState<Place | null>(prev?.place ?? null);
  const [custom, setCustom] = useState(() => ({ from: prev?.from ?? todayIn(home.tz), to: prev ? plusDays(prev.from, prev.days - 1) : plusDays(todayIn(home.tz), 89) }));
  const [peopleIds, setPeopleIds] = useDefaultPeople(profiles, prev?.peopleIds);
  const [chose, setChose] = useState(!!prev);
  const [state, run] = useMuhurthamSearch();
  const town = place ?? home;
  const range = rangeOf(preset, town.tz, custom);
  const people = participantsOf(profiles, peopleIds);
  const asked = JSON.stringify([door, range, town.id, town.lat, people]);
  // Everything the question needs is known: the town, and who is chosen when the screen opens.
  const ready = loaded && (!!place || home.id === homeId) && (chose || peopleIds.length > 0 || !profiles.some(bornStar));
  const shown: Shown | null = store.flow === 'house' && store.result && store.search ? { result: store.result, search: store.search } : null;
  const [stay, setStay] = useStay<Stay>('house', { open: [], form: false, month: null, count: PAGE }, !!shown);

  useEffect(() => {
    if (!ready || shown?.search.asked === asked) return;
    const q: Search = { event: EVENT, preset, from: range.from, days: range.days, place: town, peopleIds, door, asked };
    void run({ event: EVENT, from: q.from, days: q.days, place: { lat: town.lat, lon: town.lon, tz: town.tz }, people, door })
      .then((result) => { if (result) { store.setResult('house', q, result); setStay({ month: null, count: PAGE }); } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked, ready]);

  const chosen = profiles.filter((p) => peopleIds.includes(p.id));
  const names = chosen.map((p) => p.name).join(', ');
  const failed = state.status === 'error';
  // Until the new dates are there the last ones stay, faint: they still say which door they are for.
  const old = !!shown && shown.search.asked !== asked;
  const summary = useRef<HTMLButtonElement>(null);
  const see90 = () => {
    setPreset('90');
    setStay({ form: false });
    window.scrollTo(0, 0);
    summary.current?.focus({ preventScroll: true });
  };
  const toForm = () => { setPreset('custom'); setStay({ form: true }); summary.current?.focus(); };
  const everyone = profiles.map((p) => ({ id: p.id, name: p.name }));
  const days = (q: { from: string; days: number }) => `${dayMonth(q.from, lang)} – ${dayMonth(plusDays(q.from, q.days - 1), lang)}`;

  return (
    <main className={o3.screen} id="main">
      <AnswerSky tone="house">
        <AnswerBar title={t('nh.title')} backHref={BACK} testId="outlook-title" />
        <AnswerOffline />
        <h2 className={s.ask} id="dq">{t('nh.door')}</h2>
        <Compass door={door} onChange={setDoor} labelledBy="dq" />
        {chosen.some((p) => !bornStar(p)) ? <Pill>{t('approx')}</Pill> : null}
        {failed ? <p className={s.failed} role="alert">{t('error.screen')}</p>
          : shown ? <div className={s.answer} data-old={old || undefined} inert={old}><Answer key={shown.search.asked} {...shown} people={everyone} /></div>
            : <WaitHead lead={t(`nh.bestOne.${door}`)} />}
        {shown ? <p role="status" className="az-sr">{old && !failed ? t('today.calculating') : ''}</p> : null}
      </AnswerSky>
      <AnswerMini title={t('nh.title')} who={names} backHref={BACK} after="outlook-answer" />
      <Paper busy={!shown || old}>
        <section aria-label={t('mh.change')}>
          <button ref={summary} type="button" className={s.summary} data-testid="mh-summary" aria-expanded={stay.form} aria-controls={stay.form ? 'nh-form' : undefined} onClick={() => setStay({ form: !stay.form })}>
            <Icon name="location" size={19} />
            <span>{[placeName(town, lang), preset === '90' ? t('mh.range.90') : days(range), names].filter(Boolean).join(' · ')}</span>
            {/* The town, days and names stay in the button's name (WCAG 2.5.3); this says what it does. */}
            <span className="az-sr">{t('mh.change')}</span>
            {stay.form ? <Icon name="close" size={18} /> : <PencilIcon size={18} />}
          </button>
          {stay.form ? (
            <div className={s.form} id="nh-form" data-testid="nh-form">
              <div className={m.q}>
                <span className={m.qLabel}>{t('mh.where')}</span>
                <CityPicker place={town} onChange={setPlace} />
              </div>
              <div className={m.q}>
                <span className={m.qLabel}>{t('mh.when')}</span>
                <Choices label={t('mh.when')} value={preset} onChange={setPreset} options={(['90', 'custom'] as const).map((p) => ({ id: p, text: t(`mh.range.${p}`) }))} />
                {preset === 'custom' ? (
                  <div className={m.range}>
                    <label className={m.dateField}>{t('mh.rangeFrom')}<input className={m.dateInput} type="date" value={custom.from} onChange={(e) => e.target.value && setCustom((c) => ({ ...c, from: e.target.value }))} /></label>
                    <label className={m.dateField}>{t('mh.rangeTo')}<input className={m.dateInput} type="date" value={custom.to} min={custom.from} onChange={(e) => e.target.value && setCustom((c) => ({ ...c, to: e.target.value }))} /></label>
                  </div>
                ) : null}
                <p className={m.note}>{longDate(range.from, lang)} – {longDate(plusDays(range.from, range.days - 1), lang)}</p>
              </div>
              <div className={m.q}>
                <span className={m.qLabel}>{t('mh.who')}</span>
                <PeoplePicker profiles={profiles} ids={peopleIds} home={home} onChange={(ids) => { setChose(true); setPeopleIds(ids); }} />
                {peopleIds.length ? null : <p className={m.note}>{t('mh.noPeople')}</p>}
              </div>
            </div>
          ) : null}
        </section>
        {shown ? (
          <div className={s.rest} data-old={old || undefined} inert={old}>
            <Dates {...shown} stay={stay} setStay={setStay} onSee90={see90} onOther={toForm} />
            <Rest {...shown} people={everyone} stay={stay} setStay={setStay} />
          </div>
        ) : <section aria-labelledby="bd"><Heading id="bd">{t('nh.best')}</Heading>{failed ? null : <WaitRows n={4} />}</section>}
        <Disclaimer />
      </Paper>
    </main>
  );
}

/** The day itself, and any line its mark rests on. */
function Answer({ result, search, people }: Shown & { people: Person[] }) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const words = useWindowWords();
  const { lines, eventFor } = useMhText();
  const [first] = useState(() => firstTime('house'));
  const w = leading(result);
  if (!w) return <OutlookHead lead={t('mh.none.title', { event: eventFor(EVENT) })} />;
  const none = !result.results.length;
  const why = w.status === 'good' ? [] : reasonsFor(w, lines(w, EVENT, people, 99), people, t, name);
  return (
    <OutlookHead stamp={markOf(w.status)} land={first} date={dayMonth(w.date, lang)}
      lead={none ? t('mh.nearest') : t(`nh.bestOne.${search.door ?? 'east'}`)}
      line={<>{weekdayName(w.date, lang)} · <span className={s.num}>{words(w)}</span></>}
      support={none ? t('mh.nearestAfter', { n: String(daysBetween(plusDays(search.from, search.days - 1), w.date)) }) : `${name(w.panchanga.tithi.name)} · ${name(w.panchanga.nakshatra.name)}`}>
      {why.map((x) => <p key={x.text} className={s.reason} data-testid={x.person ? 'person-reason' : 'date-reason'}><Half />{x.text}</p>)}
    </OutlookHead>
  );
}

/** The mark for Mixed, in the colour it has on a night sky. */
const Half = () => <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M10 3a7 7 0 0 1 0 14Z" fill="currentColor" /></svg>;

/** Why a day is Mixed: one line for each person it is weak for or, when it is weak for nobody, the day's own two strongest. */
function reasonsFor(w: MuhurthamWindowView, own: { text: string; status: string }[], people: Person[], t: ReturnType<typeof useT>, name: ReturnType<typeof useName>): { text: string; person: boolean }[] {
  const who = (id: string) => people.find((p) => p.id === id)?.name ?? '';
  const theirs = w.people.flatMap((p) => [
    ...(p.taraStatus === 'good' ? [] : [t('mhr.tara.mixed', { name: who(p.id), tara: name(p.tara.name) })]),
    ...(p.chandraStatus === 'good' ? [] : [t('mhr.chandra.avoid', { name: who(p.id) })]),
  ]);
  if (theirs.length) return theirs.map((text) => ({ text, person: true }));
  return own.filter((l) => l.status !== 'good').slice(0, 2).map((l) => ({ text: l.text, person: false }));
}

type Part = Shown & { stay: Stay; setStay: (change: Partial<Stay>) => void };

/** Every good date: on the calendar and in order, each opening its own page. With none, what kept these days out. */
function Dates({ result, search, stay, setStay, onSee90, onOther }: Part & { onSee90: () => void; onOther: () => void }) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const words = useWindowWords();
  const { eventFor } = useMhText();
  const door = t(`door.${search.door ?? 'east'}.lc`);
  const group = result.guide?.byDoor[search.door ?? 'east'] ?? null;
  if (!result.results.length) {
    const main = result.exclusions[0];
    const planet = main?.values.planet ? t(`planet.${String(main.values.planet)}` as MessageKey) : '';
    return (
      <section aria-labelledby="bd" data-testid="nh-none" data-ms={result.ms}>
        <Heading id="bd">{t('mh.none.title', { event: eventFor(EVENT) })}</Heading>
        <p className={`${t3.text} ${s.why}`}>{main ? t(`mhx.${main.ruleId}` as MessageKey, { event: eventFor(EVENT), planet, door }) : t('mh.none.generic', { event: eventFor(EVENT) })}</p>
        {search.preset === '90' ? <Second onClick={onOther} testId="other-dates">{t('mh.otherDates')}</Second>
          : <CalendarButton testId="see-90" label={t('mh.see90')} onClick={onSee90} />}
      </section>
    );
  }
  const months = monthsIn(search.from, search.days);
  const best = monthOf(result.results[0]!.date);
  const left = result.results.length - stay.count;
  const href = (date: string) => hrefFor('wishes', 'house', date);
  return (
    <section aria-labelledby="bd" data-testid="nh-results" data-ms={result.ms}>
      <Heading id="bd">{t('nh.best')}</Heading>
      <p className={s.sub}>{group ? t('nh.bestSub', { door, group: t(`group.${group}` as MessageKey) }) : t('nh.bestSubNone', { door })}</p>
      <DiyaCalendar result={result} event={EVENT} months={months} month={stay.month && months.includes(stay.month) ? stay.month : best} onMonth={(month) => setStay({ month })} hrefOf={href} />
      <ol className={s.ranked} aria-label={t('mh.ranked.title')} data-testid="ranked">
        {result.results.slice(0, stay.count).map((w, i) => (
          <li key={w.date}>
            <a href={href(w.date)} data-testid="mh-ranked-row" data-date={w.date} data-score={w.score}>
              <b className={s.rank}>{i + 1}</b>
              <span className={s.date}><b>{dayMonth(w.date, lang)}, {weekdayName(w.date, lang)}</b><span className={s.num}>{words(w)}</span></span>
              <span className={o3.mark}><Mark status={w.status} /></span>
              <span className={s.score}>{w.score}<span className="az-sr">/100</span></span>
            </a>
          </li>
        ))}
      </ol>
      {left > 0 ? <ShowMore n={Math.min(PAGE, left)} testId="more-dates" onClick={() => setStay({ count: stay.count + PAGE })} /> : null}
    </section>
  );
}

/** How to enter, what to get ready, and a reminder for the day the answer leads with. */
function Rest({ result, search, people, stay, setStay }: Part & { people: Person[] }) {
  const t = useT();
  const name = useName();
  const names = useNames();
  const lang = useSettings((st) => st.lang);
  const exportIcs = useCalendarExport();
  const [why, setWhy] = useState(false);
  const w = leading(result), guide = result.guide;
  if (!w || !guide) return null;
  const door = search.door ?? 'east';
  const lc = (d: Door) => t(`door.${d}.lc`);
  const group = guide.byDoor[door];
  const groupName = (g: string) => t(`group.${g}` as MessageKey);
  const tithis = (g: string) => (guide.groups[g] ?? []).map((n) => (names ? name(names.tithis[n - 1]!) : String(n))).join(', ');
  const tithi = name(w.panchanga.tithi.name);
  const checklist = guide.checklist.map((c): TodoItem => ({
    id: c.id, free: false, text: t(`${c.id}.text` as MessageKey),
    when: c.when === 'eveBefore' ? t('checklist.diya.when', { date: shortDayMonth(plusDays(w.date, -1), lang) })
      : c.when === 'morning' ? t('checklist.thoranam.when')
        : c.when === 'window' ? windowLabel(w, lang)
          : c.when === 'afterEntry' ? t('checklist.milk.when') : undefined,
  }));
  return (
    <>
      <section aria-label={t('nh.entryTitle')}>
        <Folds open={stay.open} onChange={(open) => setStay({ open })} items={[
          {
            id: 'entry', icon: 'house', title: t('nh.enterThrough', { door: lc(door) }), line: t('nh.entryTitle'), body: () => (
              <>
                <p className={`${t3.text} ${t3.after}`}>{!group ? t('nh.enterNoRule', { door: lc(door) }) : t(w.door?.fits ? 'nh.enterText' : 'mhr.door.no', { tithi, group: groupName(group), door: lc(door) })}</p>
                <Rows label={t('nh.entryTitle')} testId="door-rows" rows={DOORS.map((d) => {
                  const g = guide.byDoor[d];
                  return { key: d, mark: <Icon name="house" size={20} />, title: t('nh.doorRow', { door: lc(d) }), note: g ? `${t('nh.groupTithis', { group: groupName(g) })}: ${tithis(g)}` : t('nh.askPurohit'), side: d === door ? t('nh.yourHouse') : undefined, here: d === door };
                })} />
                <p className={`${t3.note} ${s.foot}`}>{t('nh.rikta')}</p>
              </>
            ),
          },
          { id: 'checklist', icon: 'diya', title: t('nh.checklist'), line: t('nh.checkLine', { n: String(checklist.length) }), body: () => <><Todos items={checklist} plain /><p className={`${t3.note} ${s.foot}`}>{t('todo.safetyNote')}</p></> },
        ]} />
      </section>
      <section className={s.last} aria-label={dayMonth(w.date, lang)}>
        <CalendarButton testId="nh-remind" label={t('nh.remind', { date: shortDayMonth(w.date, lang) })} onClick={() => exportIcs(w, EVENT, search.place, 24 * 60)} />
        <div className={s.ways}>
          <More onClick={() => setWhy(true)} testId="why">{t('mhd.whyTime')}</More>
          <More href={hrefFor('wishes', 'house', w.date)} testId="nh-details">{t('mh.detail.more')}</More>
        </div>
      </section>
      {why ? <WindowWhy w={w} event={EVENT} people={people} onClose={() => setWhy(false)} /> : null}
    </>
  );
}

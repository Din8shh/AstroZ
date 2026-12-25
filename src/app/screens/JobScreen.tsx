// Job (Design 3.0, boards Job-*): the day to apply first, the 90 days as a road, what can be done, and behind it the
// dashas, the slow planets and the family. All values from engine.jobOutlook. The date that leads is the soonest one the
// engine marks good; with none, the soonest there is, and the screen says so.
import { useState } from 'react';
import type { DashaSpan, JobOutlook } from '../../engine/api';
import { AnswerBar, AnswerMini, AnswerOffline, AnswerSky, CalendarButton, CareLine, Disclaimer, Heading, More, Paper, Pill, Second, Span, Todos, usePersonSwitch } from '../components/Answer';
import { Icon } from '../components/Icon';
import { Behind, Door, FamilyRows, Mark, markOf, NeedBirth, NoAnswer, OutlookHead, Rows, useWho, Waiting, WorryDoor, type Row } from '../components/Outlook';
import o3 from '../components/Outlook.module.css';
import { Road } from '../components/Road';
import type { TodoItem } from '../components/TodoList';
import { WhySheet } from '../components/WhySheet';
import { dayMonth, dayRange, daysBetween, monthTitle, monthYear, plusDays, shortDayMonth, todayIn, weekdayName, yearOf } from '../dates';
import { usePlace } from '../hooks/useDay';
import { useJobOutlooks, useNames } from '../hooks/useEngine';
import { useStay } from '../hooks/useStay';
import { useName, useT, type MessageKey } from '../i18n';
import { buildIcs, downloadIcs } from '../ics';
import { firstTime } from '../mindStore';
import { placeName, type Place } from '../places';
import type { Profile } from '../profiles';
import { hrefFor } from '../router';
import { useSettings } from '../store/settings';
import { remedyItems } from './OutlookShared';
import s from './Outlook.module.css';

const DAYS = 90;
const BACK = hrefFor('wishes');

/** The window an answer leads with. */
const leading = (o: JobOutlook) => o.windows.find((w) => w.status === 'good') ?? o.windows[0];

export function JobScreen() {
  const t = useT();
  const name = useName();
  const names = useNames();
  const place = usePlace(useSettings((st) => st.homePlaceId));
  const { people, who, all, loaded, pick } = useWho((p) => !!p.birth);
  const from = todayIn(place.tz);
  const [state] = useJobOutlooks([who], from, DAYS, place);
  const rasi = (p: Profile | undefined) => (names && p?.derived?.rasi ? name(names.rasis[p.derived.rasi - 1]!) : undefined);
  const { chip, list } = usePersonSwitch({
    testId: 'outlook-person', onPick: pick, current: who && { id: who.id, name: who.name, sub: rasi(who) },
    people: people.map((p) => ({ id: p.id, name: p.name, sub: rasi(p) })),
  });
  if (loaded && !who) {
    return <NeedBirth tone="job" title={t('job.title')} ask={t('job.ask')} gives={[t('need.job1'), t('need.job2'), t('need.job3')]} back={BACK} saved={all[0]} />;
  }
  const bar = <AnswerBar title={t('job.title')} backHref={BACK} testId="outlook-title">{chip}</AnswerBar>;
  return (
    <>
      {state?.status === 'ready' && who ? <Answered key={who.id} o={state.data} who={who} people={people} from={from} place={place} bar={bar} onPick={pick} />
        : state?.status === 'error' ? <NoAnswer tone="job" bar={bar} />
          : <Waiting tone="job" bar={bar} lead={t('job.best')} title={t('job.windows', { days: String(DAYS) })} groups={[{ label: t('job.windowsSub'), rows: 3 }, { label: t('job.joining'), rows: 2 }]} />}
      {list}
    </>
  );
}

type AnsweredProps = { o: JobOutlook; who: Profile; people: Profile[]; from: string; place: Place; bar: React.ReactNode; onPick: (id: string) => void };

function Answered({ o, who, people, from, place, bar, onPick }: AnsweredProps) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const names = useNames();
  const [stay, setStay] = useStay('job', { open: [] as string[] }, true);
  const [why, setWhy] = useState(false);
  const [first] = useState(() => firstTime(`job|${who.id}`));
  const rasi = (n: number, compound?: boolean) => (names ? name((compound ? names.rasisCompound : names.rasis)[n - 1]!) : String(n));
  const d = o.dasha;
  const lord = (x: DashaSpan) => name(x.name);
  const w = leading(o);

  /** "in 3 days", said on its own or after a weekday. */
  const inDays = (date: string, after?: boolean) => {
    const n = daysBetween(from, date);
    const words = n <= 0 ? t('nav.today') : n === 1 ? t('plan.tomorrow') : t('plan.inDays', { n: String(n) });
    return after ? words.charAt(0).toLowerCase() + words.slice(1) : words;
  };
  const when = (a: string, b: string) => (a === b ? `${weekdayName(a, lang)} · ${inDays(a, true)}` : inDays(a));

  const kicker = o.status === 'good' ? t('job.head.good') : d.nextMaha ? t('job.head.mixedSoon') : t('job.head.mixed');
  const long = (date: string) => monthTitle(date.slice(0, 7), lang);
  const dasha = d.nextMaha
    ? t('job.body.change', { lord: lord(d.current), next: lord(d.nextMaha), date: long(d.nextMaha.start.date) })
    : `${t('job.antarNext', { maha: lord(d.current), antar: lord(d.currentAntar) })}, ${t('today.until', { time: long(d.currentAntar.end.date) })}.`;

  const windowRows = o.windows.map((x): Row => ({ key: x.start, mark: <Mark status={x.status} />, title: dayRange(x.start, x.end, lang), side: when(x.start, x.end) }));
  // Days to join and days to hold off from joining, in the order they come. A stretch that is running already is first,
  // by the day it ends.
  const joinRows = [
    ...o.joining.map((x) => ({
      at: x.date,
      row: { key: x.date, mark: <Mark status={x.status} />, title: dayMonth(x.date, lang), side: when(x.date, x.date), note: <><span className="az-times">{x.start.time.slice(0, 5)} – {x.end.time.slice(0, 5)}</span> · {name(x.panchanga.nakshatra.name)}</> } satisfies Row,
    })),
    ...o.holdOff.map((h) => ({
      at: h.start,
      row: {
        key: `hold-${h.start}`, mark: <Mark status="mixed" />, title: h.start <= from ? t('today.until', { time: dayMonth(h.end, lang) }) : dayRange(h.start, h.end, lang),
        side: h.start <= from ? '' : inDays(h.start), note: <><span data-testid="hold-off">{t('job.holdOff')}</span>. {t('job.holdOffNote')}</>,
      } satisfies Row,
    })),
  ].sort((x, y) => (x.at < y.at ? -1 : 1)).map((x) => x.row);

  // A to-do that needs a date is given only when there is one.
  const todos = o.todos.filter(({ id }) => (id === 'todo.resume' ? o.windows.length : id === 'todo.joinBlessings' ? o.joining.length : true))
    .map(({ id }): TodoItem => ({ id, text: t(`${id}.text` as MessageKey, { date: dayMonth(o.windows[0]?.start ?? from, lang) }), free: true }));
  // The remedies name their own weekday.
  const remedies = remedyItems(o.remedies, lang).map(({ when: _, ...r }) => r);
  const things = o.windows.length ? [...todos.slice(0, 1), ...remedies, ...todos.slice(1)] : [...remedies, ...todos];

  const exportAll = () => {
    const ics = buildIcs([
      ...o.windows.map((x) => ({ uid: `job-${x.start}@astroz`, title: t('job.icsWindow'), allDay: { start: x.start, end: x.end }, description: t('ics.description') })),
      ...o.joining.map((x) => ({ uid: `join-${x.date}@astroz`, title: t('event.job.muhurtham'), start: x.start.jdUt, end: x.end.jdUt, location: placeName(place, lang), description: t('ics.description') })),
    ]);
    downloadIcs(ics, 'astroz-job.ics');
  };

  const single = o.windows.filter((x) => x.start === x.end), spans = o.windows.filter((x) => x.start !== x.end);
  const road = (
    <Road calm draw={first} wide={lang === 'te'} from={plusDays(from, -8)} to={plusDays(from, DAYS + 4)} now={from} hereLabel={t('worry.here')}
      dots={single.map((x) => ({ at: x.start, good: x.status === 'good' }))} lit={spans.map((x) => ({ start: x.start, end: x.end, hollow: x.status !== 'good' }))} rings={o.joining.map((x) => x.date)}
      tags={[...(w ? [w.start] : []), ...o.joining.map((x) => x.date)].map((at) => ({ at, text: shortDayMonth(at, lang) }))}
      label={`${t('job.windows', { days: String(DAYS) })}: ${o.windows.map((x) => dayRange(x.start, x.end, lang)).join(', ') || t('job.noWindows')}. ${o.joining.length ? `${t('job.joining')}: ${o.joining.map((x) => dayMonth(x.date, lang)).join(', ')}` : ''}`} />
  );

  return (
    <main className={o3.screen} id="main">
      <AnswerSky tone="job">
        {bar}
        <AnswerOffline />
        {o.approximate ? <Pill>{t(who.birth?.timeKnown ? 'approx' : 'family.approxTimeUnknown')}</Pill> : null}
        {w ? (
          <OutlookHead kicker={kicker} stamp={markOf(w.status)} reading={o.status} land={first} long={w.start !== w.end}
            lead={t(w.status === 'good' ? (w.start === w.end ? 'job.next' : 'job.nextDays') : w.start === w.end ? 'job.best' : 'job.bestDays')}
            date={dayRange(w.start, w.end, lang)} line={when(w.start, w.end)} support={dasha} />
        ) : <OutlookHead kicker={kicker} stamp={markOf(o.status)} land={first} lead={t('job.noWindows')} support={dasha} />}
        <div className={o3.road}>{road}</div>
      </AnswerSky>
      <AnswerMini title={t('job.title')} who={who.name} backHref={BACK} after="outlook-answer" />
      <Paper>
        <section aria-labelledby="wd">
          <Heading id="wd">{t('job.windows', { days: String(DAYS) })}</Heading>
          {w ? (
            <>
              {w.status === 'good' ? null : <p className={s.text} data-testid="none-good">{t('job.noneGood')}</p>}
              <h3 className={o3.label}>{t('job.windowsSub')}</h3>
              <Rows rows={windowRows} label={t('job.windowsSub')} testId="job-windows" />
            </>
          ) : (
            <>
              <p className={`${s.text} ${s.after}`}>{t('job.none.p')}</p>
              <Second href={hrefFor('today')} testId="none-today"><Icon name="sunrise" size={20} />{t('job.none.today')}</Second>
            </>
          )}
          {joinRows.length ? <><h3 className={o3.label}>{t('job.joining')}</h3><Rows rows={joinRows} label={t('job.joining')} testId="job-joining" /></> : null}
          <div className={s.whyRow}><More onClick={() => setWhy(true)} testId="why">{t('job.whyTimes')}</More></div>
        </section>
        <section className={s.do} aria-labelledby="dd" data-testid="outlook-todos">
          <Heading id="dd">{t('worry.do')}</Heading>
          <Todos items={things} />
          <CareLine />
        </section>
        <Behind open={stay.open} onChange={(open) => setStay({ open })} items={[
          { id: 'dasha', icon: 'nakshatram', title: t('job.dashas'), line: t('job.antarNext', { maha: lord(d.current), antar: lord(d.currentAntar) }), body: () => <Dashas o={o} timeKnown={!!who.birth?.timeKnown} /> },
          { id: 'transits', icon: 'sunrise', title: t('job.transits'), line: t('job.transitsSub', { rasi: rasi(o.person.rasi, true) }), body: () => <Transits o={o} who={who} rasi={rasi} /> },
          ...(people.length > 1 ? [{ id: 'family', icon: 'family' as const, title: t('worry.family'), line: t('job.family'), body: () => <Family people={people} active={who.id} from={from} place={place} onPick={onPick} /> }] : []),
        ]} />
        <section className={s.last} aria-label={t('job.calendar')}>
          {o.windows.length || o.joining.length ? <CalendarButton testId="outlook-calendar" label={t('job.calendar')} onClick={exportAll} /> : null}
          <Disclaimer />
        </section>
      </Paper>
      {why ? (
        <WhySheet title={t('job.whyTimes')} kicker={t('why.kicker')} closeLabel={t('form.close')} method={t('job.method')} onClose={() => setWhy(false)}
          factors={[
            ...o.windows.map((x) => {
              const good = x.reasons.find((r) => r.ruleId === 'job.transits')?.values.good as number | undefined;
              const tara = x.reasons.find((r) => r.ruleId === 'job.tarabalam')?.values.status === 'good';
              return { label: dayRange(x.start, x.end, lang), value: `${tara ? `${t('mhr.tara.all')} · ` : ''}${t('job.windowNote', { good: String(good ?? 0) })}`, status: x.status };
            }),
            { label: t('job.mahadasha'), value: `${lord(d.current)} · ${lord(d.currentAntar)}` },
            ...o.transits.map((tr) => ({ label: t('job.transitTitle', { planet: name(tr.name) }), value: t('job.transitWhere', { rasi: rasi(tr.rasi), house: String(tr.house) }), status: tr.status })),
          ]} />
      ) : null}
    </main>
  );
}

/** Two bars, the great periods and the periods inside the one running now, then where the person stands in them. */
function Dashas({ o, timeKnown }: { o: JobOutlook; /** false: the time is what is missing; true: the birthplace is. */ timeKnown: boolean }) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const d = o.dasha;
  const lord = (x: DashaSpan) => name(x.name);
  const at = d.mahadashas.findIndex((m) => m.start.jdUt === d.current.start.jdUt);
  const shown = d.mahadashas.slice(Math.max(0, at - 2), at + 3);
  const span = (x: DashaSpan) => <Span from={monthYear(x.start.date, lang)} to={monthYear(x.end.date, lang)} />;
  const bar = (spans: DashaSpan[], now: DashaSpan, words: boolean) => {
    const all = spans[spans.length - 1]!.end.jdUt - spans[0]!.start.jdUt;
    return (
      <div aria-hidden="true">
        <div className={s.bar} data-words={words || undefined}>
          {spans.map((x) => (
            <span key={x.start.jdUt} style={{ width: `${((100 * (x.end.jdUt - x.start.jdUt)) / all).toFixed(2)}%` }} data-state={x.start.jdUt === now.start.jdUt ? 'here' : x.end.jdUt <= now.start.jdUt ? 'passed' : undefined}>{words ? name(x.short) : ''}</span>
          ))}
        </div>
        <div className={s.years}><span>{yearOf(spans[0]!.start.date)}</span><span>{yearOf(spans[spans.length - 1]!.end.date)}</span></div>
      </div>
    );
  };
  const next = d.nextAntar, told = d.nextMaha ?? d.current;
  return (
    <>
      <h4 className={s.barName}>{t('job.mahadasha')}</h4>
      {bar(shown, d.current, true)}
      <h4 className={s.barName}>{t('job.antarIn', { lord: lord(d.current) })}</h4>
      {bar(d.antardashas, d.currentAntar, false)}
      <div className={s.after}>
        <Rows label={t('job.dashas')} testId="dasha-rows" rows={[
          { key: 'now', here: true, mark: <Dot on />, title: t('job.antarRow', { maha: lord(d.current), antar: lord(d.currentAntar) }), note: span(d.currentAntar), side: t('job.now') },
          ...(next ? [{
            key: 'next', mark: <Dot />, note: span(next),
            title: next.start.jdUt >= d.current.end.jdUt - 1e-6 ? t('job.antarNext', { maha: lord(d.nextMaha ?? next), antar: lord(next) }) : t('job.antarRow', { maha: lord(d.current), antar: lord(next) }),
          }] : []),
        ]} />
      </div>
      <p className={s.told}>{t('dasha.lasts', { lord: lord(told), years: String(told.years), meaning: t(`dasha.meaning.${told.lord}` as MessageKey) })}</p>
      {o.approximate ? <p className={s.note}>{t(timeKnown ? 'approx' : 'job.approx')}</p> : null}
      <Door href={hrefFor('future')} testId="to-future">{t('job.toFuture')}</Door>
    </>
  );
}
const Dot = ({ on }: { on?: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" fill={on ? 'var(--az-ink)' : 'none'} stroke="var(--az-ink)" strokeWidth="1.8" />{on ? <circle cx="10" cy="10" r="2.6" fill="var(--az-bg)" /> : null}</svg>
);

/** Guru, Shani and Rahu now, each with its house and how long it stays. A slow stretch is stated as a house and never by its name. */
function Transits({ o, who, rasi }: { o: JobOutlook; who: Profile; rasi: (n: number) => string }) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  return (
    <ul className={s.transits} data-testid="outlook-transits">
      {o.transits.map((tr) => (
        <li key={tr.planet}>
          <div className={s.planet}><span className={o3.mark}><Mark status={tr.status} /></span><b>{t('job.transitTitle', { planet: name(tr.name) })}</b><span>{tr.until ? t('today.until', { time: monthYear(tr.until.date, lang) }) : ''}</span></div>
          <p className={s.note}>{t('job.transitWhere', { rasi: rasi(tr.rasi), house: String(tr.house) })}</p>
          <p className={s.told}>{t(`gochara.${tr.planet}.${markOf(tr.status)}` as MessageKey)}</p>
          {tr.planet === 'rahu' ? null : <WorryDoor planet={tr.planet} person={who} />}
        </li>
      ))}
    </ul>
  );
}

/** The best days for each person, the soonest first; worked out when this part is opened. */
function Family({ people, active, from, place, onPick }: { people: Profile[]; active: string; from: string; place: Place; onPick: (id: string) => void }) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const all = useJobOutlooks(people, from, DAYS, place);
  if (all.some((x) => x.status === 'loading')) return <p className={s.text} role="status">{t('today.calculating')}</p>;
  const rows = people.flatMap((person, k) => {
    const x = all[k]!;
    if (x.status !== 'ready') return [];
    const w = leading(x.data);
    return [{ at: w?.start ?? '9999', person, text: w ? dayRange(w.start, w.end, lang) : t('job.noWindows'), status: w?.status ?? x.data.status, approximate: x.data.approximate }];
  }).sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
  return <FamilyRows rows={rows} active={active} onPick={onPick} />;
}

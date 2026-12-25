// One stretch of the Future road (Design 3.0, boards Future-Chapter and Future-Month): a chapter, a year or a whole
// mahadasha by its years or months, or one month as a calendar of its good days. All values from engine.futureDetail.
// Route #/future/<profile id>/<start>/<end>: a random profile id and dates only, never birth details.
import { useState, type ReactNode } from 'react';
import type { DashaSpan, FutureDetail, FuturePeriod } from '../../engine/api';
import { AnswerBar, AnswerMini, AnswerOffline, AnswerSky, CalendarButton, CareLine, Disclaimer, Heading, More, Paper, Pill, Span, Todos, usePersonSwitch } from '../components/Answer';
import { Icon } from '../components/Icon';
import { Behind, Folds, Mark, markOf, NoAnswer, OutlookHead, Rows, useWho, Waiting, WorryDoor, type Fold } from '../components/Outlook';
import o3 from '../components/Outlook.module.css';
import { Road } from '../components/Road';
import { WhySheet } from '../components/WhySheet';
import { dayMonth, daysBetween, longDate, monthTitle, monthYear, plusDays, shortDayMonth, todayIn, weekdayName, weekdaysShort, yearOf } from '../dates';
import { usePlace } from '../hooks/useDay';
import { useFutureDetail, useFutureOutlook, useNames, type Town } from '../hooks/useEngine';
import { useStay } from '../hooks/useStay';
import { useName, useT, type MessageKey } from '../i18n';
import { buildIcs, downloadIcs } from '../ics';
import { firstTime } from '../mindStore';
import type { Profile } from '../profiles';
import { cameFrom, hrefFor, navigate } from '../router';
import { useSettings } from '../store/settings';
import { remedyItems } from './OutlookShared';
import s from './Outlook.module.css';

type Period = { personId: string; start: string; end: string };

/** The longer stretch each one was opened from; a month next to it keeps the same way back. */
const outer = new Map<string, string>();
function useBack({ personId, start, end }: Period): string {
  const [back] = useState(() => {
    const own = `future/${personId}/${start}/${end}`;
    const from = cameFrom();
    const [tab, , a, b] = from?.split('/') ?? [];
    if (from && tab === 'future' && a && b) {
      if (a <= start && b >= end && from !== own) outer.set(own, from);
      else if (daysBetween(a, b) <= 31 && outer.has(from)) outer.set(own, outer.get(from)!);
    } else outer.delete(own);
    return outer.get(own) ?? 'future';
  });
  return `#/${back}`;
}

/** Days of the period that fall inside a dasha. A dasha that only touches the first or last day is not part of it. */
const share = (d: FutureDetail, x: DashaSpan) => {
  const a = x.start.date > d.start ? x.start.date : d.start, last = plusDays(d.end, 1), b = x.end.date < last ? x.end.date : last;
  return daysBetween(a, b);
};

export function FutureDetailScreen(period: Period) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const place = usePlace(useSettings((st) => st.homePlaceId));
  const { people, loaded } = useWho((p) => !!p.birth);
  const person = people.find((p) => p.id === period.personId);
  const state = useFutureDetail(person, period.start, period.end, place);
  const back = useBack(period);
  const month = daysBetween(period.start, period.end) <= 31;
  // The person can be changed over a month: the same days are read for someone else.
  const { chip, list } = usePersonSwitch({
    testId: 'outlook-person', onPick: (id) => navigate('future', id, period.start, period.end),
    current: month && person ? { id: person.id, name: person.name } : undefined, people: people.map((p) => ({ id: p.id, name: p.name })),
  });
  const bar = <AnswerBar title={t('future.title')} backHref={back} testId="outlook-title">{chip}</AnswerBar>;
  if (loaded && !person) {
    return (
      <main className={o3.screen} id="main">
        <AnswerSky tone="future">{bar}<h1 className={o3.ask}>{t('future.d.missing')}</h1></AnswerSky>
        <Paper><Disclaimer /></Paper>
      </main>
    );
  }
  if (state.status === 'error') return <NoAnswer tone="future" bar={bar} />;
  if (state.status !== 'ready' || !person) {
    return <>{<Waiting tone="future" bar={bar} lead={month ? monthTitle(period.start.slice(0, 7), lang) : `${monthYear(period.start, lang)} – ${monthYear(period.end, lang)}`} title={t(month ? 'future.d.goodDays' : 'future.byYear')} groups={[{ rows: 4 }]} />}{list}</>;
  }
  const props = { d: state.data, who: person, bar, back, place, today: todayIn(place.tz) };
  return <>{state.data.goodDays ? <Month {...props} /> : <Stretch {...props} />}{list}</>;
}

type Props = { d: FutureDetail; who: Profile; bar: ReactNode; back: string; today: string; place: Town };

/** Stretches that touch or overlap, as one. */
function join(parts: { start: string; end: string }[]) {
  const out: { start: string; end: string }[] = [];
  for (const p of [...parts].sort((x, y) => (x.start < y.start ? -1 : 1))) {
    const last = out[out.length - 1];
    if (last && p.start <= plusDays(last.end, 1)) last.end = p.end > last.end ? p.end : last.end;
    else out.push({ start: p.start, end: p.end });
  }
  return out;
}

/** What a chapter and a month share: their dashas by weight, the slow planets, the small dashas and the why sheet. */
function useParts(d: FutureDetail, who: Profile) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const names = useNames();
  const [why, setWhy] = useState(false);
  const lord = (x: DashaSpan) => name(x.name);
  const rasi = (n: number) => (names ? name(names.rasis[n - 1]!) : String(n));
  const pair = (x: FutureDetail['dashas'][number]) => t('job.antarNext', { maha: lord(x.mahadasha), antar: lord(x.antardasha) }).replace(' · ', '\u00a0· ');
  const inside = d.dashas.filter((x) => share(d, x.antardasha) > 0 && (d.dashas.length < 2 || share(d, x.antardasha) > 1));
  const main = [...d.dashas].sort((x, y) => share(d, y.antardasha) - share(d, x.antardasha))[0]!;
  const day = (x: string) => (yearOf(d.start) === yearOf(d.end) ? shortDayMonth(x, lang) : longDate(x, lang));

  const planets: Fold[] = d.transits.map((tr) => ({
    id: tr.planet, icon: tr.planet === 'saturn' ? 'nakshatram' : tr.planet === 'jupiter' ? 'lotus' : 'moon',
    title: t('job.transitTitle', { planet: name(tr.name) }), line: t('job.transitWhere', { rasi: rasi(tr.rasi), house: String(tr.house) }),
    body: () => (
      <div data-testid="fd-transit">
        {tr.changes.length ? (
          <ol className={s.moves}>
            {tr.changes.map((c) => (
              <li key={c.date} data-testid="fd-change"><span className={o3.mark}><Mark status={c.status} /></span><span>{t('future.d.change', { date: longDate(c.date, lang), rasi: rasi(c.rasi), house: String(c.house) })}</span></li>
            ))}
          </ol>
        ) : <p className={s.text}>{t('future.d.noChange')}</p>}
        {tr.planet === 'rahu' ? null : <WorryDoor planet={tr.planet} person={who} />}
      </div>
    ),
  }));
  const small = inside.filter((x) => x.pratyantars.length);
  const pratyantars: Fold[] = small.length ? [{
    id: 'pratyantars', icon: 'calendar', title: t('future.d.pratyantars'), line: `${small[0]!.pratyantars.slice(0, 3).map(lord).join(', ')}${small.flatMap((x) => x.pratyantars).length > 3 ? ' …' : ''}`,
    body: () => small.map((x) => (
      <div key={x.antardasha.start.jdUt}>
        {small.length > 1 ? <h4 className={o3.label}>{t('job.antarRow', { maha: lord(x.mahadasha), antar: lord(x.antardasha) })}</h4> : null}
        <Rows label={t('future.d.pratyantars')} testId="fd-pratyantars" rows={x.pratyantars.map((p) => ({ key: String(p.start.jdUt), mark: <Small />, title: lord(p), side: <Span from={day(p.start.date)} to={day(p.end.date)} /> }))} />
      </div>
    )),
  }] : [];
  const remedies = remedyItems(d.remedies, lang).map(({ when: _, ...r }) => r);
  const sheet = why ? (
    <WhySheet title={t('future.title')} kicker={t('why.kicker')} closeLabel={t('form.close')} method={t('future.method')} onClose={() => setWhy(false)}
      factors={d.transits.map((tr) => ({ label: t('job.transitTitle', { planet: name(tr.name) }), value: t('job.transitWhere', { rasi: rasi(tr.rasi), house: String(tr.house) }), status: tr.status }))} />
  ) : null;
  return { t, name, lang, names, lord, rasi, pair, inside, main, planets, pratyantars, remedies, sheet, openWhy: () => setWhy(true) };
}
const Small = () => <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="4" fill="var(--az-line-strong)" /></svg>;

/** A chapter, a year or a mahadasha. */
function Stretch({ d, who, bar, back, today, place }: Props) {
  const { t, name, lang, names, lord, rasi, pair, inside, main, planets, pratyantars, remedies, sheet, openWhy } = useParts(d, who);
  const [stay, setStay] = useStay(`future/${who.id}/${d.start}/${d.end}`, { open: [] as string[] }, true);
  const my = (x: string) => monthYear(x, lang);
  const yearly = d.kind === 'years';
  const one = inside.length < 2;
  const sameMaha = inside.every((x) => x.mahadasha.lord === main.mahadasha.lord);
  const told = one ? main.antardasha : main.mahadasha;
  const meaning = t(`dasha.meaning.${told.lord}` as MessageKey);
  const periods = d.periods ?? [];
  // The road shows where the stretch lies from today, with its good years or months lit.
  const near = d.start < today ? d.start : today, far = d.end > today ? d.end : today, span = daysBetween(near, far);
  // A year marked mixed can hold good months: those the engine gives month by month are lit as well.
  const months = useFutureOutlook(yearly ? who : undefined, today, Math.min(...(names?.futureHorizons.options.filter((y) => y > 0) ?? [3])), place);
  const good = join([...periods, ...(months.status === 'ready' ? months.data.periods : [])].filter((p) => p.status === 'good' && p.start >= d.start && p.end <= d.end));
  const label = (p: FuturePeriod): ReactNode => (yearly ? my(p.start) === my(p.end) ? my(p.start) : <Span from={my(p.start)} to={my(p.end)} /> : monthTitle(p.start.slice(0, 7), lang));
  return (
    <main className={o3.screen} id="main" data-testid="future-detail">
      <AnswerSky tone="future">
        {bar}
        <AnswerOffline />
        {d.approximate ? <Pill>{t(who.birth?.timeKnown ? 'approx' : 'family.approxTimeUnknown')}</Pill> : null}
        <OutlookHead tall small land={false} kicker={`${who.name}${names ? ` · ${name(names.nakshatras[d.person.nakshatra - 1]!)}` : ''} · ${rasi(d.person.rasi)}`} stamp={markOf(d.status)}
          lead={one ? pair(main) : sameMaha ? t('future.d.maha', { maha: lord(main.mahadasha) }) : t('future.d.dashas')} date={`${my(d.start)} – ${my(d.end)}`}
          support={one ? meaning.charAt(0).toUpperCase() + meaning.slice(1) : sameMaha ? t('dasha.lasts', { lord: lord(told), years: String(told.years), meaning }) : undefined} />
        <div className={o3.road}>
          <Road calm wide={lang === 'te'} from={plusDays(near, -Math.round(span * 0.065))} to={plusDays(far, Math.round(span * 0.07))} now={today} hereLabel={t('worry.here')} lit={good} beads={[d.start, d.end]}
            tags={good.filter((g) => g.start > today).map((g) => ({ at: g.start, text: my(g.start) }))} label={`${my(d.start)} – ${my(d.end)}`} />
        </div>
      </AnswerSky>
      <AnswerMini title={t('future.title')} who={who.name} backHref={back} after="outlook-answer" />
      <Paper>
        {one ? null : (
          <section aria-labelledby="dc">
            <Heading id="dc">{t('future.d.dashas')}</Heading>
            <Rows label={t('future.d.dashas')} testId="fd-dashas" rows={inside.map((x) => ({
              key: String(x.antardasha.start.jdUt), mark: <Small />, title: t('job.antarRow', { maha: lord(x.mahadasha), antar: lord(x.antardasha) }), note: <Span from={my(x.antardasha.start.date)} to={my(x.antardasha.end.date)} />,
            }))} />
          </section>
        )}
        {periods.length ? (
          <section aria-labelledby="yy">
            <Heading id="yy">{t(yearly ? 'future.byYear' : 'future.byMonth')}</Heading>
            <ol className={s.periods} aria-label={t(yearly ? 'future.byYear' : 'future.byMonth')} data-testid="fd-periods">
              {periods.map((p) => (
                <li key={p.start}>
                  <a href={hrefFor('future', who.id, p.start, p.end)} data-testid="fd-period">
                    <span className={o3.mark}><Mark status={p.status ?? 'mixed'} /></span>
                    <span className={o3.words}><b>{label(p)}</b>{yearly ? <span aria-hidden="true">{t(`status.${markOf(p.status ?? 'mixed')}`)}</span> : null}</span>
                    <Icon name="chevron-right" size={18} />
                  </a>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
        <section aria-labelledby="sp">
          <div className={o3.gap}><Heading id="sp">{t('future.d.transits')}</Heading></div>
          <Folds items={[...planets, ...pratyantars]} open={stay.open} onChange={(open) => setStay({ open })} />
        </section>
        <section className={s.do} aria-labelledby="dd" data-testid="outlook-todos">
          <Heading id="dd">{t('worry.do')}</Heading>
          <Todos items={remedies} />
          <CareLine />
        </section>
        <section className={s.last}>
          <div className={s.whyOnly}><More onClick={openWhy} testId="why">{t('match.why')}</More></div>
          <Disclaimer />
        </section>
      </Paper>
      {sheet}
    </main>
  );
}

/** One month: its good days on a calendar, then in words. */
function Month({ d, who, bar, back, today }: Props) {
  const { t, name, lang, pair, main, planets, pratyantars, remedies, sheet, openWhy } = useParts(d, who);
  const [stay, setStay] = useStay(`future/${who.id}/${d.start}/${d.end}`, { open: [] as string[] }, true);
  const [first] = useState(() => firstTime(`future|${who.id}|${d.start}`));
  const good = d.goodDays ?? [], lunar = d.lunarDays ?? [];
  const month = d.start.slice(0, 7), title = monthTitle(month, lang);
  const first1 = `${month}-01`, count = daysBetween(first1, nextMonth(month));
  const gap = new Date(`${first1}T00:00:00Z`).getUTCDay();
  const days = Array.from({ length: count }, (_, i) => plusDays(first1, i));
  const kinds = [...new Map(lunar.map((x) => [x.kind, x])).values()];
  const before = plusDays(first1, -1), after = nextMonth(month);
  // A month that is over is not offered.
  const turn = [
    before >= today ? { key: 'prev', href: hrefFor('future', who.id, before.slice(0, 7) === today.slice(0, 7) ? today : `${before.slice(0, 7)}-01`, before), at: before } : null,
    { key: 'next', href: hrefFor('future', who.id, after, plusDays(nextMonth(after.slice(0, 7)), -1)), at: after },
  ];
  const calendar = () => downloadIcs(buildIcs(good.map((g) => ({ uid: `good-${g.date}@astroz`, title: t('future.ics'), allDay: { start: g.date, end: g.date }, description: t('ics.description') }))), `astroz-${month}.ics`);
  return (
    <main className={o3.screen} id="main" data-testid="future-detail">
      <AnswerSky tone="future">
        {bar}
        <AnswerOffline />
        {d.approximate ? <Pill>{t(who.birth?.timeKnown ? 'approx' : 'family.approxTimeUnknown')}</Pill> : null}
        <OutlookHead kicker={pair(main)} stamp={markOf(d.status)} land={first} date={title} support={good.length ? t('future.monthSum', { n: String(good.length) }) : t('future.none')} />
        <nav className={s.turn} aria-label={t('future.byMonth')}>
          {turn.map((x, k) => (x ? (
            <a key={x.key} href={x.href} data-testid={`fd-${x.key}`} aria-label={t(k ? 'future.next' : 'future.prev', { month: monthTitle(x.at.slice(0, 7), lang) })}>
              {k ? null : <Icon name="chevron-right" size={18} />}{monthYear(x.at, lang)}{k ? <Icon name="chevron-right" size={18} /> : null}
            </a>
          ) : <span key="none" />))}
        </nav>
      </AnswerSky>
      <AnswerMini title={title} who={who.name} backHref={back} after="outlook-answer" />
      <Paper>
        <section aria-label={title}>
          <div className={s.calendar} role="list" aria-label={title} data-testid="month-grid">
            {weekdaysShort(lang).map((w) => <span key={w} className={s.weekday} aria-hidden="true">{w}</span>)}
            {Array.from({ length: gap }, (_, i) => <span key={`gap${i}`} aria-hidden="true" />)}
            {days.map((date) => {
              const g = good.find((x) => x.date === date), l = lunar.find((x) => x.date === date), out = date < d.start || date > d.end;
              return (
                <div key={date} role="listitem" data-good={g ? true : undefined} data-out={out || undefined} aria-current={date === today ? 'date' : undefined} aria-label={`${dayMonth(date, lang)}${g ? `, ${t('status.good')}` : ''}${l ? `, ${name(l.name)}` : ''}`}>
                  <b aria-hidden="true">{Number(date.slice(8))}</b>
                  <span aria-hidden="true">{g ? <Tick /> : null}{l ? <Moon kind={l.kind} /> : null}</span>
                </div>
              );
            })}
          </div>
          <div className={s.keys} data-testid="month-key">
            {good.length ? <span><i />{t('future.d.goodDays')}</span> : null}
            {kinds.map((x) => <span key={x.kind}><Moon kind={x.kind} />{name(x.name)}</span>)}
          </div>
        </section>
        <section aria-labelledby="gd">
          <Heading id="gd">{t('future.d.goodDays')}</Heading>
          {good.length ? (
            <Rows label={t('future.d.goodDays')} testId="fd-gooddays" rows={good.map((g) => ({
              key: g.date, mark: <Mark status="good" />, title: dayMonth(g.date, lang), note: t('future.d.goodDay', { tara: name(g.tara.name), house: String(g.chandraHouse) }), side: weekdayName(g.date, lang),
            }))} />
          ) : <p className={s.text}>{t('future.d.noGoodDays')}</p>}
        </section>
        <Behind open={stay.open} onChange={(open) => setStay({ open })} items={[
          ...planets, ...pratyantars, { id: 'remedies', icon: 'diya', title: t('inc.remedies'), line: t('inc.remLine', { n: String(remedies.length) }), body: () => <Todos items={remedies} /> },
        ]} />
        <section className={s.last}>
          <div className={s.whyOnly}><More onClick={openWhy} testId="why">{t('match.why')}</More></div>
          {good.length ? <CalendarButton testId="outlook-calendar" label={t('mhd.addCalendar')} onClick={calendar} /> : null}
          <Disclaimer />
        </section>
      </Paper>
      {sheet}
    </main>
  );
}

/** First day of the month after `month` (YYYY-MM). */
function nextMonth(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
}

const Tick = () => <svg width="13" height="13" viewBox="0 0 14 14"><path d="M2.5 7.5 6 11l6-7.5" fill="none" stroke="var(--az-leaf-ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
/** Amavasya full and dark, Pournami an open round, Ekadashi a crescent. */
function Moon({ kind }: { kind: 'pournami' | 'amavasya' | 'ekadashi' }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      {kind === 'amavasya' ? <circle cx="7" cy="7" r="5.5" fill="var(--az-ink)" /> : kind === 'pournami' ? <circle cx="7" cy="7" r="5.2" fill="none" stroke="var(--az-ink)" strokeWidth="1.8" />
        : <path d="M9.8 1.8a5.6 5.6 0 1 0 0 10.4 6.4 6.4 0 0 1 0-10.4Z" fill="var(--az-ink)" />}
    </svg>
  );
}

// Income & expense (Design 3.0, boards Money-*): the year's two numbers are the answer, aadayam and vyayam from the
// panchangam table for the janma rasi, then the year as a road of months. All values from engine.yearOutlook.
import { useState, type ReactNode } from 'react';
import type { YearOutlook } from '../../engine/api';
import { AnswerBar, AnswerMini, AnswerOffline, AnswerSky, CalendarButton, CareLine, Disclaimer, Heading, More, Paper, Todos, usePersonSwitch } from '../components/Answer';
import { Behind, FamilyRows, Mark, markOf, NeedBirth, NoAnswer, OutlookHead, Rows, useWho, Waiting } from '../components/Outlook';
import o3 from '../components/Outlook.module.css';
import { Road } from '../components/Road';
import { WhySheet } from '../components/WhySheet';
import { longDate, plusDays, shortDayMonth, shortMonth, todayIn, yearOf } from '../dates';
import { usePlace } from '../hooks/useDay';
import { useYearOutlooks } from '../hooks/useEngine';
import { useStay } from '../hooks/useStay';
import { useName, useT, type MessageKey } from '../i18n';
import { buildIcs, downloadIcs } from '../ics';
import { firstTime } from '../mindStore';
import type { Place } from '../places';
import type { Profile } from '../profiles';
import { hrefFor } from '../router';
import { useSettings } from '../store/settings';
import { remedyItems } from './OutlookShared';
import s from './Outlook.module.css';

const BACK = hrefFor('wishes');
type Month = YearOutlook['months'][number];

export function IncomeScreen() {
  const t = useT();
  const place = usePlace(useSettings((st) => st.homePlaceId));
  const { people, who, all, loaded, pick } = useWho((p) => !!p.derived?.rasi);
  const date = todayIn(place.tz);
  const [state] = useYearOutlooks([who?.derived?.rasi], date, place);
  const { chip, list } = usePersonSwitch({ testId: 'outlook-person', onPick: pick, current: who && { id: who.id, name: who.name }, people: people.map((p) => ({ id: p.id, name: p.name })) });
  if (loaded && !who) {
    return <NeedBirth tone="money" title={t('inc.title')} ask={t('inc.ask')} gives={[`${t('inc.aadayam')} · ${t('inc.vyayam')}`, t('inc.months'), t('inc.remedies')]} back={BACK} saved={all[0]} />;
  }
  const bar = <AnswerBar title={t('inc.title')} backHref={BACK} testId="outlook-title">{chip}</AnswerBar>;
  return (
    <>
      {state?.status === 'ready' && who ? <Year key={who.id} y={state.data} who={who} people={people} date={date} place={place} bar={bar} onPick={pick} />
        : state?.status === 'error' ? <NoAnswer tone="money" bar={bar} />
          : <Waiting tone="money" bar={bar} lead={t('inc.reads')} title={t('inc.reads')} groups={[{ rows: 2 }]} />}
      {list}
    </>
  );
}

/** Months in a row the engine marks good, as stretches of the road. */
function goodStretches(y: YearOutlook) {
  const out: { start: string; end: string }[] = [];
  y.months.forEach((m, i) => {
    if (m.status !== 'good') return;
    const end = y.months[i + 1]?.start ?? y.ugadi.end;
    const last = out[out.length - 1];
    if (last?.end === m.start) last.end = end; else out.push({ start: m.start, end });
  });
  return out;
}

type YearProps = { y: YearOutlook; who: Profile; people: Profile[]; date: string; place: Place; bar: ReactNode; onPick: (id: string) => void };

function Year({ y, who, people, date, place, bar, onPick }: YearProps) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const [stay, setStay] = useStay('income', { open: [] as string[] }, true);
  const [why, setWhy] = useState(false);
  const [first] = useState(() => firstTime(`income|${who.id}`));
  const tb = y.table, k = markOf(y.status);
  const masa = (m: Month) => (m.masa.adhika ? t('inc.adhika', { masa: name(m.masa.name) }) : name(m.masa.name));
  const good = goodStretches(y), ahead = good.find((g) => g.start > date);
  const now = y.months[y.current]!;

  const fridayReminder = () => {
    // Next Friday from today (civil date): an all-day weekly reminder.
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 Sun … 5 Fri
    const friday = plusDays(date, (5 - dow + 7) % 7);
    downloadIcs(buildIcs({ uid: `friday-saving-${friday}@astroz`, title: t('inc.icsSaving'), allDay: { start: friday, end: friday }, rrule: 'FREQ=WEEKLY;BYDAY=FR', description: t('ics.description') }), 'astroz-friday-saving.ics');
  };

  // The houses of the slow planets from this month on, one line for each change.
  const houses = (m: Month) => { const h = (p: string) => String(m.transits.find((x) => x.planet === p)!.house); return t('inc.monthTransits', { g: h('jupiter'), s: h('saturn'), r: h('rahu') }); };
  const changes = y.months.slice(y.current).filter((m, i, list) => !i || houses(m) !== houses(list[i - 1]!));
  const months = (
    <>
      <div className={s.months} data-testid="months">
        {y.months.map((m, i) => (
          <div key={`${m.masa.number}-${m.masa.adhika}`} data-testid="month" aria-current={i === y.current ? 'date' : undefined}>
            <span className={o3.mark} aria-hidden="true"><Mark status={m.status} /></span>
            <span><b>{masa(m)}</b><small>{t(`status.${markOf(m.status)}`)} · {i === y.current ? t('inc.now') : shortMonth(m.start, lang)}</small></span>
          </div>
        ))}
      </div>
      <ul className={s.houses}>{changes.map((m) => <li key={m.start} data-testid="month-detail">{masa(m)}: {houses(m)}</li>)}</ul>
    </>
  );
  const free = remedyItems(y.remedies, lang).map(({ when: _, ...r }) => r);

  return (
    <main className={o3.screen} id="main">
      <AnswerSky tone="money">
        {bar}
        <AnswerOffline />
        <OutlookHead tall kicker={t('inc.sub', { samvatsara: name(y.samvatsara.name), y1: yearOf(y.ugadi.start), y2: yearOf(y.ugadi.end) })}
          stamp={tb ? k : undefined} land={first} lead={tb ? t(`inc.chip.${k}`) : t('inc.missing.h')} support={tb ? undefined : t('inc.missing')} />
        {tb ? (
          <>
            <div className={s.numbers} data-testid="inc-numbers">
              <Measure n={tb.aadayam} of={tb.scale.aadayam} name={t('inc.aadayam')} sub={t('inc.aadayamSub')} testId="aadayam" />
              <Measure n={tb.vyayam} of={tb.scale.vyayam} name={t('inc.vyayam')} sub={t('inc.vyayamSub')} testId="vyayam" out />
            </div>
            <p className={o3.line} data-testid="outlook-date">{t('inc.until', { time: longDate(y.ugadi.end, lang) })}</p>
          </>
        ) : null}
        <div className={o3.road}>
          <Road calm draw={first} wide={lang === 'te'} from={plusDays(y.ugadi.start, -18)} to={plusDays(y.ugadi.end, 21)} now={date} hereLabel={t('worry.here')} lit={good} beads={[y.ugadi.start, y.ugadi.end]}
            tags={ahead ? [{ at: ahead.start, text: shortDayMonth(ahead.start, lang) }] : []} label={`${t('inc.months')}. ${y.months.map((m) => `${masa(m)}: ${t(`status.${markOf(m.status)}`)}`).join(', ')}`} />
        </div>
      </AnswerSky>
      <AnswerMini title={t('inc.title')} who={who.name} backHref={BACK} after="outlook-answer" />
      <Paper>
        {tb ? (
          <section aria-labelledby="ys">
            <Heading id="ys">{t('inc.reads')}</Heading>
            <p className={`${s.text} ${s.after}`}>{t(`inc.body.${k}`)}</p>
            <Rows ruled label={t('inc.whyNumbers')} testId="inc-ledger" rows={[
              { key: 'r', mark: <b className={s.numeral}>{tb.rajapujyam}</b>, title: t('inc.rajapujyam'), note: t(tb.honour === 'good' ? 'inc.rajapujyamNote' : 'inc.rajapujyamLow'), side: t('inc.of', { n: String(tb.scale.rajapujyam) }) },
              { key: 'a', mark: <b className={s.numeral}>{tb.avamanam}</b>, title: t('inc.avamanam'), note: t(tb.honour === 'good' ? 'inc.avamanamNote' : 'inc.avamanamHigh'), side: t('inc.of', { n: String(tb.scale.avamanam) }) },
            ]} />
            <div className={s.whyRow}><More onClick={() => setWhy(true)} testId="why">{t('inc.whyNumbers')}</More></div>
          </section>
        ) : <section aria-labelledby="mm"><div className={o3.gap}><Heading id="mm">{t('inc.months')}</Heading></div>{months}</section>}
        <section className={s.do} aria-labelledby="dd" data-testid="outlook-todos">
          <Heading id="dd">{t('worry.do')}</Heading>
          <Todos plain items={y.todos.map(({ id }) => ({ id, text: t(`${id}.text` as MessageKey), free: true }))} />
          <CareLine />
        </section>
        <Behind open={stay.open} onChange={(open) => setStay({ open })} items={[
          ...(tb ? [{ id: 'months', icon: 'calendar' as const, title: t('inc.months'), line: `${t('inc.now')}: ${masa(now)} · ${t(`status.${markOf(now.status)}`)}`, body: () => months }] : []),
          { id: 'remedies', icon: 'diya', title: t('inc.remedies'), line: t('inc.remLine', { n: String(free.length) }), body: () => <Todos items={free} /> },
          ...(tb && people.length > 1 ? [{ id: 'family', icon: 'family' as const, title: t('worry.family'), line: people.map((p) => p.name).join(', '), body: () => <Family people={people} active={who.id} date={date} place={place} onPick={onPick} /> }] : []),
        ]} />
        <section className={s.last} aria-label={t('inc.remind')}>
          <CalendarButton testId="outlook-calendar" label={t('inc.remind')} onClick={fridayReminder} />
          <Disclaimer before={t('inc.source')} />
        </section>
      </Paper>
      {why && tb ? (
        <WhySheet title={t('inc.whyNumbers')} kicker={t('why.kicker')} closeLabel={t('form.close')} method={t('inc.method')} onClose={() => setWhy(false)}
          factors={(['aadayam', 'vyayam', 'rajapujyam', 'avamanam'] as const).map((x) => ({ label: t(`inc.${x}`), value: `${tb[x]}/${tb.scale[x]}` }))} />
      ) : null}
    </main>
  );
}

/** A number of the year, large, and its size in small rounds. */
function Measure({ n, of, name, sub, testId, out }: { n: number; of: number; name: string; sub: string; testId: string; out?: boolean }) {
  return (
    <div className={s.measure} data-out={out || undefined}>
      <b data-testid={testId}>{n}</b>
      <div>
        <p><b>{name}</b> · {sub}</p>
        <svg viewBox={`0 0 ${of * 18} 14`} style={{ maxWidth: of * 18 }} aria-hidden="true">{Array.from({ length: of }, (_, i) => <circle key={i} cx={i * 18 + 8} cy="7" r="5.4" data-on={i < n || undefined} />)}</svg>
      </div>
    </div>
  );
}

function Family({ people, active, date, place, onPick }: { people: Profile[]; active: string; date: string; place: Place; onPick: (id: string) => void }) {
  const t = useT();
  const all = useYearOutlooks(people.map((p) => p.derived?.rasi), date, place);
  if (all.some((x) => x.status === 'loading')) return <p className={s.text} role="status">{t('today.calculating')}</p>;
  return (
    <FamilyRows active={active} onPick={onPick} rows={people.flatMap((person, k) => {
      const x = all[k]!;
      return x.status === 'ready' && x.data.table ? [{ person, text: `${t('inc.aadayam')} ${x.data.table.aadayam} · ${t('inc.vyayam')} ${x.data.table.vyayam}`, status: x.data.status }] : [];
    })} />
  );
}

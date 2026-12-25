// The Future tab (Design 3.0, boards Future-*): the dasha running now and when it ends, the years ahead as a road at one
// of three scales, and its chapters on one hand-drawn line. All values from engine.futureOutlook. A year or stretch is
// marked good only where the engine rates it good, with the engine's own count. Tendencies, not events.
import { useEffect, useRef, useState } from 'react';
import type { DashaSpan, FutureOutlook, FuturePeriod } from '../../engine/api';
import { AnswerOffline, AnswerSky, Disclaimer, Heading, More, Paper, Pill, Span, Todos, usePersonSwitch } from '../components/Answer';
import { DayMark } from '../components/DayMark';
import { Icon } from '../components/Icon';
import { Behind, Mark, markOf, NeedBirth, NoAnswer, OutlookHead, ShowMore, TabBar, useWho, Waiting, WorryDoor, type Fold } from '../components/Outlook';
import o3 from '../components/Outlook.module.css';
import { Road } from '../components/Road';
import { WhySheet } from '../components/WhySheet';
import { daysBetween, longDate, monthTitle, monthYear, plusDays, shortMonth, todayIn, yearOf } from '../dates';
import { usePlace } from '../hooks/useDay';
import { useFutureOutlook, useNames } from '../hooks/useEngine';
import { useStay } from '../hooks/useStay';
import { useName, useT, type MessageKey } from '../i18n';
import { firstTime } from '../mindStore';
import type { Profile } from '../profiles';
import { hrefFor } from '../router';
import { useSettings } from '../store/settings';
import { remedyItems } from './OutlookShared';
import s from './Outlook.module.css';

/** Up to nine chapters are shown whole; of more, the first seven. */
const WHOLE = 9, FIRST = 7;
const CHANGES = 8;

export function FutureScreen() {
  const t = useT();
  const names = useNames();
  const place = usePlace(useSettings((st) => st.homePlaceId));
  const { people, who, all, loaded, pick } = useWho((p) => !!p.birth);
  const usual = names?.futureHorizons.default ?? null;
  const from = todayIn(place.tz);
  const [ready, setReady] = useState(false);
  const [stay, setStay] = useStay('future', { years: null as number | null, open: [] as string[], chapters: false, changes: CHANGES }, ready);
  const years = stay.years ?? usual;
  // The transit changes come with the years, not with a whole life, so the usual horizon is asked for as well.
  const near = useFutureOutlook(who, from, usual, place);
  const state = useFutureOutlook(who, from, years, place);
  // Another scale changes the road and the rows and nothing else: the old ones stay until the new ones are here.
  const last = useRef<{ id: string; f: FutureOutlook } | null>(null);
  if (state.status === 'ready' && who) last.current = { id: who.id, f: state.data };
  const f = state.status === 'ready' ? state.data : state.status === 'loading' && last.current?.id === who?.id ? last.current?.f : undefined;
  useEffect(() => setReady(!!f), [f]);

  const { chip, list } = usePersonSwitch({ testId: 'outlook-person', onPick: pick, current: who && { id: who.id, name: who.name }, people: people.map((p) => ({ id: p.id, name: p.name })) });
  if (loaded && !who) return <NeedBirth tone="future" title={t('future.title')} ask={t('future.ask')} gives={[t('need.fut1'), t('need.fut2'), t('need.fut3')]} saved={all[0]} />;
  const bar = <TabBar title={t('future.title')}>{chip}</TabBar>;
  return (
    <>
      {f && who && names ? (
        <Ahead key={who.id} f={f} near={near.status === 'ready' ? near.data : f} who={who} from={from} years={years!} options={names.futureHorizons.options} bar={bar}
          open={stay.open} whole={stay.chapters} changes={stay.changes} onChange={setStay} />
      ) : state.status === 'error' ? <NoAnswer tone="future" bar={bar} /> : <Waiting tone="future" bar={bar} lead={t('future.nowTitle')} title={t('future.chapters')} groups={[{ rows: 5 }]} />}
      {list}
    </>
  );
}

type Chapter = { key: string; at: string; kind: 'past' | 'now' | 'next' | 'turn' | 'good'; over?: string; title: React.ReactNode; span: React.ReactNode; to: [string, string] };
type AheadProps = {
  f: FutureOutlook; near: FutureOutlook; who: Profile; from: string; years: number; options: number[]; bar: React.ReactNode;
  open: string[]; whole: boolean; changes: number; onChange: (x: { years?: number; open?: string[]; chapters?: boolean; changes?: number }) => void;
};

/** How many of the three slow planets are in good houses in a period. */
const goodIn = (p: FuturePeriod) => (p.transits ?? []).filter((x) => x.status === 'good').length;
const capital = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

/** Periods the engine rates good. Months that follow each other with the same count are one stretch. */
function goodStretches(f: FutureOutlook) {
  const out: { start: string; end: string; n: number }[] = [];
  for (const p of f.periods) {
    if (p.status !== 'good') continue;
    const n = goodIn(p), last = out[out.length - 1];
    if (f.horizon.granularity === 'month' && last && last.n === n && plusDays(last.end, 1) === p.start) last.end = p.end;
    else out.push({ start: p.start, end: p.end, n });
  }
  return out;
}

function Ahead({ f, near, who, from, years, options, bar, open, whole, changes, onChange }: AheadProps) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const names = useNames();
  const [why, setWhy] = useState(false);
  const life = f.horizon.granularity === 'mahadasha', monthly = f.horizon.granularity === 'month';
  const [first] = useState(() => firstTime(`future|${who.id}|${f.horizon.years}`));
  const lord = (x: DashaSpan) => name(x.name);
  const rasi = (n: number) => (names ? name(names.rasis[n - 1]!) : String(n));
  const pair = (m: DashaSpan, a: DashaSpan) => t('job.antarNext', { maha: lord(m), antar: lord(a) }).replace(' · ', '\u00a0· ');
  const my = (d: string) => monthYear(d, lang);
  const { mahadasha: M, antardasha: A } = f.now;
  const end = monthTitle(A.end.date.slice(0, 7), lang);
  const until = t('today.until', { time: end.length > 11 ? my(A.end.date) : end });

  const all = f.dashas.flatMap((m) => m.antardashas.map((a) => ({ m, a })));
  const turns = new Set(f.dashas.slice(1).map((m) => m.start.date));
  const good = life ? [] : goodStretches(f);
  const chapters: Chapter[] = life
    ? f.periods.map((p, i): Chapter => ({
      key: p.start, at: p.start, to: [p.start, plusDays(p.end, -1)], kind: p.end <= from ? 'past' : p.start <= from ? 'now' : 'next',
      title: `${lord(p.mahadasha)} · ${i ? `${yearOf(p.start)} – ${yearOf(p.end)}` : t('today.until', { time: yearOf(p.end) })}`,
      span: capital(t(`dasha.meaning.${p.mahadasha.lord}` as MessageKey)),
    }))
    : [
      ...all.map(({ m, a }, i): Chapter => ({
        key: a.start.date + a.lord, at: i ? a.start.date : '', to: [a.start.date, plusDays(a.end.date, -1)], kind: !i ? 'now' : turns.has(a.start.date) ? 'turn' : 'next',
        ...(i > 0 && turns.has(a.start.date) && { over: t('future.turn') }),
        title: t('job.antarRow', { maha: lord(m), antar: lord(a) }), span: i ? <Span from={my(a.start.date)} to={my(a.end.date)} /> : t('today.until', { time: my(a.end.date) }),
      })),
      ...good.map((g): Chapter => ({
        key: `good-${g.start}`, at: g.start, to: [g.start, g.end], kind: 'good', title: <Span from={my(g.start)} to={my(g.end)} />,
        span: <>{lang === 'te' ? `${t('status.good')} · ` : <span className="az-sr">{t('status.good')}. </span>}{t('job.windowNote', { good: String(g.n) })}</>,
      })),
    ].sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
  const shown = chapters.length > WHOLE && !whole ? chapters.slice(0, FIRST) : chapters;
  const title = life ? t('future.byMaha') : t('future.chapters');
  const link = (start: string, last: string) => hrefFor('future', who.id, start, last);

  const a0 = f.horizon.from, span = daysBetween(a0, f.horizon.to);
  const nextMaha = life ? f.periods.find((p) => p.start > from) : undefined;
  const road = life ? (
    <Road calm draw={first} wide={lang === 'te'} from={plusDays(a0, -Math.round(span * 0.03))} to={plusDays(f.horizon.to, Math.round(span * 0.02))} now={from} hereLabel={t('worry.here')} walked={a0}
      beads={f.periods.slice(1).map((p) => p.start)} tags={nextMaha ? [{ at: nextMaha.start, text: yearOf(nextMaha.start) }] : []} label={`${title}: ${f.periods.map((p) => `${lord(p.mahadasha)} ${yearOf(p.start)}`).join(', ')}`} />
  ) : (
    <Road calm draw={first} wide={lang === 'te'} from={plusDays(a0, -Math.round(span * 0.115))} to={plusDays(f.horizon.to, Math.round(span * 0.015))} now={from} hereLabel={t('worry.here')} lit={good}
      beads={all.slice(1).map((c) => c.a.start.date).filter((d) => !turns.has(d))} rings={[...turns]}
      tags={[...good.filter((g) => daysBetween(from, g.start) > span * 0.05).map((g) => g.start), ...turns].map((at) => ({ at, text: my(at) }))}
      label={`${t(`future.h.${years}` as MessageKey)}. ${all.map((c) => `${t('job.antarRow', { maha: lord(c.m), antar: lord(c.a) })}: ${my(c.a.start.date)}`).join(', ')}.${good.length ? ` ${t('status.good')}: ${good.map((g) => `${my(g.start)} – ${my(g.end)}`).join(', ')}` : ''}`} />
  );

  const next = near.milestones[0];
  const folds: Fold[] = [
    ...(life ? [] : [monthly
      ? { id: 'months', icon: 'calendar' as const, title: t('future.byMonth'), line: t('future.monthsLine', { n: String(f.periods.length) }), body: () => <Months f={f} from={from} link={link} /> }
      : { id: 'years', icon: 'calendar' as const, title: t('future.byYear'), line: good.length ? `${t('status.good')}: ${good.map((g) => my(g.start)).join(', ')}` : '', body: () => <Years f={f} from={from} link={link} /> }]),
    ...(next ? [{
      id: 'changes', icon: 'sunrise' as const, title: t('future.milestones'), line: `${name(next.name)} · ${longDate(next.date, lang)}`,
      body: () => (
        <>
          <ol className={s.changes} data-testid="future-milestones">
            {near.milestones.slice(0, changes).map((m) => (
              <li key={`${m.planet}-${m.date}`} data-testid="future-milestone">
                <span className={o3.mark}><Mark status={m.status} /></span>
                <span>
                  <b>{longDate(m.date, lang)}</b>
                  <span>{t('future.milestone', { planet: name(m.name), rasi: rasi(m.rasi), house: String(m.house) })}</span>
                  {/* A slow stretch is stated as a move. The answer about it is behind a door, for the two it has words for. */}
                  {m.phase === 'sadeSati' || m.phase === 'ashtama' ? <WorryDoor planet="saturn" person={who} /> : null}
                </span>
              </li>
            ))}
          </ol>
          {near.milestones.length > changes ? <ShowMore n={Math.min(CHANGES, near.milestones.length - changes)} testId="more-changes" onClick={() => onChange({ changes: changes + CHANGES })} /> : null}
        </>
      ),
    }] : []),
    { id: 'remedies', icon: 'diya', title: t('inc.remedies'), line: t('inc.remLine', { n: String(f.remedies.length) }), body: () => <Todos items={remedyItems(f.remedies, lang).map(({ when: _, ...r }) => r)} /> },
  ];

  return (
    <main className={o3.screen} id="main">
      <AnswerSky tone="future">
        {bar}
        <AnswerOffline />
        {f.approximate ? <Pill>{t(who.birth?.timeKnown ? 'approx' : 'family.approxTimeUnknown')}</Pill> : null}
        <OutlookHead kicker={t('future.nowTitle')} lead={pair(M, A)} date={until} long support={t('dasha.lasts', { lord: lord(M), years: String(M.years), meaning: t(`dasha.meaning.${M.lord}` as MessageKey) })} />
        <div className={o3.road}>{road}</div>
        {good.length ? <p className={s.key} data-testid="road-key"><svg width="30" height="10" viewBox="0 0 30 10" aria-hidden="true"><path d="M3 5H27" /></svg>{t('future.key')}</p> : null}
      </AnswerSky>
      <Paper>
        <div className={s.scale} role="radiogroup" aria-label={t('future.horizon')} data-testid="future-scale">
          {options.map((y) => (
            <label key={y}><input type="radio" name="future-scale" checked={y === years} onChange={() => onChange({ years: y, chapters: false })} /><span>{t(`future.h.${y}` as MessageKey)}</span></label>
          ))}
        </div>
        <section aria-labelledby="ch">
          <Heading id="ch">{title}</Heading>
          <p className={s.note}>{t('future.d.tapHint')}</p>
          <ol className={s.chapters} aria-label={title} data-testid="future-chapters">
            {shown.map((c, i) => (
              <li key={c.key} data-kind={c.kind} aria-current={c.kind === 'now' ? 'true' : undefined}>
                <span className={s.knot} aria-hidden="true"><Thread i={i} last={i === shown.length - 1} /><Knot kind={c.kind} /></span>
                <a href={link(...c.to)} data-testid="future-period"><span>{c.over ? <small className={s.over}>{c.over}</small> : null}<b>{c.title}</b><small>{c.span}</small></span><Icon name="chevron-right" size={18} /></a>
              </li>
            ))}
          </ol>
          {shown.length < chapters.length ? <ShowMore n={chapters.length - shown.length} testId="more-chapters" onClick={() => onChange({ chapters: true })} /> : null}
        </section>
        <Behind items={folds} open={open} onChange={(x) => onChange({ open: x })} />
        <section className={s.last}>
          <div className={s.whyOnly}><More onClick={() => setWhy(true)} testId="why">{t('match.why')}</More></div>
          <Disclaimer />
        </section>
      </Paper>
      {why ? (
        <WhySheet title={t('future.title')} kicker={t('why.kicker')} closeLabel={t('form.close')} method={t('future.method')} onClose={() => setWhy(false)}
          factors={f.now.transits.map((tr) => ({ label: t('job.transitTitle', { planet: name(tr.name) }), value: t('job.transitWhere', { rasi: rasi(tr.rasi), house: String(tr.house) }), status: tr.status }))}>
          <p>{t('future.intro')}</p>
        </WhySheet>
      ) : null}
    </main>
  );
}

/** The chapters hang on one line, like dots on a muggu. */
function Thread({ i, last }: { i: number; last: boolean }) {
  const a = i % 2 ? 34 : 6, b = 40 - a;
  const d = `${i ? `M20 0C${a} 14 ${a} 36 20 50` : 'M20 50'}${last ? '' : `C${b} 64 ${b} 86 20 100`}`;
  return <svg className={s.thread} viewBox="0 0 40 100" preserveAspectRatio="none"><path d={d} vectorEffect="non-scaling-stroke" /></svg>;
}
function Knot({ kind }: { kind: Chapter['kind'] }) {
  if (kind === 'good') return <span className={s.good}><DayMark mark="good" size={24} /></span>;
  if (kind === 'turn') return <svg width="30" height="30" viewBox="0 0 30 30"><path d="M15 2.5 27.5 15 15 27.5 2.5 15Z" /><circle className={s.pip} cx="15" cy="15" r="4" /></svg>;
  if (kind === 'now') return <svg width="26" height="26" viewBox="0 0 26 26"><circle cx="13" cy="13" r="11" /><circle className={s.pip} cx="13" cy="13" r="5" /></svg>;
  return <svg width="26" height="26" viewBox="0 0 26 26"><circle className={kind === 'past' ? s.past : undefined} cx="13" cy="13" r="7" /></svg>;
}

type GridProps = { f: FutureOutlook; from: string; link: (start: string, end: string) => string };

function Years({ f, from, link }: GridProps) {
  const t = useT();
  return (
    <div className={s.months} data-testid="future-years">
      {f.periods.map((p) => (
        <a key={p.start} href={link(p.start, p.end)} data-testid="future-year" aria-current={p.start <= from && from <= p.end ? 'date' : undefined}>
          <span className={o3.mark} aria-hidden="true"><Mark status={p.status!} /></span>
          <span><b className={s.digits}>{yearOf(p.start)} – {yearOf(p.end)}</b><small>{t(`status.${markOf(p.status!)}`)}</small></span>
        </a>
      ))}
    </div>
  );
}

function Months({ f, from, link }: GridProps) {
  const lang = useSettings((st) => st.lang);
  const years = [...new Set(f.periods.map((p) => yearOf(p.start)))];
  return years.map((y) => (
    <section key={y}>
      <h4 className={`${s.year} ${s.digits}`}>{y}</h4>
      <div className={s.small}>
        {f.periods.filter((p) => yearOf(p.start) === y).map((p) => (
          <a key={p.start} href={link(p.start, p.end)} data-testid="future-month" aria-current={p.start <= from && from <= p.end ? 'date' : undefined}>
            <span className={o3.mark}><Mark status={p.status!} size={18} /></span><b>{shortMonth(p.start, lang)}</b>
          </a>
        ))}
      </div>
    </section>
  ));
}

// Guru balam and Elinati Shani (Design 3.0, boards Guru-* and Shani-*): one answer form for both. Who it is about, the
// answer with its date, the road, what can be done, the family, why, and the calendar, always in this order. The person
// is chosen on screen and never goes into the route.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { WorryAnswer, WorryKind, WorryReading } from '../../engine/api';
import { AnswerBar, AnswerHead, AnswerMini, AnswerOffline, AnswerSky, CalendarButton, CareLine, Disclaimer, Go, Heading, Initial, Ledger, More, Paper, usePersonSwitch, Pill, Second, Span, Todos, type LedgerLine } from '../components/Answer';
import { ArrowIcon } from '../components/ArrowIcon';
import { DayMark, MARK_KEY } from '../components/DayMark';
import { ElderSheet } from '../components/ElderSheet';
import { Icon } from '../components/Icon';
import { KeepSwitch } from '../components/KeepSwitch';
import { Road, RoadBed } from '../components/Road';
import type { TodoItem } from '../components/TodoList';
import { plusDays } from '../dates';
import { useNameStar } from '../hooks/useBirthSky';
import { TYPED, useAsked, type Asked } from '../hooks/useWorry';
import { buildIcs, downloadIcs } from '../ics';
import type { MessageKey } from '../i18n';
import { worryId, type KeptWorry } from '../keptStore';
import { firstTime, openAnswer, useMind } from '../mindStore';
import { relationChoice, useProfiles } from '../profiles';
import { cameFrom, hrefFor } from '../router';
import { useWorryText } from '../worryText';
import { remedyItems } from './OutlookShared';
import { WorryWhy } from './WorryWhy';
import s from './Worry.module.css';

/** The screen an answer was opened from, which its back button leads to. */
function useOrigin(kind: WorryKind): string {
  const from = useMind((st) => st.from[kind]);
  const [now] = useState(cameFrom);
  const own = now?.startsWith(`wishes/${kind}`) || now?.startsWith('family/'); // back from the long road, or from adding someone
  useEffect(() => { if (now && !own) useMind.getState().setFrom(kind, now); }, [kind, now, own]);
  return (own ? from : now) ?? 'wishes';
}

export function WorryScreen({ kind }: { kind: WorryKind }) {
  const { people, who, today, loaded, state } = useAsked(kind);
  const { t, title, word } = useWorryText(kind);
  const origin = useOrigin(kind);
  const setActive = useProfiles((st) => st.setActive);
  const back = `#/${origin}`;
  const tone = kind === 'shani' ? 'shani' : 'guru';
  const readings = state.status === 'ready' ? state.readings : [];
  const reading = readings.find((r) => r.id === who?.id);
  const pick = (id: string) => { void setActive(id); window.scrollTo(0, 0); };
  const rasiOf = (r: WorryReading | undefined) => (r && r.answers.length === 1 ? word(r.answers[0]!.rasiName) : undefined);
  const { chip, list } = usePersonSwitch({
    testId: 'worry-person', onPick: pick,
    current: who && { id: who.id, name: who.name, sub: rasiOf(reading) },
    people: who?.id === TYPED ? [] : people.map((p) => ({ id: p.id, name: p.name, sub: rasiOf(readings.find((r) => r.id === p.id)) })),
  });
  if (loaded && !who) return <Nobody kind={kind} back={back} />;

  const bar = <AnswerBar title={title} backHref={back} testId="worry-title">{chip}</AnswerBar>;
  const screen = () => {
    if (reading && who) {
      return <Answered key={`${who.id}|${reading.answers.map((a) => a.rasi).join()}`} kind={kind} reading={reading} readings={readings} who={who} people={people} today={today} bar={bar} back={back} origin={origin} onPick={pick} />;
    }
    if (state.status === 'loading') {
      return (
        <main className={s.screen} id="main">
          <AnswerSky tone={tone}>
            {bar}
            <div className={s.waiting}><i /><i /><i /><i /><p role="status" data-testid="worry-pending">{t('today.calculating')}</p></div>
            <div className={s.road}><RoadBed /></div>
          </AnswerSky>
          <Paper busy>
            <Heading id="rd">{t('worry.road')}</Heading>
            <div className={s.waitRows} aria-hidden="true"><i /><i /><i /></div>
            <Heading id="dd">{t('worry.do')}</Heading>
          </Paper>
        </main>
      );
    }
    // No star is known for the first sound of the name, or the dates could not be worked out.
    return (
      <main className={s.screen} id="main">
        <AnswerSky tone={tone}>{bar}<h1 className={s.ask}>{t(state.status === 'error' ? 'error.screen' : 'worry.noSound')}</h1></AnswerSky>
        <Paper>
          {state.status === 'error' ? null : <Second href={who && who.id !== TYPED ? hrefFor('family', who.id, 'edit') : hrefFor('family', 'new')} testId="worry-birth">{t('family.addBirth')}</Second>}
          <Disclaimer />
        </Paper>
      </main>
    );
  };
  return <>{screen()}{list}</>;
}

type AnsweredProps = { kind: WorryKind; reading: WorryReading; readings: WorryReading[]; who: Asked; people: Asked[]; today: string; bar: ReactNode; back: string; origin: string; onPick: (id: string) => void };

function Answered({ kind, reading, readings, who, people, today, bar, back, origin, onPick }: AnsweredProps) {
  const x = useWorryText(kind);
  const { t, word, D, guru, lang } = x;
  const picked = useMind((st) => st.rasi[who.id]);
  const [why, setWhy] = useState(false);
  const [elder, setElder] = useState(false);
  const saved = useProfiles((st) => st.profiles.find((p) => p.id === who.id));
  const byName = reading.basis === 'name';
  const two = reading.answers.length > 1;
  // Rasis with one answer between them need no switch: the screen says so and gives it once.
  const same = two && reading.agree;
  const a = openAnswer(reading, picked, saved);
  const rasis = reading.answers.map((r) => word(r.rasiName));
  const name = who.name;
  const [first] = useState(() => firstTime(`${kind}|${who.id}`));

  const said = x.head(a, name);
  const lines = x.why(a);
  let support = said.support;
  if (same) {
    // Nothing that is counted from one of the rasis only.
    const [p, q, ...more] = reading.answers as [WorryAnswer, WorryAnswer, ...WorryAnswer[]];
    const pair = !guru && !more.length;
    support = pair ? t('worry.shani.both', { rasi: word(p.now.rasiName), a: rasis[0]!, h1: String(p.now.house), b: rasis[1]!, h2: String(q.now.house) }) : '';
    lines.splice(1, 1, ...(pair ? [t('worry.shani.why2same', { a: rasis[0]!, b: rasis[1]! })] : []));
  } else if (byName) {
    const stars = [...new Set(reading.stars!.filter((c) => c.rasi === a.rasi).map((c) => word(c.name)))].join(' / ');
    support = `${t('worry.fromName', { star: stars, rasi: word(a.rasiName) })} ${guru ? t('worry.guru.short', x.h(a.now.house)) : said.support}`;
  } else if (two && guru) support = t('worry.guru.short2', { rasi: word(a.now.rasiName), from: word(a.rasiName), ...x.h(a.now.house) });

  const doubt = two && !same;
  // One rasi, by the home town's clock: the birthplace itself was skipped.
  const placeless = reading.approximate && !byName && !two;
  const ledger = (doubt && guru ? a.ledger.slice(0, 2) : a.ledger).map((r, k): LedgerLine => ({
    key: `${r.kind}${k}`,
    state: r.state,
    mark: r.part ? <b className={s.numeral} data-on={r.state === 'here' || undefined}>{r.part}</b> : <DayMark mark={r.kind === 'with' ? 'good' : 'mixed'} size={20} />,
    // Guru balam speaks of the row you are in by its end; Elinati Shani gives every piece, because Shani turns back.
    lines: guru && r.state === 'here' ? [t('today.until', { time: D(r.pieces[0]!.end) })] : r.pieces.map((p, m) => <Span key={m} from={D(p.start)} to={D(p.end)} />),
    note: r.kind === 'elinati' ? undefined : x.stretch({ kind: r.kind }),
  }));

  const words = (id: string): TodoItem => ({ id, text: t(`todo.${id}.text` as MessageKey), free: false });
  // The texts name their own weekday.
  const remedies = remedyItems(a.remedies, lang).map(({ when: _, ...r }) => r);
  // With the birth time missing, asking for it is the thing to do: it takes the first place.
  const todos = doubt ? remedies.slice(0, 1) : [...a.todos.map((d) => words(d.id)), ...remedies];

  const wedding = origin.startsWith('wishes/marriage') || origin.startsWith('wishes/muhurtham');
  const road = `#/wishes/${kind}/road`;
  const keep: KeptWorry | null = saved?.birth && reading.rasiCertain && saved.derived?.rasi === a.rasi && a.date
    ? { kind, id: worryId(kind, who.id), personId: who.id, rasi: a.rasi, date: a.date.date, ...(a.state === 'with' && { ends: true as const }) } : null;
  const calendar = () => {
    const day = a.date!.date;
    // What and when, never who: a calendar is often shared.
    downloadIcs(buildIcs({ uid: `${kind}-${day}@astroz`, title: t(a.state === 'with' ? 'worry.ics.with' : a.state === 'away' ? 'worry.ics.away' : 'worry.ics.in'), allDay: { start: day, end: day }, description: t('ics.description') }), `astroz-${kind}-${day}.ics`);
  };

  return (
    <main className={s.screen} id="main">
      <AnswerSky tone={guru ? 'guru' : 'shani'}>
        {bar}
        <AnswerOffline />
        {byName ? <Pill>{t('match.namesApprox')}</Pill> : placeless ? <Pill>{t('approx')}</Pill> : null}
        {same ? <p className={s.doubt} data-testid="two-same">{t(reading.open === 'name' ? 'worry.name.same' : reading.open === 'place' ? 'worry.place.same' : 'worry.two.same', { a: rasis[0]!, b: rasis[1]! })}</p> : null}
        {doubt ? (
          <div className={s.two}>
            <p className={s.doubt} data-testid="two-note">{t(reading.open === 'name' ? 'worry.name' : reading.open === 'place' ? 'worry.place' : 'worry.two')}</p>
            <div className={s.switch} role="group" aria-label={t('worry.two.label')} data-testid="rasi-switch">
              {reading.answers.map((r) => <button key={r.rasi} type="button" aria-pressed={r === a} onClick={() => useMind.getState().setRasi(who.id, r.rasi)}>{t('worry.if', { rasi: word(r.rasiName) })}</button>)}
            </div>
          </div>
        ) : null}
        <AnswerHead testId="worry-answer" dateTestId="worry-date" supportTestId="worry-support" status={a.status === 'avoid' ? undefined : a.status} land={first}
          lead={said.lead} date={said.date} support={support} kicker={a.part ? <Part n={a.part} label={t('worry.part', { n: String(a.part) })} /> : undefined} />
        <div className={said.date ? s.road : `${s.road} ${s.roadLow}`}><RoadOf a={a} kind={kind} name={name} today={today} draw={first} quiet={same} /></div>
      </AnswerSky>
      <AnswerMini title={x.title} who={name} backHref={back} after="worry-answer" />
      <Paper>
        {guru ? null : <CareLine />}
        <section className={s.block} aria-labelledby="rd">
          <Heading id="rd" aside={<More href={road} testId="road-more">{t('worry.years', { years: String(a.view.years) })}</More>}>{t('worry.road')}</Heading>
          {ledger.length ? <Ledger rows={ledger} label={t('worry.road')} />
            : same ? (
              <>
                <p className={s.text}>{t('worry.shani.nextEach')}</p>
                <ul className={s.each} data-testid="worry-next-each">{reading.answers.map((r) => <li key={r.rasi}><span>{t('worry.if', { rasi: word(r.rasiName) })}</span><b>{r.next ? D(r.next) : ''}</b></li>)}</ul>
              </>
            ) : <p className={s.text}>{a.next ? t('worry.shani.nextLine', { name, date: D(a.next) }) : t('worry.shani.nothing')}</p>}
          {a.run ? <div className={s.progress} data-testid="worry-progress"><span>{t('worry.behind', { time: x.time(a.run.behind) })}</span><span>{t('worry.togo', { time: x.time(a.run.ahead) })}</span></div> : null}
        </section>
        <section className={s.block} aria-labelledby="dd" data-testid="worry-todos">
          <Heading id="dd">{t('worry.do')}</Heading>
          {a.state === 'with' ? <Go href={hrefFor('wishes', 'muhurtham')} testId="worry-muhurtham">{t(wedding ? 'match.findMuhurtham' : 'worry.dates')}</Go> : null}
          {byName ? <Second href={saved ? hrefFor('family', saved.id, 'edit') : hrefFor('family', 'new')} testId="worry-birth">{t('family.addBirth')}</Second>
            : placeless || (doubt && reading.open === 'place') ? <Second href={hrefFor('family', who.id, 'edit')} testId="worry-place">{t('reveal.addPlace')}</Second>
              : doubt ? <Second onClick={() => setElder(true)} testId="ask-elder">{t('ask.elder.time')}</Second> : null}
          {todos.length ? <Todos items={todos} /> : <p className={s.text}>{t(a.ashtama ? 'worry.shani.steady' : 'worry.none')}</p>}
          {guru ? <CareLine /> : null}
        </section>
        <Family kind={kind} readings={readings} people={people} active={who.id} onPick={onPick} />
        <section aria-labelledby="yy">
          <Heading id="yy" aside={<More onClick={() => setWhy(true)} testId="why">{t('worry.why.all')}</More>}>{t('match.why')}</Heading>
          <ul className={s.why}>{(doubt && guru ? lines.slice(0, 1) : lines).map((l) => <li key={l}>{l}</li>)}</ul>
        </section>
        <section className={s.last} aria-label={t('mhd.addCalendar')}>
          {a.date ? <CalendarButton testId="worry-calendar" label={t('worry.calendar', { date: D(a.date) })} onClick={calendar} /> : null}
          {keep ? <KeepSwitch item={keep} paper shown={a.state !== 'away'} /> : null}
          <Disclaimer />
        </section>
      </Paper>
      {why ? <WorryWhy kind={kind} a={a} name={name} onClose={() => setWhy(false)} /> : null}
      {elder ? <ElderSheet relation={saved ? relationChoice(saved) : null} gender={saved?.gender} onClose={() => setElder(false)} /> : null}
    </main>
  );
}

/** "Part 2 of 3" with three beads: passed, here, ahead. */
function Part({ n: part, label }: { n: number; label: string }) {
  return (
    <p className={s.part} data-testid="worry-part">
      {label}
      <svg width="76" height="18" viewBox="0 0 76 18" aria-hidden="true">
        <path d="M9 9H67" />
        {[1, 2, 3].map((k) => <circle key={k} cx={9 + (k - 1) * 29} cy="9" r={k === part ? 7.2 : 5.6} data-state={k < part ? 'passed' : k === part ? 'here' : 'ahead'} />)}
        <circle cx={9 + (part - 1) * 29} cy="9" r="2.8" data-state="dot" />
      </svg>
    </p>
  );
}

/** The stretch of road an answer needs: Guru balam's next return, the whole of an Elinati Shani, or the way to the next one. */
function RoadOf({ a, kind, name, today, draw, quiet }: { a: WorryAnswer; kind: WorryKind; name: string; today: string; draw: boolean; quiet: boolean }) {
  const { t, D, lang } = useWorryText(kind);
  const here = t('worry.here');
  const wide = lang === 'te';
  if (kind === 'guru-balam') {
    const back = (a.state === 'with' ? a.returns! : a.date!).date;
    const far = plusDays(back, 180), usual = plusDays(today, 656);
    return <Road from={plusDays(today, -80)} to={far > usual ? far : usual} now={today} hereLabel={here} label={`${t('worry.road')}. ${here}`} draw={draw} wide={wide}
      lit={a.stretches.map((x) => ({ start: x.start.date, end: x.end.date })).filter((x) => x.start < (far > usual ? far : usual))} diya={a.state === 'with'} tags={[{ at: back, text: D({ date: back }) }]} />;
  }
  if (a.run) {
    // The third and fourth beads: the first day of parts 2 and 3, and the last day of all.
    const starts = a.ledger.map((r) => r.pieces[0]?.start.date).filter((d): d is string => !!d);
    const end = a.run.end.date;
    return <Road calm from={plusDays(a.run.start.date, -200)} to={plusDays(end, 240)} now={today} walked={a.run.start.date} beads={[...starts, end]} hereLabel={here} draw={draw} wide={wide}
      tags={[{ at: end, text: D(a.run.end) }]} label={t('worry.shani.roadLabel', { name, n: String(a.part) })} />;
  }
  const next = quiet ? undefined : a.next?.date;
  return <Road calm from={plusDays(today, -350)} to={next ? plusDays(next, 330) : plusDays(today, 2350)} now={today} hereLabel={here} label={t('worry.road')} wide={wide}
    beads={next ? [next] : []} tags={next ? [{ at: next, text: t('worry.shani.next', { date: D({ date: next }) }) }] : []} />;
}

/** Everyone, one line each, the soonest change first. Elinati Shani's rows are words only: not being in it is no verdict. */
function Family({ kind, readings, people, active, onPick }: { kind: WorryKind; readings: WorryReading[]; people: Asked[]; active: string; onPick: (id: string) => void }) {
  const { t, guru, brief } = useWorryText(kind);
  const rows = readings.flatMap((r) => { const p = people.find((y) => y.id === r.id); return p ? [{ p, r, b: brief(r) }] : []; });
  if (!rows.length || active === TYPED) return null;
  const out = (r: WorryReading) => Number(r.answers.every((a) => a.state === 'out'));
  rows.sort((x, y) => out(x.r) - out(y.r) || (x.b.change < y.b.change ? -1 : x.b.change > y.b.change ? 1 : 0));
  return (
    <section aria-labelledby="ff">
      <Heading id="ff">{t('worry.family')}</Heading>
      {rows.length > 3 ? <p className={s.familySub}>{t('worry.fam.sub')}</p> : null}
      <ul className={s.family} data-testid="worry-family">
        {rows.map(({ p, r, b }) => (
          <li key={p.id}>
            <button type="button" aria-current={p.id === active ? 'true' : undefined} onClick={() => onPick(p.id)}>
              <Initial name={p.name} on={p.id === active} />
              <span className={s.familyWords}><b>{p.name}{r.approximate ? <i> · {t('approx')}</i> : null}</b><span>{b.text}</span></span>
              {guru ? <span className={s.familyMark}>{b.mark === 'two' ? <TwoMark /> : b.mark ? <><span className="az-sr">{t(MARK_KEY[b.mark])}</span><DayMark mark={b.mark} size={22} /></> : null}</span> : null}
              <Icon name="chevron-right" size={18} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
const TwoMark = () => <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="var(--az-ink)" strokeWidth="1.7"><circle cx="8" cy="11" r="5.2" /><circle cx="14" cy="11" r="5.2" /></svg>;

/** Nobody saved: the question itself asks for the name. A name alone gives a first answer, here. */
function Nobody({ kind, back }: { kind: WorryKind; back: string }) {
  const { t, title, guru } = useWorryText(kind);
  const [name, setName] = useState('');
  const [tried, setTried] = useState(false);
  const { nama } = useNameStar(name);
  const typed = name.trim();
  const go = (e: FormEvent) => {
    e.preventDefault();
    if (!typed) { setTried(true); document.getElementById('worry-name')?.focus(); return; }
    useMind.getState().setTyped(typed);
    window.scrollTo(0, 0);
  };
  const row = (k: number, head: string, text: string) => <li><b className={s.count}>{k}</b><span><b>{head}</b><span>{text}</span></span></li>;
  return (
    <main className={s.screen} id="main">
      <AnswerSky tone={guru ? 'guru' : 'shani'}>
        <AnswerBar title={title} backHref={back} testId="worry-title" />
        <h1 className={s.ask}>{t(guru ? 'worry.guru.ask' : 'worry.shani.ask')}</h1>
        <form className={s.form} onSubmit={go} noValidate autoComplete="off">
          <label htmlFor="worry-name">{t('form.name')}</label>
          <div>
            <input id="worry-name" data-testid="worry-name" autoComplete="off" autoCapitalize="words" spellCheck={false} placeholder={t('form.namePlaceholder')} value={name}
              aria-invalid={(tried && !typed) || undefined} aria-describedby={tried && !typed ? 'worry-name-e' : undefined} onChange={(e) => setName(e.target.value)} />
            <button type="submit" data-testid="worry-go" aria-label={t('invite.go')}><ArrowIcon size={22} /></button>
          </div>
          {tried && !typed ? <p id="worry-name-e" className={s.fix}>{t('form.nameError')}</p> : null}
        </form>
        <p className={s.private}><Icon name="lock" size={16} /><span>{t('form.privacy')}</span></p>
        <div className={s.road} data-lit={nama ? true : undefined}><RoadBed bead /></div>
      </AnswerSky>
      <Paper>
        <section>
          <Heading id="nx">{t('worry.nobody.title')}</Heading>
          <ol className={s.gives}>
            {row(1, t('worry.nobody.1'), t(guru ? 'worry.nobody.1g' : 'worry.nobody.1s'))}
            {row(2, t('worry.road'), t('worry.nobody.2s'))}
            {row(3, t('worry.nobody.3'), t('worry.nobody.3s'))}
          </ol>
          <p className={s.more}>{t('worry.nobody.approx')}</p>
        </section>
        <Second href={hrefFor('family', 'new')} testId="worry-birth">{t('family.addBirth')}</Second>
      </Paper>
    </main>
  );
}

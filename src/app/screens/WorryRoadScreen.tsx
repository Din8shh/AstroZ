// The long view of a worry (Design 3.0, boards Road-*): twelve years of Guru, or thirty of Shani, on one hand-drawn
// road. The reader slides a bead along it, by finger or by keyboard, and reads what that month is. Every stay comes
// from the engine; the screen only looks up which one a date falls in.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { WorryAnswer, WorryKind } from '../../engine/api';
import { AnswerSky, Paper, Span } from '../components/Answer';
import { DayMark } from '../components/DayMark';
import { BackIcon } from '../components/SkyGlyphs';
import { ArrowIcon } from '../components/ArrowIcon';
import { monthYear, plusDays } from '../dates';
import { useAsked } from '../hooks/useWorry';
import { openAnswer, useMind } from '../mindStore';
import { useProfiles } from '../profiles';
import { hrefFor, replaceWith } from '../router';
import { useWorryText } from '../worryText';
import n from '../styles/night.module.css';
import s from './Worry.module.css';

const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const y = (x: number) => 72 + 22 * Math.sin(x / 58 + 0.5) * (0.8 + 0.2 * Math.sin(x / 150)) + 6 * Math.sin(x / 120 + 2);
const line = (a: number, b: number) => {
  const from = Math.max(-8, a), to = Math.min(398, b), pts: string[] = [];
  for (let x = from; x < to; x += 5) pts.push(`${x.toFixed(1)} ${y(x).toFixed(1)}`);
  pts.push(`${to.toFixed(1)} ${y(to).toFixed(1)}`);
  return `M${pts.join('L')}`;
};
const WHOLE = line(-8, 398);
const addMonths = (d: string, m: number) => { const at = new Date(ms(d)); at.setUTCDate(1); at.setUTCMonth(at.getUTCMonth() + m); return at.toISOString().slice(0, 10); };
const monthsBetween = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));

export function WorryRoadScreen({ kind }: { kind: WorryKind }) {
  const { who, today, loaded, state } = useAsked(kind);
  const { t, guru, title } = useWorryText(kind);
  const picked = useMind((st) => (who ? st.rasi[who.id] : undefined));
  const saved = useProfiles((st) => st.profiles.find((p) => p.id === who?.id));
  const reading = state.status === 'ready' ? state.readings.find((r) => r.id === who?.id) : undefined;
  // Nobody to draw a road for: the answer's own screen says what is missing.
  const none = loaded && (!who || state.status === 'error' || (state.status === 'ready' && !reading));
  useEffect(() => { if (none) replaceWith('wishes', kind); }, [none, kind]);
  const a = reading && openAnswer(reading, picked, saved);
  return (
    <main className={s.screen} id="main">
      {a && who ? <LongRoad key={`${who.id}|${a.rasi}`} kind={kind} a={a} name={who.name} today={today} two={!!reading && reading.answers.length > 1} />
        : <AnswerSky tone={guru ? 'guru' : 'shani'}><Head kind={kind} text={title} /><p role="status" className={s.text}>{t('today.calculating')}</p></AnswerSky>}
    </main>
  );
}

function Head({ kind, text }: { kind: WorryKind; text: string }) {
  const { t } = useWorryText(kind);
  return (
    <header className={s.roadHead}>
      <a className={n.rnd} href={hrefFor('wishes', kind)} aria-label={t('nav.back')}><BackIcon /></a>
      <h1 className={s.years}>{text}</h1>
    </header>
  );
}

function LongRoad({ kind, a, name, today, two }: { kind: WorryKind; a: WorryAnswer; name: string; today: string; two: boolean }) {
  const { t, word, lang, guru, D, h, stretch } = useWorryText(kind);
  const { start, end, years } = a.view;
  const [at, setAt] = useState(today);
  const box = useRef<HTMLDivElement>(null);
  const moved = at !== today;
  const x = (d: string) => 20 + (350 * (ms(d) - ms(start))) / (ms(end) - ms(start));
  const go = (d: string) => setAt(d < start ? start : d > end ? plusDays(end, -1) : d);

  const slide = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    const part = Math.max(0, Math.min(1, ((e.clientX - r.left) * (390 / r.width) - 20) / 350));
    go(new Date(ms(start) + part * (ms(end) - ms(start))).toISOString().slice(0, 10));
  };
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key];
    if (step) go(addMonths(at, step));
    else if (e.key === 'Home') go(start);
    else if (e.key === 'End') go(plusDays(end, -1));
    else return;
    e.preventDefault();
  };

  const stay = a.stays.find((p) => p.start.date <= at && at < p.end.date) ?? a.now;
  const what = stretch(stay);
  // An ordinary stretch of Shani is neither good nor mixed: it carries no mark.
  const mark = stay.kind === 'with' || stay.kind === 'support' ? 'good' : stay.kind === 'plain' ? null : 'mixed';
  const month = monthYear(at, lang);
  const every = guru ? 2 : 5;
  const marks = Array.from({ length: years + 2 }, (_, i) => Number(start.slice(0, 4)) + 1 + i).filter((v) => v % every === 0 && `${v}-01-01` < end);
  const bands = a.stays.filter((p) => p.kind !== 'between' && p.kind !== 'plain');
  const style = (k: typeof stay.kind) => (k === 'elinati' ? s.band : k === 'ashtama' || k === 'ardhashtama' ? s.slow : s.good);
  const joins = a.run ? a.ledger.slice(1).flatMap((r) => r.pieces[0]?.start.date ?? []) : [];
  const words = (px: number, py: number, text: string, wide: number) => <text x={Math.max(6 + wide / 2, Math.min(384 - wide / 2, px)).toFixed(1)} y={py.toFixed(1)} textAnchor="middle">{text}</text>;
  const letter = lang === 'te' ? 9 : 7.4;
  const now = x(today), here = x(at);
  const ends = a.run ? t('road.ends', { date: monthYear(a.run.end.date, lang) }) : null;
  const list = a.stretches.filter((p) => p.end.date > (guru ? today : start)).slice(0, guru ? 8 : 7);
  const key = (cls: string | undefined, text: string) => <span><svg width="30" height="14" viewBox="0 0 30 14" aria-hidden="true"><path d="M1 7H29" className={cls} /></svg>{text}</span>;

  return (
    <>
      <AnswerSky tone={guru ? 'guru' : 'shani'}>
        <Head kind={kind} text={`${t(guru ? 'road.guru' : 'road.shani', { name })} · ${t('worry.years', { years: String(years) })}`} />
        {two ? <p className={s.doubt}>{t('worry.if', { rasi: word(a.rasiName) })}</p> : null}
        <div className={s.readout} role="status" data-testid="road-readout">
          <b>{month}</b>
          <p className={s.what}>{mark ? <DayMark mark={mark} size={20} /> : null}{what}</p>
          <p>{t(guru ? 'road.guru.at' : 'road.shani.at', { rasi: word(stay.rasiName), ...h(stay.house) })}</p>
        </div>
        <div ref={box} className={s.slider} role="slider" tabIndex={0} data-testid="road-handle" aria-label={t('road.slide')} aria-valuemin={0} aria-valuemax={monthsBetween(start, end)} aria-valuenow={monthsBetween(start, at)} aria-valuetext={`${month}, ${what}`}
          onKeyDown={keys} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); slide(e); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) slide(e); }}>
          <svg className={s.long} viewBox="0 0 390 172" aria-hidden="true" data-testid="long-road">
            <path d={WHOLE} className={s.bed} />
            <path d={WHOLE} className={s.dots} />
            {bands.map((p) => <path key={p.start.date} className={style(p.kind)} d={line(x(p.start.date), x(p.end.date))} />)}
            {joins.map((d) => <path key={d} d={`M${x(d).toFixed(1)} ${(y(x(d)) - 8).toFixed(1)}v16`} stroke="var(--az-road-bead)" strokeWidth="2.5" />)}
            {marks.map((v) => { const px = x(`${v}-01-01`); return <g key={v}><path d={`M${px.toFixed(1)} 122v7`} stroke="var(--az-starlight)" strokeOpacity=".7" strokeWidth="1.5" /><text className={s.year} x={px.toFixed(1)} y="145" textAnchor="middle">{v}</text></g>; })}
            <g transform={`translate(${now.toFixed(1)} ${y(now).toFixed(1)})`}>
              <circle r={moved ? 6 : 9} fill="var(--az-starlight)" stroke="var(--az-road-bead)" strokeWidth="2.2" />
              {moved ? null : <circle r="3.2" fill="var(--az-road-bead)" />}
            </g>
            {moved ? words(now, y(now) - 20, t('today.wheel.now'), 44) : null}
            {ends && a.run ? words(x(a.run.end.date) + 6, y(x(a.run.end.date)) + (moved ? 32 : -22), ends, ends.length * letter) : null}
            {moved ? (
              <g transform={`translate(${here.toFixed(1)} ${y(here).toFixed(1)})`}>
                <path d={`M0 ${(6 - y(here)).toFixed(1)}V${(122 - y(here)).toFixed(1)}`} stroke="var(--az-starlight)" strokeWidth="1.6" />
                <circle r="22" fill="var(--az-sun)" opacity=".2" />
                <circle r="13" fill="var(--az-starlight)" stroke="var(--az-road-bead)" strokeWidth="2.5" />
                <path d="M-4-4l-3.5 4 3.5 4M4-4l3.5 4-3.5 4" fill="none" stroke="var(--az-road-bead)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            ) : null}
          </svg>
        </div>
        <div className={s.under}>
          {moved ? <button type="button" className={`${n.chip} ${s.backNow}`} data-testid="road-now" onClick={() => { setAt(today); box.current?.focus({ preventScroll: true }); }}><span className={s.turn}><ArrowIcon size={18} /></span>{t('today.wheel.back')}</button> : null}
          <span>{t('road.hint')}</span>
        </div>
        <div className={s.key} data-testid="road-key">
          {guru ? <>{key(s.good, t('worry.guru.with'))}{key(s.dots, t('worry.guru.between'))}</>
            : <>{key(s.band, t('worry.shani'))}{key(s.slow, t('road.shorter'))}{key(s.good, t('road.supportive'))}</>}
        </div>
      </AnswerSky>
      <Paper>
        <section className={s.block}>
          <h2 className={s.listHead}>{t(guru ? 'road.list' : 'road.list.shani')}</h2>
          <p className={s.familySub}>{t(guru ? 'road.turns' : 'road.turns.shani')}</p>
          <ol className={s.list} data-testid="road-list">
            {list.map((p) => (
              <li key={p.start.date} aria-current={p.start.date <= at && at < p.end.date ? 'true' : undefined}>
                <DayMark mark={p.kind === 'with' || p.kind === 'support' ? 'good' : 'mixed'} size={20} />
                <span><Span from={D(p.start)} to={D(p.end)} />{guru ? null : <small>{stretch(p)}</small>}</span>
              </li>
            ))}
          </ol>
        </section>
      </Paper>
    </>
  );
}

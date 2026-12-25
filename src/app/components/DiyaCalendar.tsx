// Design 2.0 diya calendar (handover section 5, design/handoff-2/Muhurtham.dc.html): one month of the search.
// A day with a window holds a diya whose flame and glow grow with the score; the top day wears a Best badge;
// days excluded by a whole-period rule (Dhanurmasam, adhika masam…) are hatched, with a legend line under the
// grid; other days are disabled. Every value comes from engine.findMuhurtham.
import type { CSSProperties } from 'react';
import type { EventId, MuhurthamResult } from '../../engine/api';
import { dayMonth, monthTitle, weekdayDayMonth, weekdayName, weekdaysShort } from '../dates';
import { useT, type MessageKey } from '../i18n';
import { calendarCells, diyaOf, legendRules, litCount, type DayCell } from '../muhurthamCalendar';
import { useMhText } from '../muhurthamText';
import { useSettings } from '../store/settings';
import s from './DiyaCalendar.module.css';

type Props = {
  result: Pick<MuhurthamResult, 'results' | 'days'>;
  event: EventId;
  months: string[];
  month: string;
  onMonth: (month: string) => void;
} & (
  | { selected: string | null; onSelect: (date: string) => void }
  /** On the page itself, without a card of its own (New house): a lit day opens its date. */
  | { hrefOf: (date: string) => string }
);

export function DiyaCalendar({ result, event, months, month, onMonth, ...pick }: Props) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const { eventFor } = useMhText();
  const { lead, cells } = calendarCells(result, month);
  const i = months.indexOf(month);
  const n = litCount(cells);
  const reason = (c: Pick<DayCell, 'exclusion' | 'values'>) => t(`mhx.${c.exclusion}` as MessageKey, {
    event: eventFor(event),
    planet: c.values?.planet ? t(`planet.${String(c.values.planet)}` as MessageKey) : '',
    door: c.values?.door ? t(`door.${String(c.values.door)}.lc` as MessageKey) : '',
  });
  const legend = legendRules(cells).map((id) => {
    const r = reason(cells.find((c) => c.exclusion === id)!);
    return { id, text: id === 'mh.x.month' ? r : t('mh.cal.notUsed', { reason: r, event: eventFor(event) }) };
  });
  const title = monthTitle(month, lang);
  const flat = 'hrefOf' in pick, Month = flat ? 'h3' : 'h2';
  const label = (c: DayCell) => {
    const day = `${weekdayName(c.date, lang)}, ${dayMonth(c.date, lang)}`;
    if (c.window) {
      // A window after midnight belongs to this panchangam day but falls on the next calendar date: say which.
      const dawn = c.window.start.date !== c.window.date ? t('mh.beforeDawnOn', { date: weekdayDayMonth(c.window.start.date, lang) }) : '';
      return [day, `${c.window.score}/100`, dawn, c.best ? t('mh.cal.best') : ''].filter(Boolean).join(' · ');
    }
    return c.exclusion ? `${day} · ${reason(c)}` : day;
  };

  return (
    <section className={flat ? s.flat : s.card} aria-labelledby="mh-month" data-testid="diya-calendar">
      <div className={s.head}>
        <button type="button" className={s.nav} aria-label={t('mh.cal.prev')} disabled={i <= 0} onClick={() => onMonth(months[i - 1]!)}>
          <span><Chevron dir="left" /></span>
        </button>
        <div key={month} className={s.month}>
          <Month className={s.monthName} id="mh-month">{title}</Month>
          <p className={s.monthSub}>{n === 0 ? t('mh.cal.noneThisMonth') : n === 1 ? t('mh.cal.goodDate1') : t('mh.cal.goodDates', { n: String(n) })}</p>
        </div>
        <button type="button" className={s.nav} aria-label={t('mh.cal.next')} disabled={i < 0 || i >= months.length - 1} onClick={() => onMonth(months[i + 1]!)}>
          <span><Chevron dir="right" /></span>
        </button>
      </div>
      <div className={s.weekdays} aria-hidden="true">
        {weekdaysShort(lang).map((w) => <span key={w}>{w}</span>)}
      </div>
      <div key={month} className={s.grid} role="group" aria-label={title}>
        {Array.from({ length: lead }, (_, k) => <span key={`b${k}`} aria-hidden="true" />)}
        {cells.map((c) => {
          const on = !!c.window && ('hrefOf' in pick ? c.best : c.date === pick.selected);
          const cell = {
            className: s.day, 'data-testid': 'mh-day', 'data-date': c.date, 'data-lit': c.window ? 'true' : 'false', 'data-best': c.best ? 'true' : 'false',
            'data-excluded': c.exclusion, 'data-hatch': c.whole || undefined, 'data-out': !c.inRange || undefined, 'data-on': on || undefined, 'aria-label': label(c),
          };
          const inside = (
            <>
              <span className={s.num}>{c.day}</span>
              {c.window ? <Diya score={c.window.score} delay={(c.day * 97) % 900} /> : null}
              {c.best ? <span className={s.best} aria-hidden="true">{t('mh.cal.best')}</span> : null}
            </>
          );
          if ('hrefOf' in pick && c.window) return <a key={c.date} {...cell} href={pick.hrefOf(c.date)}>{inside}</a>;
          return <button key={c.date} type="button" {...cell} disabled={!c.window} aria-pressed={c.window ? on : undefined} onClick={() => { if (c.window && 'onSelect' in pick) pick.onSelect(c.date); }}>{inside}</button>;
        })}
      </div>
      <DiyaDefs />
      {legend.map((l) => (
        <p key={l.id} className={s.legend}><span className={s.swatch} aria-hidden="true" />{l.text}</p>
      ))}
    </section>
  );
}

/** The board's diya: a kumkum bowl, a brass rim and a flame scaled by the score, with a soft glow behind. */
function Diya({ score, delay }: { score: number; delay: number }) {
  const d = diyaOf(score);
  const style = { '--d': `${delay}ms` } as CSSProperties;
  return (
    <svg className={s.diya} width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <circle cx="15" cy="13" r={d.glow} fill="url(#mh-halo)" className={s.glow} style={style} />
      <g style={{ transform: `scale(${d.flame})`, transformOrigin: '15px 20px' }}>
        <path d="M15 4c-3 5-4.5 8-4.5 10.5a4.5 4.5 0 0 0 9 0C19.5 12 18 9 15 4Z" fill={d.hot ? '#FF9F1C' : '#F5C43A'} className={s.flame} style={style} />
        <path d="M15 10c-1.3 2.2-2 3.4-2 4.4a2 2 0 0 0 4 0c0-1-.7-2.2-2-4.4Z" fill="#FFF3C4" className={`${s.flame} ${s.core}`} />
      </g>
      <path d="M6 20h18c-1 5-4.5 7.5-9 7.5S7 25 6 20Z" fill="#C8102E" />
      <path d="M5 19.6h20" stroke="#B8860B" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** The radial glow every diya shares (one calendar per page, so the id is unique). */
function DiyaDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
      <defs>
        <radialGradient id="mh-halo">
          <stop offset="0" stopColor="#FFC94D" stopOpacity=".75" />
          <stop offset="1" stopColor="#FFC94D" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

const Chevron = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <path d={dir === 'left' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />
  </svg>
);

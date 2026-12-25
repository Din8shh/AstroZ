// Design 2.0 muhurtham detail card (design/handoff-2/Muhurtham.dc.html): the chosen date on a dark card with a
// mini day wheel, the window and its length, the score with its status, the top reasons (checks) and any caution
// (amber), then Add to calendar, which turns green with a check once the .ics is made. Every value is passed in;
// the card keeps only the "added" state, so a parent keys it by date to reset it.
import { useState, type ReactNode } from 'react';
import type { MuhurthamWindowView } from '../../engine/api';
import { MiniDayWheel } from './MiniDayWheel';
import type { Status } from './StatusChip';
import s from './DateResultCard.module.css';

type Props = {
  w: MuhurthamWindowView;
  /** "11" */
  day: string;
  /** "February 2027" */
  month: string;
  /** "Thursday · Shukla Panchami · Revati" */
  sub: string;
  windowLabel: string;
  /** "12:08 – 12:53" */
  time: string;
  /** "45 min" or "4 h 36 min · before dawn" */
  note: string;
  /** A window after midnight: "before dawn, Fri 15 Jan", on its own line under the time. */
  dawn?: string;
  score: number;
  status: Status;
  statusLabel: string;
  reasons: { text: string; status: Status }[];
  addLabel: string;
  addedLabel: string;
  onAdd: () => void;
  whyLabel: string;
  onWhy: () => void;
  moreLabel?: string;
  moreHref?: string;
  /** "Keep on Today". */
  keep?: ReactNode;
};

const CHECK = 'M5 12l5 5 9-10';
const CAUTION = 'M12 7v6M12 17h.01';
const CALENDAR = 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M12 13v4M10 15h4';

export function DateResultCard(p: Props) {
  const [added, setAdded] = useState(false);
  return (
    <section className={s.card} data-testid="mh-detail" data-date={p.w.date} aria-labelledby={`mh-d-${p.w.date}`}>
      <div className={s.glow} aria-hidden="true" />
      <div className={s.top}>
        <MiniDayWheel w={p.w} label={p.time} />
        <div className={s.when}>
          <h2 className={s.date} id={`mh-d-${p.w.date}`}><span className={s.day}>{p.day}</span><span className={s.month}>{p.month}</span></h2>
          <p className={s.sub}>{p.sub}</p>
        </div>
      </div>
      <div className={s.window}>
        <span className={s.winText}>
          <span className={s.winLabel}>{p.windowLabel}</span>
          <span className={s.time}>{p.time}</span><span className={s.note}>{p.note}</span>
          {p.dawn ? <span className={s.dawn} data-testid="mh-dawn">{p.dawn}</span> : null}
        </span>
        <span className={s.scoreBox}>
          <span className={s.score}>{p.score}<span className="az-sr">/100</span></span>
          <span className={s.status} data-status={p.status}>{p.statusLabel}</span>
        </span>
      </div>
      {p.reasons.length ? (
        <ul className={s.reasons}>
          {p.reasons.map((r, i) => (
            <li key={i} className={s.reason} style={{ animationDelay: `${120 + i * 70}ms` }}>
              <span className={s.mark} data-status={r.status === 'good' ? 'good' : 'caution'} aria-hidden="true">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d={r.status === 'good' ? CHECK : CAUTION} /></svg>
              </span>
              <span>{r.text}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <button type="button" className={s.add} data-testid="add-to-calendar" data-added={added || undefined}
        onClick={() => { p.onAdd(); setAdded(true); }}>
        <svg key={added ? 'a' : 'b'} className={added ? s.pop : undefined} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d={added ? CHECK : CALENDAR} /></svg>
        <span aria-live="polite">{added ? p.addedLabel : p.addLabel}</span>
      </button>
      {p.keep}
      <div className={s.links}>
        <button type="button" className={s.link} onClick={p.onWhy}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M9.6 9.6a2.4 2.4 0 1 1 3.4 2.2c-.6.3-1 .8-1 1.5v.5" /><path d="M12 16.6h.01" /></svg>
          {p.whyLabel}
        </button>
        {p.moreHref && p.moreLabel ? (
          <a className={s.link} href={p.moreHref}>
            {p.moreLabel}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5" /></svg>
          </a>
        ) : null}
      </div>
    </section>
  );
}

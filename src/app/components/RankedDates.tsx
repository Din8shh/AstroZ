// Design 2.0 ranked list (design/handoff-2/Muhurtham.dc.html): every date found, best first, with its window and
// a score bar. Tapping a row picks that date in the calendar and the detail card.
import { useState } from 'react';
import s from './RankedDates.module.css';

export type RankedRow = { date: string; title: string; window: string; score: number };

type Props = {
  title: string;
  sub: string;
  rows: RankedRow[];
  selected: string | null;
  onPick: (date: string) => void;
  /** "Show {n} more dates" for the next page. */
  moreLabel: (n: number) => string;
  page?: number;
};

export function RankedDates({ title, sub, rows, selected, onPick, moreLabel, page = 10 }: Props) {
  const [count, setCount] = useState(page);
  const more = Math.min(page, rows.length - count);
  return (
    <section className={s.section} aria-labelledby="mh-ranked">
      <h2 className={s.title} id="mh-ranked">{title}</h2>
      <p className={s.sub}>{sub}</p>
      <ol className={s.list}>
        {rows.slice(0, count).map((r, i) => (
          <li key={r.date}>
            <button type="button" className={s.row} data-testid="mh-ranked-row" data-date={r.date} data-score={r.score} aria-pressed={r.date === selected} onClick={() => onPick(r.date)}>
              <span className={s.rank}>{i + 1}</span>
              <span className={s.text}><span className={s.date}>{r.title}</span><span className={s.win}>{r.window}</span></span>
              <span className={s.scoreCell}>
                <span className={s.bar} aria-hidden="true"><span style={{ width: `${Math.max(0, Math.min(100, r.score))}%` }} /></span>
                <span className={s.score}>{r.score}<span className="az-sr">/100</span></span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      {more > 0 ? (
        <button type="button" className={s.more} onClick={() => setCount((c) => c + page)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M5.5 9.5 12 16l6.5-6.5" /></svg>
          {moreLabel(more)}
        </button>
      ) : null}
    </section>
  );
}

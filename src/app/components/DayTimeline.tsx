// Design 2.0 "Through the day" (design/handoff-2/Main.dc.html): sunrise, every period in start order, sunset,
// the night periods and the next sunrise, on one rail. Rows before t are dimmed; every period row that contains t is
// tinted and tagged Now (the board's isNow), while the wheel's pill keeps the avoid-beats-good verdict. Tapping a row moves the wheel there. This is the text-first, accessible version of the wheel.
import { hm } from '../dayWheel';
import s from './DayTimeline.module.css';

export type TimelineRow = {
  id: string;
  start: number;
  /** Minutes; marks (sunrise, sunset, next sunrise) have end = start + 1. */
  end: number;
  name: string;
  mark?: 'sunrise' | 'sunset' | 'nextSunrise';
  status?: 'good' | 'avoid';
  /** Status chip text (Good / Avoid). */
  chip?: string;
  /** "06:39 – 08:02", with " · before dawn" after midnight. */
  range?: string;
};

type Props = {
  rows: TimelineRow[];
  t: number;
  nowTag: string;
  onPick: (row: TimelineRow) => void;
};

export function DayTimeline({ rows, t, nowTag, onPick }: Props) {
  return (
    <ol className={s.list}>
      {rows.map((r) => {
        const tm = Math.floor(t);
        const on = !r.mark && tm >= r.start && tm < r.end; // marks (sunrise, sunset) are never tagged, as on the board
        const past = !on && (r.mark ? r.start : r.end) <= t;
        const kind = r.mark ? 'mark' : r.status;
        return (
          <li key={r.id} className={s.item}>
            <button type="button" className={s.row} data-testid="timeline-row" data-kind={kind} data-current={on ? 'true' : undefined}
              data-past={past || undefined} onClick={() => onPick(r)}>
              <span className={`${s.time} az-times`}>{hm(r.start)}</span>
              <span className={s.dotCell} aria-hidden="true"><span className={s.dot} /></span>
              <span className={s.text}>
                <span className={s.name}>{r.name}</span>
                {r.range ? <span className={`${s.range} az-times`}>{r.range}</span> : null}
              </span>
              {on ? <span className={s.now}>{nowTag}</span> : null}
              {r.chip ? <span className={s.chip}>{r.chip}</span> : null}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

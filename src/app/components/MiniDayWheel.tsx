// Design 2.0 mini day wheel (design/handoff-2/Muhurtham.dc.html, detail card): the day above a dashed horizon,
// the night below, and one muhurtham window as a gold arc with a dot where it starts. Same ang() as Today's
// wheel, so a midday window sits at the top and a window before dawn at the lower left.
import type { CSSProperties } from 'react';
import type { MuhurthamWindowView } from '../../engine/api';
import { arcPath } from '../dayWheel';
import { MINI, MINI_C, miniArc, windowSpan } from '../muhurthamCalendar';
import s from './MiniDayWheel.module.css';

/** A day period to show inside the ring (detail screen): minutes on the window's panchangam day. */
export type MiniPeriod = { start: number; end: number; status: 'good' | 'avoid' };

type Props = {
  w: MuhurthamWindowView;
  /** Accessible name, e.g. "12:08 – 12:53". */
  label: string;
  size?: number;
  /** dark = on the dark detail card (the board); light = on paper. */
  tone?: 'dark' | 'light';
  periods?: MiniPeriod[];
};

export function MiniDayWheel({ w, label, size = MINI, tone = 'dark', periods = [] }: Props) {
  const arc = miniArc(w);
  const { sun } = windowSpan(w);
  const [x, y] = arc.start;
  return (
    <svg className={s.wheel} data-tone={tone} width={size} height={size} viewBox={`0 0 ${MINI} ${MINI}`} role="img" aria-label={label}>
      <path d="M8 43A35 35 0 0 1 78 43" className={s.day} />
      <path d="M78 43A35 35 0 0 1 8 43" className={s.night} />
      {periods.map((p, i) => (
        <path key={i} d={arcPath(p.start, Math.max(p.end, p.start + 1), 26, sun, MINI_C).d} className={p.status === 'good' ? s.good : s.avoid} />
      ))}
      <path d={arc.d} className={s.win} style={{ '--len': arc.len } as CSSProperties} />
      <line x1="2" y1="43" x2="84" y2="43" className={s.horizon} />
      <circle cx={x} cy={y} r="5" className={s.dot} />
      <circle cx={x} cy={y} r="5" className={s.halo} />
    </svg>
  );
}

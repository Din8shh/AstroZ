// A birth time on the horizon (Design 3.0, step 4): the day above, the night below, and the sun riding between that
// date's own sunrise and sunset (engine). Drag the sun or use the arrow keys; typing a time makes it glide there.
import { useId, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { ang, hm, pt, type SunMinutes } from '../dayWheel';
import { useT } from '../i18n';
import s from './SunArc.module.css';

const R = 126, C = 195, CY = 196, DAY = 1440;
/** Dragging says "around then", so it lands on five minutes; typing gives the exact minute. */
const SNAP = 5;

/** Where a clock time of the birth date sits: after midnight and before sunrise it belongs to the night arc. */
const angleOf = (t: number, sun: SunMinutes) => ang(t < sun.sr ? Math.min(t + DAY, sun.nsr) : t, sun);
const at = (a: number, r: number): [number, number] => { const [x, y] = pt(a, r, 0); return [C + x, CY + y]; };

type Props = {
  sun: SunMinutes;
  /** Minutes from midnight; null while no time is given (the sun rests below the horizon). */
  time: number | null;
  /** The reader does not know the time: every hour of the day at once, dimly. */
  unknown?: boolean;
  label: string;
  /** The time in words, for screen readers. */
  valueText: string;
  onChange: (t: number, dragging: boolean) => void;
};

export function SunArc({ sun, time, unknown = false, label, valueText, onChange }: Props) {
  const t = useT();
  const glow = useId();
  const svg = useRef<SVGSVGElement>(null);
  const turn = useRef<number | null>(null);
  const shown = time ?? 1300;
  // The sun turns the short way round: keep the turn continuous instead of jumping from 180 to -180.
  const want = -angleOf(shown, sun);
  const near = turn.current === null ? want : want + 360 * Math.round((turn.current - want) / 360);
  turn.current = near;
  const drag = useRef(false);

  const timeUnder = (e: PointerEvent) => {
    const box = svg.current!.getBoundingClientRect();
    const a = (Math.atan2(box.top + CY - e.clientY, e.clientX - (box.left + box.width / 2)) * 180) / Math.PI;
    const m = a >= 0 ? sun.sr + ((180 - a) / 180) * (sun.ss - sun.sr) : sun.ss + (-a / 180) * (sun.nsr - sun.ss);
    return ((Math.round(m / SNAP) * SNAP) + DAY) % DAY;
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 30, PageDown: -30 }[e.key];
    if (!by) return;
    e.preventDefault();
    onChange((shown + by + DAY) % DAY, false);
  };
  const orb = (x: number, y: number, r: number, cls?: string) => (
    <g className={cls} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      <circle className={cls ? undefined : s.glow} r={r * 2.6} fill={`url(#${glow})`} /><circle r={r} className={s.sun} />
    </g>
  );
  const ghosts = Array.from({ length: 9 }, (_, i) => at(180 - i * 22.5, R));

  return (
    <div className={s.arc}>
      <svg ref={svg} className={s.svg} width="390" height="330" viewBox="0 0 390 330">
        <defs><radialGradient id={glow}><stop offset="0" stopColor="#FFE08A" stopOpacity=".95" /><stop offset="1" stopColor="#FFB547" stopOpacity="0" /></radialGradient></defs>
        <g aria-hidden="true">
          <path className={s.day} d={`M${C - R} ${CY}A${R} ${R} 0 0 1 ${C + R} ${CY}`} />
          {unknown ? null : <path className={s.dark} d={`M${C - R} ${CY}A${R} ${R} 0 0 0 ${C + R} ${CY}`} />}
          <line className={s.ground} x1="-200" x2="590" y1={CY} y2={CY} />
          {Array.from({ length: 24 }, (_, h) => h * 60).filter((m) => !unknown || (m >= sun.sr && m <= sun.ss)).map((m) => {
            const a = angleOf(m, sun), big = m % 360 === 0, [x1, y1] = at(a, R - (big ? 14 : 9)), [x2, y2] = at(a, R - 4);
            return <line key={m} className={big ? s.quarter : s.hour} x1={x1.toFixed(1)} y1={y1.toFixed(1)} x2={x2.toFixed(1)} y2={y2.toFixed(1)} />;
          })}
          {unknown ? ghosts.map(([x, y], i) => <g key={i}>{orb(x, y, 9, s.ghost)}</g>) : null}
        </g>
        {unknown ? null : (
          <g className={s.rider} data-drag={drag.current || undefined} style={{ transform: `rotate(${near.toFixed(2)}deg)` }} role="slider" tabIndex={0}
            aria-label={label} aria-valuemin={0} aria-valuemax={DAY - 1} aria-valuenow={shown} aria-valuetext={time === null ? t('ask.time.empty') : valueText}
            data-testid="ask-sun" onKeyDown={onKeyDown}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = true; }}
            onPointerMove={(e) => { if (drag.current) onChange(timeUnder(e), true); }}
            onPointerUp={() => { drag.current = false; if (time !== null) onChange(time, false); }}
            onPointerCancel={() => { drag.current = false; }}>
            <circle cx={C + R} cy={CY} r="30" fill="transparent" />
            <circle className={s.ring} cx={C + R} cy={CY} r="23" />
            {orb(C + R, CY, 15)}
          </g>
        )}
      </svg>
      <span className={s.rise}>{hm(sun.sr)}</span>
      <span className={s.set}>{hm(sun.ss)}</span>
    </div>
  );
}

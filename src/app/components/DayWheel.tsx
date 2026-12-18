// Design 2.0 day wheel (design/handoff-2/Main.dc.html, handover section 5). The panchangam day as a dial: the
// sun rides the upper half from sunrise (left) to sunset (right), the moon the lower half until the next sunrise.
// Avoid periods are hatched red arcs, good windows glow green; the frosted centre plate answers "is this a good
// time?". The whole dial is a slider: drag anywhere, or use the keyboard. Pure layout: times arrive as minutes.
import { useEffect, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { ang, arcPath, hm, moonPath, pt, timeAt, CENTRE, WHEEL, type SunMinutes } from '../dayWheel';
import type { SkyTone } from '../sky';
import s from './DayWheel.module.css';

export type WheelArc = { start: number; end: number; status: 'good' | 'avoid' };
export type WheelVerdict = 'avoid' | 'good' | 'clear';

type Props = {
  sun: SunMinutes;
  /** The time the clock, the arcs and the slider read. */
  t: number;
  /**
   * Given only during the load intro: where the sun or moon and the elapsed arc are drawn while they sweep up from
   * sunrise. The clock and the verdict stay on t. The wheel carries data-intro while it is set.
   */
  bead?: number | undefined;
  arcs: WheelArc[];
  tone: SkyTone;
  /** Tithi number (1 to 30) running at t, for the moon's phase. */
  tithi: number;
  /** Now or At. */
  label: string;
  verdict: WheelVerdict;
  /** Changes whenever the verdict's period changes, so the pill flips. */
  verdictKey: string;
  statusName: string;
  sub: string;
  ariaLabel: string;
  valueText: string;
  dragging: boolean;
  onScrub: (t: number) => void;
  onDragging: (on: boolean) => void;
  onKey: (key: string) => boolean;
  /**
   * The day is still calculating. The frame and the clock (device time in the home city) are drawn at once, at
   * their final size, so the first paint already shows the screen's largest text; the ticks, sun or moon, arcs
   * and verdict fade in when the day arrives. Not a slider until then.
   */
  pending?: boolean;
};

const R = 140;
const CLOCK_FONT = "54px 'AstroZ Clock'";

/**
 * True once the clock's font can paint (or after 1.5 s, or where the font API is missing). Until then the clock is
 * kept invisible, like font-display: block for this one line: its first paint is then at its final size, so it is
 * the page's largest text from that paint on, and the engine's later updates do not count as a new, larger paint.
 */
function useClockFont(): boolean {
  const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
  const [ready, setReady] = useState(() => !fonts || fonts.check(CLOCK_FONT));
  useEffect(() => {
    if (ready || !fonts) return;
    let live = true;
    const done = () => { if (live) setReady(true); };
    const timer = setTimeout(done, 1500);
    fonts.load(CLOCK_FONT).then(done, done);
    return () => { live = false; clearTimeout(timer); };
  }, [ready, fonts]);
  return ready;
}

export function DayWheel(p: Props) {
  const { sun, t, tone } = p;
  const pending = !!p.pending;
  const fontReady = useClockFont();
  const day = arcPath(sun.sr, sun.ss, R, sun);
  const night = arcPath(sun.ss, sun.nsr - 0.5, R, sun);
  const b = p.bead ?? t;
  const elapsed = b > sun.sr + 1 ? arcPath(sun.sr, b, 108, sun).d : '';
  const [bx, by] = pt(ang(b, sun), R);
  const [midX] = pt(ang(1440, sun), R);
  const isDay = b >= sun.sr && b <= sun.ss;

  const ticks: { x1: number; y1: number; x2: number; y2: number; big: boolean }[] = [];
  for (let h = Math.ceil(sun.sr / 60); h * 60 < sun.nsr; h++) {
    const m = h * 60;
    if (m <= sun.sr) continue;
    const a = ang(m, sun);
    const big = h % 6 === 0;
    const [x1, y1] = pt(a, big ? 118 : 122), [x2, y2] = pt(a, 127);
    ticks.push({ x1, y1, x2, y2, big });
  }

  const at = (e: PointerEvent<HTMLDivElement>) => timeAt(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), sun);
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (pending) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault(); // no text selection, no focus steal
    e.currentTarget.setPointerCapture?.(e.pointerId);
    p.onDragging(true);
    p.onScrub(at(e));
  };
  const move = (e: PointerEvent<HTMLDivElement>) => { if (p.dragging) p.onScrub(at(e)); };
  const up = () => { if (p.dragging) p.onDragging(false); };
  const key = (e: KeyboardEvent<HTMLDivElement>) => { if (p.onKey(e.key)) e.preventDefault(); };

  return (
    <div
      className={s.wheel}
      data-tone={tone}
      data-dragging={p.dragging || undefined}
      data-pending={pending || undefined}
      data-intro={p.bead !== undefined || undefined}
      data-testid={pending ? 'day-wheel-pending' : 'day-wheel'}
      {...(pending ? {} : {
        role: 'slider', tabIndex: 0, 'aria-label': p.ariaLabel, 'aria-valuemin': sun.sr, 'aria-valuemax': sun.nsr,
        'aria-valuenow': Math.floor(t), 'aria-valuetext': p.valueText,
      })}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onKeyDown={key}
    >
      <svg className={s.svg} viewBox={`0 0 ${WHEEL} ${WHEEL}`} aria-hidden="true">
        <defs>
          <radialGradient id="az-sun-glow"><stop offset="0" stopColor="#FFE08A" stopOpacity=".95" /><stop offset="1" stopColor="#FFB547" stopOpacity="0" /></radialGradient>
          <radialGradient id="az-moon-glow"><stop offset="0" stopColor="#E8E4FF" stopOpacity=".7" /><stop offset="1" stopColor="#9C8CFF" stopOpacity="0" /></radialGradient>
          <filter id="az-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" /></filter>
        </defs>
        <line className={s.horizon} x1={-16} y1={CENTRE} x2={WHEEL + 16} y2={CENTRE} />
        <path className={`${s.track} ${s.trackDay}`} d={day.d} style={{ '--len': 440 } as CSSProperties} />
        <path className={`${s.track} ${s.trackNight}`} d={night.d} style={{ '--len': 440, animationDelay: '200ms' } as CSSProperties} />
        {pending ? null : (
          <g className={s.late}>
            {ticks.map((k, i) => (
              <line key={i} className={s.tick} x1={k.x1.toFixed(1)} y1={k.y1.toFixed(1)} x2={k.x2.toFixed(1)} y2={k.y2.toFixed(1)} strokeWidth={k.big ? 2 : 1} />
            ))}
            {elapsed ? <path className={s.elapsed} d={elapsed} /> : null}
          </g>
        )}
        {p.arcs.map((a, j) => {
          const g = arcPath(a.start, a.end, R, sun);
          const on = t >= a.start && t < a.end;
          const cls = a.status === 'good' ? s.good : s.avoid;
          const w = on ? 22 : 16;
          return (
            <g key={j} className={cls} data-on={on || undefined}>
              {a.status === 'good' ? <path className={s.glow} d={g.d} strokeWidth={w} filter="url(#az-soft)" /> : null}
              <path className={s.arc} d={g.d} strokeWidth={w} style={{ '--len': g.len, animationDelay: `${600 + j * 90}ms` } as CSSProperties} />
              {a.status === 'avoid' ? <path className={s.hatch} d={g.d} strokeWidth={w} /> : null}
            </g>
          );
        })}
        {pending ? null : (
          <g className={s.late}>
            <text className={s.label} x={-6} y={190} textAnchor="start">{hm(sun.sr)}</text>
            <text className={s.label} x={WHEEL + 6} y={190} textAnchor="end">{hm(sun.ss)}</text>
            <text className={`${s.label} ${s.small}`} x={CENTRE} y={-2} textAnchor="middle">12:00</text>
            <text className={`${s.label} ${s.small}`} x={midX.toFixed(1)} y={337} textAnchor="middle">00:00</text>
          </g>
        )}
        {pending ? null : <g className={s.late}><g transform={`translate(${bx.toFixed(1)} ${by.toFixed(1)})`}>
          <circle className={s.halo} r={16} />
          {isDay ? (
            <g>
              <circle className={s.beadGlow} r={30} fill="url(#az-sun-glow)" />
              <g className={s.rays}>
                <path d="M0 -24V-19M0 24V19M-24 0H-19M24 0H19M-17 -17L-13.5 -13.5M17 17L13.5 13.5M-17 17L-13.5 13.5M17 -17L13.5 -13.5" stroke="#FFC23D" strokeWidth={2.4} strokeLinecap="round" />
              </g>
              <circle r={12} fill="#FFB020" stroke="#FFF1C2" strokeWidth={2} />
            </g>
          ) : (
            <g>
              <circle className={s.beadGlow} r={30} fill="url(#az-moon-glow)" />
              <circle r={13} fill="var(--az-moon-disc)" stroke="var(--az-moon-rim)" strokeWidth={1} />
              <path d={moonPath(p.tithi, 13)} fill="#FFF6DD" />
            </g>
          )}
        </g></g>}
      </svg>
      <div className={s.plate}>
        <span className={s.now} data-testid="day-wheel-label">{p.label}</span>
        <span className={s.clock} data-testid="day-wheel-clock" style={fontReady ? undefined : { visibility: 'hidden' }}>{hm(t)}</span>
        {pending ? <span className={`${s.pill} ${s.pillPending}`} aria-hidden="true" /> : (
          <span key={p.verdictKey} className={`${s.pill} ${s[p.verdict]}`} data-testid="day-wheel-status">
            <span className={s.dot} aria-hidden="true" />{p.statusName}
          </span>
        )}
        <span className={s.sub} data-testid="day-wheel-sub" {...(pending ? { role: 'status' } : {})}>{p.sub}</span>
      </div>
    </div>
  );
}

/** The verdict pill on its own (compact header). */
export function VerdictPill({ verdict, name, tone }: { verdict: WheelVerdict; name: string; tone: SkyTone }) {
  return (
    <span className={`${s.pill} ${s.pillSmall} ${s[verdict]}`} data-tone={tone}>
      <span className={s.dot} aria-hidden="true" />{name}
    </span>
  );
}

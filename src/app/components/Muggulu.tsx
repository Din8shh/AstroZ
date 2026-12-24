import s from './Muggulu.module.css';
import { MUGGU_DOTS, MUGGU_PATHS, MUGGU_SIZE } from '../muggu';

/**
 * The Welcome muggu (Design 2.0): dots pop in, then the rose, the loop ring and the wave border draw
 * themselves, and the kumkum bindu lands last. The whole muggu turns once every 120 s.
 * Remount it (change its key) to draw it again. Decorative: the screen around it carries the words.
 */
/** `size` is any CSS length (default 300 px); the drawing scales to fit. */
export function MugguBloom({ size = MUGGU_SIZE }: { size?: number | string }) {
  const line = (d: string, cls: string, delay: number, dur: number) => (
    <path d={d} pathLength={1000} className={`${s.bloomLine} ${cls}`} style={{ animationDelay: `${delay}ms`, animationDuration: `${dur}ms` }} />
  );
  return (
    <span className={s.bloom} style={{ width: size, height: size }} aria-hidden="true">
      <span className={s.bloomGlow} />
      <svg viewBox={`0 0 ${MUGGU_SIZE} ${MUGGU_SIZE}`} width="100%" height="100%" className={s.bloomSvg}>
        <g className={s.bloomSpin}>
          {line(MUGGU_PATHS.wave, s.wave!, 1500, 2200)}
          {line(MUGGU_PATHS.ring, s.ring!, 900, 2600)}
          {line(MUGGU_PATHS.rose, s.rose!, 500, 2200)}
          {MUGGU_DOTS.map((p, i) => (
            <circle key={i} cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r={p.r} className={`${s.pop} ${s[p.tone]}`} style={{ animationDelay: `${p.delay}ms` }} />
          ))}
        </g>
        <circle cx={MUGGU_SIZE / 2} cy={MUGGU_SIZE / 2} r={9} className={`${s.pop} ${s.kumkum}`} style={{ animationDelay: '3100ms' }} />
        <circle cx={MUGGU_SIZE / 2} cy={MUGGU_SIZE / 2} r={9} className={s.halo} />
      </svg>
    </span>
  );
}

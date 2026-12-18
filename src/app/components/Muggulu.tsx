import s from './Muggulu.module.css';
import { MUGGU_DOTS, MUGGU_PATHS, MUGGU_SIZE } from '../muggu';

const LOOP = 'M12 1.5C16 1.5 16 8 20 8S22.5 12 22.5 12 20 16 16 16 16 22.5 12 22.5 8 16 4 16 1.5 12 1.5 12 4 8 8 8 8 1.5 12 1.5Z';
const RING = 'M8 4A4 4 0 0 1 16 4 4 4 0 0 1 20 8 4 4 0 0 1 20 16 4 4 0 0 1 16 20 4 4 0 0 1 8 20 4 4 0 0 1 4 16 4 4 0 0 1 4 8 4 4 0 0 1 8 4Z';

/** Muggulu ornament; with `label` it is a drawing loader announced as a status. */
export function Muggulu({ size = 64, label }: { size?: number; label?: string }) {
  const drawing = label !== undefined;
  return (
    <span className={drawing ? `${s.mug} ${s.drawing}` : s.mug} role={drawing ? 'status' : undefined} aria-label={label} aria-hidden={drawing ? undefined : true} style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none">
        <path d={RING} className={s.line} pathLength={100} />
        <path d={LOOP} className={`${s.line} ${s.line2}`} pathLength={100} />
        {[4, 12, 20].flatMap((y) => [4, 12, 20].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r={0.9} className={s.dot} />))}
      </svg>
    </span>
  );
}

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

// Design 2.0 anga tile (design/handoff-2/Main.dc.html): one of tithi, nakshatram, yogam, karanam as it stands at
// the wheel's time t. The name flips when t crosses into the next anga; a bar shows how much of it has passed.
// Pure layout: the screen passes names and display strings; the glyph only depends on the kind.
import type { CSSProperties } from 'react';
import { moonPath } from '../dayWheel';
import s from './AngaTile.module.css';

export type AngaKind = 'tithi' | 'nakshatra' | 'yoga' | 'karana';

type Props = {
  kind: AngaKind;
  label: string;
  name: string;
  /** Index of the anga within the day: a change replays the name flip. */
  index: number;
  /** "until 15:30", "from 13:21" or "all day, until …". */
  when: string;
  /** "then Uttara Bhadra", "began before sunrise", or empty. */
  next: string;
  /** 0..1 of the anga passed at t. */
  progress: number;
  /** Tithi number for the moon glyph. */
  tithi?: number;
  /** Entrance delay, ms. */
  delay: number;
};

export function AngaTile({ kind, label, name, index, when, next, progress, tithi, delay }: Props) {
  return (
    <div className={s.tile} data-land data-testid="anga-tile" data-anga={kind} style={{ animationDelay: `${delay}ms` }}>
      <div className={s.head}>
        <span className={s.label}>{label}</span>
        <Glyph kind={kind} index={index} tithi={tithi ?? 1} />
      </div>
      <span key={index} className={`${s.name} ${index % 2 ? s.flipB : s.flipA}`}>{name}</span>
      <span className={s.when}>{when}</span>
      <span className={s.next}>{next}</span>
      <span className={s.bar} aria-hidden="true">
        <span className={s.fill} style={{ transform: `scaleX(${Math.max(0.02, progress).toFixed(3)})` }} />
      </span>
    </div>
  );
}

function Glyph({ kind, index, tithi }: { kind: AngaKind; index: number; tithi: number }) {
  return (
    <svg className={s.glyph} width="38" height="38" viewBox="-19 -19 38 38" aria-hidden="true">
      {kind === 'tithi' ? (
        <g>
          <circle r={15} fill="var(--az-moon-disc)" />
          <path d={moonPath(tithi, 15)} fill="#FFE7A3" />
          <circle r={15} fill="none" stroke="#B8860B" strokeOpacity=".35" />
        </g>
      ) : null}
      {kind === 'nakshatra' ? <Asterism second={index % 2 === 1} /> : null}
      {kind === 'yoga' ? (
        <g className={s.spin} style={{ '--spd': '24s' } as CSSProperties}>
          <circle cx={-5} r={10} fill="#FFB020" fillOpacity=".85" />
          <circle cx={5} r={10} fill="var(--az-person-2)" fillOpacity=".55" />
        </g>
      ) : null}
      {kind === 'karana' ? (
        <g>
          <circle r={14} fill="none" stroke="#D9C6A8" strokeWidth={2} />
          <path className={s.spin} style={{ '--spd': '30s' } as CSSProperties} d="M0 -14A14 14 0 0 1 0 14Z" fill="#E5484D" fillOpacity=".85" />
        </g>
      ) : null}
    </svg>
  );
}

/** Two pairs of stars: the bright pair is the running nakshatra's (they swap when it changes). */
function Asterism({ second }: { second: boolean }) {
  const bright = '#B8860B', dim = '#E3D3BA';
  const a = second ? dim : bright, b = second ? bright : dim;
  const ra = second ? 1.8 : 3, rb = second ? 3 : 1.8;
  return (
    <g>
      <path d="M-11 -9L9 -11L11 9L-9 11Z" fill="none" stroke="#D9C6A8" strokeDasharray="2 3" />
      <path key={String(second)} className={s.draw} d={second ? 'M11 9L-9 11' : 'M-11 -9L9 -11'} stroke="#B8860B" strokeWidth={1.6} style={{ '--len': 30 } as CSSProperties} />
      <circle className={s.twinkle} cx={-11} cy={-9} r={ra} fill={a} style={{ animationDuration: '2.6s' }} />
      <circle className={s.twinkle} cx={9} cy={-11} r={ra} fill={a} style={{ animationDuration: '3.4s', animationDelay: '.4s' }} />
      <circle className={s.twinkle} cx={11} cy={9} r={rb} fill={b} style={{ animationDuration: '3s', animationDelay: '.8s' }} />
      <circle className={s.twinkle} cx={-9} cy={11} r={rb} fill={b} style={{ animationDuration: '2.8s', animationDelay: '1.2s' }} />
    </g>
  );
}

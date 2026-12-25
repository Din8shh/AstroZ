// The road (Design 3.0, boards Guru-*, Shani-*): the time around now, drawn by hand from left to right in the sky of an
// answer. A stretch that is with the person is a solid gold line, time between is dotted, the part of Elinati Shani
// already walked is cream. The bead is now. It draws itself once; dates and words come from the screen.
import s from './Road.module.css';

/** The hand-drawn line, in the drawing's 390 px width. */
const y = (x: number) => 46 + 15 * Math.sin(x / 61 + 0.4) * (0.8 + 0.2 * Math.sin(x / 170 + 1)) + 5 * Math.sin(x / 131 + 2);
const line = (a: number, b: number) => {
  const pts: string[] = [];
  for (let x = a; x < b; x += 6) pts.push(`${x.toFixed(1)} ${y(x).toFixed(1)}`);
  pts.push(`${b.toFixed(1)} ${y(b).toFixed(1)}`);
  return `M${pts.join('L')}`;
};
const WHOLE = line(-8, 398);
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);

export type RoadTag = { at: string; text: string };
type Props = {
  /** First and last date of the drawing, YYYY-MM-DD. */
  from: string;
  to: string;
  now: string;
  /** Solid gold stretches. */
  lit?: { start: string; end: string }[];
  /** Walked since this date, up to now. */
  walked?: string | undefined;
  beads?: string[];
  tag?: RoadTag | undefined;
  hereLabel: string;
  /** What the drawing says, for a reader who cannot see it. */
  label: string;
  /** A small diya at now: only where there is something to be glad of. */
  diya?: boolean;
  /** The bead rests: Elinati Shani never pulses. */
  calm?: boolean;
  /** Draw the lines in, once. */
  draw?: boolean;
  /** Letters are about this wide at the text's size, to keep a label inside the drawing. */
  wide?: boolean;
};

export function Road({ from, to, now, lit = [], walked, beads = [], tag, hereLabel, label, diya, calm, draw, wide }: Props) {
  const at = (d: string) => 22 + (346 * (ms(d) - ms(from))) / (ms(to) - ms(from));
  const x = at(now);
  // A date right above the bead makes room for its glow.
  const words = (px: number, text: string, up: boolean) => {
    const half = (text.length * (wide ? 9 : 7.4)) / 2 + 6;
    return <text className={s.tag} x={Math.max(half, Math.min(390 - half, px)).toFixed(1)} y={(up ? y(px) - (Math.abs(px - x) < 40 ? 23 : 18) : y(px) + 31).toFixed(1)} textAnchor="middle">{text}</text>;
  };
  const drawn = draw ? s.draw : undefined;
  return (
    <svg className={s.road} viewBox="0 0 390 96" role="img" aria-label={label} data-testid="road">
      <path d={WHOLE} className={s.bed} />
      <path d={WHOLE} className={s.between} />
      {lit.map((r) => <path key={r.start} pathLength={1} className={`${s.lit} ${drawn ?? ''}`} d={line(Math.max(-8, at(r.start)), Math.min(398, at(r.end)))} />)}
      {walked ? <path pathLength={1} className={`${s.walked} ${drawn ?? ''}`} d={line(at(walked), x)} /> : null}
      {beads.map((d) => <circle key={d} className={s.bead} data-passed={d < now || undefined} cx={at(d).toFixed(1)} cy={y(at(d)).toFixed(1)} r="5" />)}
      {diya ? (
        <g transform={`translate(${x.toFixed(1)} ${(y(x) - 27).toFixed(1)})`} data-diya>
          <circle className={draw ? `${s.glow} ${s.light}` : s.glow} r="15" cy="-4" />
          <path className={draw ? `${s.flame} ${s.catch}` : s.flame} d="M0-15c4 6 5.5 9 0 14-5.5-5-4-8 0-14Z" />
          <path d="M-11 1h22c-1 6-5.5 8-11 8s-10-2-11-8Z" fill="#d9824a" />
        </g>
      ) : null}
      <g transform={`translate(${x.toFixed(1)} ${y(x).toFixed(1)})`}>
        <circle className={calm ? s.halo : `${s.halo} ${s.pulse}`} r="17" />
        <circle className={s.here} r="8.5" />
        <circle className={s.dot} r="3.2" />
      </g>
      {words(x, hereLabel, false)}
      {tag ? words(at(tag.at), tag.text, true) : null}
    </svg>
  );
}

/** The empty road, while the dates are worked out or nobody has been named. */
export function RoadBed({ bead }: { bead?: boolean }) {
  return (
    <svg className={s.road} viewBox="0 0 390 96" aria-hidden="true">
      <path d={WHOLE} className={s.bed} />
      <path d={WHOLE} className={s.between} />
      {bead ? <g transform={`translate(60 ${y(60).toFixed(1)})`}><circle className={s.halo} r="17" /><circle className={s.here} r="8.5" /><circle className={s.dot} r="3.2" /></g> : null}
    </svg>
  );
}

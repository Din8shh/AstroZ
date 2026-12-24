// Design 2.0 living sky (design/handoff-2/Main.dc.html): the gradient of the chosen time, twinkling stars at
// night, a shooting star now and then, and a gopuram-and-palm skyline. Decorative only (aria-hidden); the
// data-tone attribute tells tests and styles whether text on it is ink (light) or starlight (dark).
import { forwardRef, useMemo } from 'react';
import { skyBackground, type Sky } from '../sky';
import s from './SkyBackdrop.module.css';

type Star = { x: number; y: number; r: number; d: number; tw: number };

/** The board's star field: 46 stars from a fixed seed, so every visit shows the same sky. */
function makeStars(): Star[] {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  return Array.from({ length: 46 }, () => ({ x: rnd() * 390, y: rnd() * 520, r: 0.5 + rnd() * 1.3, d: Math.round(rnd() * 3000), tw: 2.2 + rnd() * 3 }));
}

type Props = { sky: Sky };

/** Fixed behind the screen; the star layer is a separate element so scroll can drift it by transform alone. */
export const SkyBackdrop = forwardRef<SVGSVGElement, Props>(function SkyBackdrop({ sky }, starsRef) {
  const stars = useMemo(makeStars, []);
  return (
    <div className={s.sky} aria-hidden="true" data-testid="sky" data-tone={sky.tone} style={{ background: skyBackground(sky) }}>
      <svg ref={starsRef} className={s.stars} viewBox="0 0 390 560" preserveAspectRatio="xMidYMin slice" style={{ opacity: sky.stars }}>
        {stars.map((st, i) => (
          <circle key={i} cx={st.x.toFixed(1)} cy={st.y.toFixed(1)} r={st.r.toFixed(2)} className={s.star}
            style={{ animationDelay: `${st.d}ms`, animationDuration: `${st.tw.toFixed(2)}s` }} />
        ))}
      </svg>
      {sky.stars === 1 ? <div className={s.shoot} /> : null}
    </div>
  );
});

const LAND = (
  <>
    <path d="M0 64V52c10-1 18-6 26-6s14 5 22 6l4-14 4 14c8 0 12-3 20-3 6 0 10 2 14 3V64Z" />
    <path d="M34 50c-1-12 2-22 6-30M40 20c-8-4-16-2-20 2 6-1 12 0 20-2Zm0 0c6-6 14-7 20-4-7 0-13 2-20 4Zm0 0c4-7 2-13-2-16 1 6 0 11 2 16Zm0 0c8-1 14 3 16 8-5-4-11-6-16-8Z" />
    <rect x="38.5" y="20" width="3" height="34" />
    <path d="M268 64V44h70v20Zm6-20V34h58v10Zm6-10V25h46v9Zm6-9v-8h34v8Zm4-8c0-6 6-10 13-10s13 4 13 10Zm11-10V3h4v4Zm-12 4h2v-4h-2Zm24 0h2v-4h-2Z" />
    <path d="M190 64V50l18-10 18 10v14Zm150 0V54h20l8-6 8 6h14v10Z" />
    <path d="M118 64c-1-14 3-26 8-34M126 30c-9-3-17 0-21 5 7-2 13-2 21-5Zm0 0c7-5 15-5 20-1-7-1-13 0-20 1Zm0 0c6 0 11 5 12 10-4-5-8-7-12-10Z" />
    <rect x="124.5" y="30" width="3" height="34" />
  </>
);

/** Palms, a gopuram and village roofs along the bottom of the sky, tinted for the sky's tone. */
export function Skyline({ tone }: { tone: Sky['tone'] }) {
  return <svg className={s.skyline} data-tone={tone} viewBox="0 0 390 64" preserveAspectRatio="xMidYMax meet" aria-hidden="true">{LAND}</svg>;
}

/** The same land as a silhouette standing on the bottom edge of an asking screen (Design 3.0). */
export function Horizon({ fill, height, bottom = 0 }: { fill: string; height: number; bottom?: number }) {
  return <svg className={s.land} style={{ bottom, height, fill }} viewBox="0 0 390 64" preserveAspectRatio="xMidYMax slice" aria-hidden="true">{LAND}</svg>;
}

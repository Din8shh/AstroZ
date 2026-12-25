// The planning cards of the Ask tab: one link per plan with a living illustration. The drawings are Design 2.0's
// (design/handoff-2/Wishes.dc.html), the sizes Design 3.0's (boards Ask-Planning*), so that everything fits one view.
// The illustrations only use transform and opacity, so Reduce Motion lands them at rest.
import type { CSSProperties, ReactNode } from 'react';
import { ArrowIcon } from './ArrowIcon';
import s from './PlanCard.module.css';

export type PlanId = 'marriage' | 'muhurtham' | 'house';

type Props = {
  plan: PlanId;
  title: string;
  subtitle: string;
  href: string;
  /** Marriage only: the last match ("26/36 Meghana · Kiran"), shown only when there is one. */
  last?: ReactNode;
};

export function PlanCard({ plan, title, subtitle, href, last }: Props) {
  const hero = plan === 'marriage';
  return (
    <a className={hero ? `${s.card} ${s.hero}` : s.card} href={href} data-testid="plan-card" data-plan={plan}>
      {hero ? <Rings /> : <><span className={s.art}><Art plan={plan} /></span><span className={s.arrow} aria-hidden="true"><ArrowIcon size={15} /></span></>}
      <span className={s.text}>
        <span className={s.title}>{title}</span>
        <span className={s.sub}>{subtitle}</span>
      </span>
      {last ? <span className={s.last} data-testid="last-match">{last}</span> : null}
    </a>
  );
}

/** Interlocked rings that sway, a star that pops in, and three sparkles orbiting the rings. */
function Rings() {
  return (
    <svg className={s.rings} width="190" height="182" viewBox="0 0 190 182" aria-hidden="true">
      <circle cx="110" cy="92" r="70" fill="#ffffff" opacity=".06" />
      <g className={s.sway} style={{ transformOrigin: '110px 40px' }}>
        <circle cx="92" cy="96" r="28" fill="none" stroke="#F5C43A" strokeWidth="7" />
        <circle cx="128" cy="96" r="28" fill="none" stroke="#FFD866" strokeWidth="7" />
        <path d="M92 68a28 28 0 0 1 27 20" fill="none" stroke="#F5C43A" strokeWidth="7" />
        <path d="M84 72a24 24 0 0 1 10-4" stroke="#FFF6D0" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <path d="M150 84a22 22 0 0 0-8-10" stroke="#FFF6D0" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <path className={s.pop} d="M110 58l3 6 6 1-5 4 1 7-5-3-5 3 1-7-5-4 6-1Z" fill="#FFF1C2" />
      </g>
      <g className={s.orbit} style={{ '--spd': '7s' } as CSSProperties}><path d="M110 34l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#FFE7A3" /></g>
      <g className={s.orbit} style={{ '--spd': '11s' } as CSSProperties}><circle cx="54" cy="96" r="3" fill="#FFB020" /></g>
      <g className={s.orbit} style={{ '--spd': '9s' } as CSSProperties}><circle cx="160" cy="140" r="2.4" fill="#FFF6E6" /></g>
    </svg>
  );
}

/** The board's thoranam: seven mango leaves along the garland's curve, swaying one after another. */
const LEAVES = [34, 46, 56, 65, 74, 84, 96].map((x, i) => ({ x, y: 42 + Math.round(10 * Math.sin(((x - 26) / 78) * Math.PI) * 0.9), d: i * 180 }));

function Art({ plan }: { plan: Exclude<PlanId, 'marriage'> }) {
  if (plan === 'muhurtham') {
    return (
      <svg width="108" height="83" viewBox="0 0 120 92" aria-hidden="true">
        <defs><radialGradient id="plan-diya-glow"><stop offset="0" stopColor="#FFC94D" stopOpacity=".7" /><stop offset="1" stopColor="#FFC94D" stopOpacity="0" /></radialGradient></defs>
        <circle className={s.glow} cx="60" cy="44" r="36" fill="url(#plan-diya-glow)" />
        <path className={s.flame} d="M60 18c-7 11-10 18-10 23a10 10 0 0 0 20 0c0-5-3-12-10-23Z" fill="#FF9F1C" />
        <path className={s.flame} style={{ animationDuration: '1.1s' }} d="M60 30c-3 5-4 8-4 10a4 4 0 0 0 8 0c0-2-1-5-4-10Z" fill="#FFF3C4" />
        <path d="M30 56h60c-3 14-14 22-30 22S33 70 30 56Z" fill="#C8102E" />
        <path d="M26 55h68" stroke="#B8860B" strokeWidth="4" strokeLinecap="round" />
        <path d="M44 66h32" stroke="#F5C43A" strokeWidth="2" strokeLinecap="round" strokeDasharray="2 5" />
      </svg>
    );
  }
  return (
    <svg width="117" height="83" viewBox="0 0 130 92" aria-hidden="true">
      <path d="M65 8l42 30H23Z" fill="#C8102E" />
      <rect x="30" y="38" width="70" height="48" rx="3" fill="#FFF8EE" stroke="#2E7D32" strokeWidth="2" />
      <rect x="52" y="52" width="26" height="34" fill="#FFC94D" />
      <rect className={s.doorL} x="52" y="52" width="13" height="34" fill="#8E5A2B" />
      <rect className={s.doorR} x="65" y="52" width="13" height="34" fill="#7A4A20" />
      <path d="M59 12a6 6 0 0 1 12 0v4H59Z" fill="#F5C43A" /><circle cx="65" cy="6" r="4" fill="#2E7D32" />
      <path d="M26 42Q65 56 104 42" stroke="#2E7D32" strokeWidth="1.5" fill="none" />
      {LEAVES.map((l) => (
        <g key={l.x} transform={`translate(${l.x} ${l.y})`}>
          <path className={s.leaf} style={{ animationDelay: `${l.d}ms` }} d="M0 0c-4 5-4 11 0 14 4-3 4-9 0-14Z" fill="#2E7D32" />
        </g>
      ))}
    </svg>
  );
}

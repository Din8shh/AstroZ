// Design 2.0 wish card (handover section 5, design/handoff-2/Wishes.dc.html): one link per wish with a living
// illustration. Marriage is the full-width kumkum hero; the other four are two-up pastel cards with an arrow badge.
// The illustrations only use transform and opacity (and one stroke draw), so Reduce Motion lands them at rest.
import type { CSSProperties, ReactNode } from 'react';
import s from './WishCard.module.css';

export type WishId = 'marriage' | 'muhurtham' | 'house' | 'job' | 'income';

type Props = {
  wish: WishId;
  title: string;
  subtitle: string;
  href: string;
  /** Entrance delay: the hero rises at 200 ms, the others at 280 ms plus 80 ms per card (board). */
  delay: number;
  /** Hero only: the last match chip ("26/36 · Meghana · Kiran"), shown only when there is one. */
  badge?: ReactNode;
};

export function WishCard({ wish, title, subtitle, href, delay, badge }: Props) {
  const hero = wish === 'marriage';
  return (
    <a className={[s.card, hero && s.hero, hero && badge && s.withBadge].filter(Boolean).join(' ')} href={href} data-testid="wish-card" data-wish={wish}
      style={{ '--d': `${delay}ms` } as CSSProperties}>
      {hero ? <Rings /> : <span className={s.art}><Art wish={wish} /></span>}
      <span className={s.text}>
        <span className={s.title}>{title}</span>
        <span className={s.sub}>{subtitle}</span>
      </span>
      {hero ? null : (
        <span className={s.arrow} aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M7 17 17 7M9 7h8v8" /></svg>
        </span>
      )}
      {hero && badge ? <span className={s.badge}>{badge}</span> : null}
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

function Art({ wish }: { wish: Exclude<WishId, 'marriage'> }) {
  if (wish === 'muhurtham') {
    return (
      <svg width="120" height="92" viewBox="0 0 120 92" aria-hidden="true">
        <defs><radialGradient id="wish-diya-glow"><stop offset="0" stopColor="#FFC94D" stopOpacity=".7" /><stop offset="1" stopColor="#FFC94D" stopOpacity="0" /></radialGradient></defs>
        <circle className={s.glow} cx="60" cy="44" r="36" fill="url(#wish-diya-glow)" />
        <path className={s.flame} d="M60 18c-7 11-10 18-10 23a10 10 0 0 0 20 0c0-5-3-12-10-23Z" fill="#FF9F1C" />
        <path className={s.flame} style={{ animationDuration: '1.1s' }} d="M60 30c-3 5-4 8-4 10a4 4 0 0 0 8 0c0-2-1-5-4-10Z" fill="#FFF3C4" />
        <path d="M30 56h60c-3 14-14 22-30 22S33 70 30 56Z" fill="#C8102E" />
        <path d="M26 55h68" stroke="#B8860B" strokeWidth="4" strokeLinecap="round" />
        <path d="M44 66h32" stroke="#F5C43A" strokeWidth="2" strokeLinecap="round" strokeDasharray="2 5" />
      </svg>
    );
  }
  if (wish === 'house') {
    return (
      <svg width="130" height="92" viewBox="0 0 130 92" aria-hidden="true">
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
  if (wish === 'job') {
    return (
      <svg width="130" height="92" viewBox="0 0 130 92" aria-hidden="true">
        <circle className={s.glow} cx="98" cy="24" r="12" fill="#F5C43A" />
        <rect className={s.bar} x="22" y="36" width="16" height="50" rx="4" fill="#B6ACFF" />
        <rect className={s.bar} style={{ animationDelay: '200ms' }} x="44" y="26" width="16" height="60" rx="4" fill="#8E7CFF" />
        <rect className={s.bar} style={{ animationDelay: '400ms' }} x="66" y="44" width="16" height="42" rx="4" fill="#B6ACFF" />
        <rect className={s.bar} style={{ animationDelay: '600ms' }} x="88" y="16" width="16" height="70" rx="4" fill="#6C5CE7" />
        <path className={s.line} d="M18 70 52 46l20 12 40-36" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width="130" height="92" viewBox="0 0 130 92" aria-hidden="true">
      <ellipse cx="65" cy="80" rx="34" ry="6" fill="#E9C9A3" opacity=".6" />
      <g className={s.coin}><ellipse cx="65" cy="72" rx="26" ry="8" fill="#B8860B" /><ellipse cx="65" cy="68" rx="26" ry="8" fill="#F5C43A" /></g>
      <g className={s.coin} style={{ animationDelay: '400ms' }}><ellipse cx="65" cy="58" rx="26" ry="8" fill="#B8860B" /><ellipse cx="65" cy="54" rx="26" ry="8" fill="#FFD866" /></g>
      <g className={s.coin} style={{ animationDelay: '800ms' }}>
        <ellipse cx="65" cy="44" rx="26" ry="8" fill="#B8860B" /><ellipse cx="65" cy="40" rx="26" ry="8" fill="#F5C43A" />
        <path d="M58 40h14M60 37h10" stroke="#B8860B" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    </svg>
  );
}

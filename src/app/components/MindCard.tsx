// What weighs on a person, as four quiet questions (Design 3.0, boards Ask-Mind*). One paper colour, line drawings of
// one weight, ink only: no card looks better or worse than another, and none of them answers.
import type { ReactNode } from 'react';
import { ArrowIcon } from './ArrowIcon';
import s from './MindCard.module.css';

export type MindId = 'guru' | 'shani' | 'job' | 'money';

const ART: Record<MindId, ReactNode> = {
  guru: <><circle cx="24" cy="24" r="14.5" /><path d="M10.2 19.5c8 2.6 19.6 2.6 27.6 0M9.7 26.5c8.4 3 20.2 3 28.6 0M13.6 34c6.2 1.9 14.6 1.9 20.8 0M41 6.500v5M38.5 9h5" /></>,
  shani: <><circle cx="24" cy="24" r="10" /><path d="M14.8 28.2C8.6 31.6 4.6 34.6 5.5 36.200c1.2 2 11-1.6 21.9-8s18.8-13 17.6-15c-.9-1.6-5.7-.4-12 2.4" /></>,
  job: <><path d="M6 38.500h9.500v-8H24v-8h8.500v-8H42" /><path d="M36.5 9.5 42 14.500l-5.5 5" /><path d="M6 43h36" strokeDasharray="1 4.5" /></>,
  money: <path d="M15 15.500c-6.5 4.3-9.5 10-9.5 15 0 7.5 7.5 11.5 18.5 11.500s18.5-4 18.5-11.500c0-5-3-10.7-9.5-15M13 15.500h22M16 11h16M20 26h8M20 30h8M25.5 26c2 5-1.5 6.5-5 6.500l5.5 5" />,
};

export function MindCard({ mind, title, question, href }: { mind: MindId; title: string; question: string; href: string }) {
  return (
    <a className={s.card} href={href} data-testid="mind-card" data-worry={mind}>
      <span className={s.top}>
        <svg width="44" height="44" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ART[mind]}</svg>
        <span className={s.arrow}><ArrowIcon size={18} /></span>
      </span>
      <b className={s.title}>{title}</b>
      <span className={s.question}>{question}</span>
    </a>
  );
}

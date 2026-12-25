// "On your mind" (Design 3.0): up to three doors at the end of Today, each worded as a question the reader may have. No
// door ever names Elinati Shani: Today does not bring it up.
import { useT } from '../i18n';
import { keptNow, useKept } from '../keptStore';
import { useMatch } from '../matchStore';
import { activeProfile, useProfiles } from '../profiles';
import { hrefFor } from '../router';
import { Icon } from './Icon';
import type { IconName } from './icons';
import s from './OnYourMind.module.css';

type Door = { icon: IconName; title: string; sub?: string; tint: 'kumkum' | 'sand' | 'turmeric'; href: string; onOpen?: () => void };

export function OnYourMind({ today }: { today: string }) {
  const t = useT();
  const people = useProfiles((st) => st.profiles);
  const person = useProfiles(activeProfile);
  const last = useMatch((st) => st.last);
  const pair = useMatch((st) => st.pair);
  const kept = useKept((st) => st.items);

  // The match read last: this visit's, by whatever names were typed, or the two saved people of an earlier one.
  const bride = people.find((p) => p.id === pair?.brideId), groom = people.find((p) => p.id === pair?.groomId);
  const result = hrefFor('wishes', 'marriage', 'result');
  const match: Door = last ? { icon: 'rings', tint: 'kumkum', title: t('mind.pick', { a: last.a, b: last.b }), sub: t('match.title'), href: result }
    : bride?.birth && groom?.birth ? {
      icon: 'rings', tint: 'kumkum', title: t('mind.pick', { a: bride.name, b: groom.name }), sub: t('match.title'), href: result,
      onOpen: () => { const m = useMatch.getState(); m.setBasis('chart'); m.assign('bride', bride.id); m.assign('groom', groom.id); },
    }
    : { icon: 'rings', tint: 'kumkum', title: t('mind.names'), sub: t('match.byNames'), href: hrefFor('wishes', 'marriage'), onOpen: () => useMatch.getState().setBasis('names') };

  const guruKept = !!person && keptNow(kept, people, today).some((x) => x.kind === 'guru-balam' && x.personId === person.id);
  const own: Door | null = !person?.birth ? null
    : guruKept ? { icon: 'briefcase', tint: 'sand', title: t('mind.job', { name: person.name }), href: hrefFor('wishes', 'job') }
    : { icon: 'diya', tint: 'sand', title: t('mind.guru', { name: person.name }), href: hrefFor('wishes', 'guru-balam') };

  const date: Door = { icon: 'muhurtham', tint: 'turmeric', title: t('mind.date'), sub: [t('event.vivaham'), t('event.vehicle'), t('event.gruhapravesam')].join(' · '), href: hrefFor('wishes', 'muhurtham') };

  return (
    <section className={s.section} data-testid="on-your-mind" aria-labelledby="mind-h">
      <h2 className={s.h2} id="mind-h">{t('mind.title')}</h2>
      {[match, own, date].map((d) => (d ? (
        <a key={d.icon} className={s.door} href={d.href} data-testid="door" onClick={d.onOpen}>
          <span className={s.icon} data-tint={d.tint}><Icon name={d.icon} size={23} /></span>
          <span className={s.words}><b className={s.title}>{d.title}</b>{d.sub ? <span className={s.sub}>{d.sub}</span> : null}</span>
          <span className={s.go}><Icon name="chevron-right" size={20} /></span>
        </a>
      ) : null))}
    </section>
  );
}

/** One quiet line at the end of the page, under a line of flour. */
export function TodayFooter() {
  const t = useT();
  return (
    <footer className={s.footer} data-testid="today-footer">
      <svg className={s.flour} viewBox="0 0 354 26" height="26" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path d={FLOUR} fill="none" stroke="var(--az-line-strong)" strokeWidth="1.5" strokeLinecap="round" />
        <g fill="var(--az-line-strong)">{WAVES.map((i) => <circle key={i} cx={24 + i * 34} cy={i % 2 ? 9 : 17} r="1.7" />)}</g>
      </svg>
      <p className={s.line}>{t('footer.line')} <a className={s.method} href={hrefFor('more', 'method')}>{t('settings.methodTitle')}</a></p>
    </footer>
  );
}
const WAVES = Array.from({ length: 10 }, (_, i) => i);
const FLOUR = `M7 13${WAVES.map((i) => `c8.5 ${i % 2 ? 12 : -12} 25.5 ${i % 2 ? 12 : -12} 34 0`).join('')}`;

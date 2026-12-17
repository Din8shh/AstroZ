import type { CSSProperties } from 'react';
import { hrefFor, type Tab } from '../router';
import { useT, type MessageKey } from '../i18n';
import { Icon } from './Icon';
import type { IconName } from './icons';
import s from './BottomNav.module.css';

const ITEMS: { id: Tab; icon: IconName; label: MessageKey }[] = [
  { id: 'today', icon: 'sunrise', label: 'nav.today' },
  { id: 'wishes', icon: 'kalasham', label: 'nav.wishes' },
  { id: 'future', icon: 'nakshatram', label: 'nav.future' },
  { id: 'family', icon: 'family', label: 'nav.family' },
  { id: 'more', icon: 'more', label: 'nav.more' },
];

export function BottomNav({ active }: { active: Tab }) {
  const t = useT();
  const index = Math.max(0, ITEMS.findIndex((n) => n.id === active));
  return (
    <nav className={s.nav} aria-label={t('nav.label')} style={{ '--i': index } as CSSProperties}>
      {/* Design 2.0: a floating glass bar; one ink thumb slides to the current tab. */}
      <span className={s.thumb} aria-hidden="true" />
      {ITEMS.map((n) => {
        const on = n.id === active;
        return (
          <a key={n.id} href={hrefFor(n.id)} className={on ? `${s.item} ${s.on}` : s.item} aria-current={on ? 'page' : undefined}>
            <span className={s.icon}><Icon name={n.icon} size={22} /></span>
            <span className={s.label}>{t(n.label)}</span>
          </a>
        );
      })}
    </nav>
  );
}

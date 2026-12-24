// The people saved on this phone as small round initials beside "whose day" (Design 3.0), with one place to add
// another. Four or more scroll under a soft edge with the next one half showing; the add button stays put.
import { useT } from '../i18n';
import type { Profile } from '../profiles';
import { hrefFor } from '../router';
import { Icon } from './Icon';
import { initialOf } from './ProfileChip';
import s from './FamilyDots.module.css';

export function FamilyDots({ people, activeId, onPick }: { people: Profile[]; activeId: string | undefined; onPick: (id: string) => void }) {
  const t = useT();
  return (
    <div className={people.length > 3 ? `${s.row} ${s.many}` : s.row} role="group" aria-label={t('family.listLabel')} data-testid="family-dots">
      <div className={s.people}>
        {people.map((p) => (
          <button key={p.id} type="button" className={s.dot} aria-pressed={p.id === activeId} aria-label={p.name} onClick={() => onPick(p.id)}>
            <span aria-hidden="true">{initialOf(p.name)}</span>
          </button>
        ))}
      </div>
      <a className={`${s.dot} ${s.add}`} href={hrefFor('family', 'new')} aria-label={t('family.add')}><Icon name="plus" size={20} /></a>
    </div>
  );
}

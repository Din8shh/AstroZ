// The people saved on this phone as small round initials beside "whose day" (Design 3.0), each with a mark for how
// the day looks for them, and one place to add another. A tap makes the day theirs. Four or more scroll under a soft
// edge with the next one half showing; the add button stays put.
import type { DayMark as Mark } from '../../engine/api';
import { useT } from '../i18n';
import type { Profile } from '../profiles';
import { hrefFor } from '../router';
import { DayMark, MARK_KEY } from './DayMark';
import { Icon } from './Icon';
import { initialOf } from './ProfileChip';
import s from './FamilyDots.module.css';

type Props = { people: Profile[]; activeId: string | undefined; /** By person id; none while the day is worked out, or without birth details. */ marks: Record<string, Mark>; onPick: (id: string) => void };

export function FamilyDots({ people, activeId, marks, onPick }: Props) {
  const t = useT();
  return (
    <div className={people.length > 3 ? `${s.row} ${s.many}` : s.row} role="group" aria-label={t('family.listLabel')} data-testid="family-dots">
      <div className={s.people}>
        {people.map((p) => {
          const mark = marks[p.id];
          return (
            <a key={p.id} className={s.dot} href={hrefFor('today')} aria-current={p.id === activeId ? 'true' : undefined}
              aria-label={mark ? `${p.name}, ${t(MARK_KEY[mark])}` : p.name} onClick={(e) => { e.preventDefault(); onPick(p.id); }}>
              <span aria-hidden="true">{initialOf(p.name)}</span>
              {mark ? <span className={s.mark}><DayMark mark={mark} /></span> : null}
            </a>
          );
        })}
      </div>
      <a className={`${s.dot} ${s.add}`} href={hrefFor('family', 'new')} aria-label={t('family.add')}><Icon name="plus" size={20} /></a>
    </div>
  );
}

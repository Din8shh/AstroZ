// Doors to Guru balam (Design 3.0, boards Door-*): the question, at the place where a family asks it, for one saved
// person. A door never says what the answer is, and none names Elinati Shani.
import { useT } from '../i18n';
import { useProfiles } from '../profiles';
import { hrefFor } from '../router';
import { Icon } from './Icon';
import { initialOf } from './ProfileChip';
import s from './Door.module.css';

type Props = { person: { id: string; name: string } };
/** The answer opens on this person; who it is stays out of the route. */
const open = (id: string) => () => void useProfiles.getState().setActive(id);

/** A row of its own: the person, the question, and the way there. */
export function GuruRow({ person }: Props) {
  const t = useT();
  return (
    <a className={s.row} href={hrefFor('wishes', 'guru-balam')} data-testid="door-guru" onClick={open(person.id)}>
      <span className={s.avatar} aria-hidden="true">{initialOf(person.name)}</span>
      <span className={s.text}><b>{person.name}</b><span>{t('door.guru')}</span></span>
      <Icon name="chevron-right" size={19} />
    </a>
  );
}

/** A line under something already said about the person. */
export function GuruLink({ person }: Props) {
  const t = useT();
  return (
    <a className={s.link} href={hrefFor('wishes', 'guru-balam')} data-testid="door-guru" onClick={open(person.id)}>
      <span>{t('door.guru')}</span><span className="az-sr">, {person.name}</span><Icon name="chevron-right" size={17} />
    </a>
  );
}

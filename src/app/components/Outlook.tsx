// The parts Job, Money and Future add to the answer form (Design 3.0, boards of wave D): a headline whose mark belongs to
// the date under it, rows that say everything in one line, and the rest folded away with a line that tells what is inside.
import { Fragment, useState, type ReactNode } from 'react';
import type { Status } from '../../engine/api';
import { useT, type MessageKey } from '../i18n';
import { useProfiles, type Profile } from '../profiles';
import { hrefFor } from '../router';
import { AnswerBar, AnswerSky, Heading, Initial, Paper, type SkyTone } from './Answer';
import { ArrowIcon } from './ArrowIcon';
import { DayMark } from './DayMark';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { RoadBed } from './Road';
import { VerdictStamp } from './VerdictStamp';
import n from '../styles/night.module.css';
import a from './Answer.module.css';
import s from './Outlook.module.css';

/** Good or mixed: these screens have no third mark. */
export const markOf = (status: Status): 'good' | 'mixed' => (status === 'good' ? 'good' : 'mixed');

/** The mark with its word for a screen reader. */
export function Mark({ status, size = 20 }: { status: Status; size?: number }) {
  const t = useT();
  const k = markOf(status);
  return <><DayMark mark={k} size={size} /><span className="az-sr">{t(`status.${k}`)}</span></>;
}

type HeadProps = {
  kicker?: ReactNode;
  lead?: ReactNode;
  /** The largest thing on the page. */
  date?: string | undefined;
  /** A date of two parts, in a smaller size so that it holds one line. */
  long?: boolean;
  /** Two dates of months and years: smaller still. */
  small?: boolean;
  /** The mark on the stamp. */
  stamp?: 'good' | 'mixed' | undefined;
  /** What the reading itself says, where the stamp speaks of the date alone. */
  reading?: Status | undefined;
  line?: ReactNode;
  support?: ReactNode;
  land?: boolean;
  /** Lines of the headline above the date, to hold its place while the answer is worked out. */
  tall?: boolean;
  /** Lines that belong to the date and are never folded. */
  children?: ReactNode;
};

export function OutlookHead({ kicker, lead, date, long, small, stamp, reading, line, support, land, tall, children }: HeadProps) {
  return (
    <div className={s.head} data-testid="outlook-answer" data-status={reading ?? stamp} data-stamped={stamp ? true : undefined}>
      {kicker ? <p className={s.kicker}>{kicker}</p> : null}
      <h1 className={s.h1}>
        {lead ? <span className={s.lead} data-tall={tall || undefined}><span>{lead}</span></span> : null}{lead && date ? ' ' : null}
        {date ? <span className={s.date} data-long={long || undefined} data-small={small || undefined} data-testid="outlook-date">{date}</span> : null}
      </h1>
      {stamp ? <span className={land ? a.stamp : `${a.stamp} ${a.landed}`}><VerdictStamp status={stamp} /></span> : null}
      {line ? <p className={s.line}>{line}</p> : null}
      {support ? <p className={s.support}>{support}</p> : null}
      {children}
    </div>
  );
}

export type Row = { key: string; mark: ReactNode; title: ReactNode; note?: ReactNode; side?: ReactNode; here?: boolean };
/** One thing a line: its mark, what it is, and when. */
export function Rows({ rows, label, testId, ruled }: { rows: Row[]; label: string; testId: string; ruled?: boolean }) {
  return (
    <ol className={s.rows} aria-label={label} data-testid={testId} data-ruled={ruled || undefined}>
      {rows.map((r) => (
        <li key={r.key} aria-current={r.here ? 'true' : undefined}>
          <span className={s.mark}>{r.mark}</span>
          <span className={s.words}><b>{r.title}</b>{r.note ? <span>{r.note}</span> : null}</span>
          <span className={s.side}>{r.side}</span>
        </li>
      ))}
    </ol>
  );
}

export type Fold = { id: string; icon: IconName; title: string; line?: ReactNode; body: () => ReactNode };
/** Closed rows that open in place, one or several at a time. Each says in one line what is inside. */
export function Folds({ items, open, onChange }: { items: Fold[]; open: string[]; onChange: (open: string[]) => void }) {
  return items.map((f) => {
    const on = open.includes(f.id);
    return (
      <div key={f.id} className={s.fold}>
        <h3>
          <button type="button" data-testid="fold" data-fold={f.id} aria-expanded={on} aria-controls={on ? `f-${f.id}` : undefined} onClick={() => onChange(on ? open.filter((x) => x !== f.id) : [...open, f.id])}>
            <span className={s.icon} aria-hidden="true"><Icon name={f.icon} size={20} /></span>
            <span className={s.foldWords}><b>{f.title}</b>{f.line ? <span>{f.line}</span> : null}</span>
            <Icon name="chevron-down" size={20} />
          </button>
        </h3>
        {on ? <div id={`f-${f.id}`} role="region" aria-label={f.title} className={s.body}>{f.body()}</div> : null}
      </div>
    );
  });
}

export function Behind(props: Parameters<typeof Folds>[0]) {
  const t = useT();
  return (
    <section aria-labelledby="bh" data-testid="outlook-behind">
      <div className={s.gap}><Heading id="bh">{t('ans.behind')}</Heading></div>
      <Folds {...props} />
    </section>
  );
}

/** A quiet way on, inside a fold. */
export const Door = ({ href, children, testId }: { href: string; children: ReactNode; testId: string }) => (
  <a className={s.door} href={href} data-testid={testId}><span>{children}</span><Icon name="chevron-right" size={17} /></a>
);

/** To the answer about Guru balam or Elinati Shani. It names the person and asks; it never says what the answer is. */
export function WorryDoor({ planet, person }: { planet: 'jupiter' | 'saturn'; person: Pick<Profile, 'id' | 'name'> }) {
  const t = useT();
  // The answer is given for whoever is active, so the route carries nobody.
  return (
    <a className={s.door} href={hrefFor('wishes', planet === 'jupiter' ? 'guru-balam' : 'shani')} data-testid="door-worry" onClick={() => void useProfiles.getState().setActive(person.id)}>
      <span>{t('door.means', { name: person.name })}</span><Icon name="chevron-right" size={17} />
    </a>
  );
}

export type FamilyRow = { person: Pick<Profile, 'id' | 'name'>; text: string; status?: Status; approximate?: boolean };
/** Everyone, one line each. A tap shows that person's answer. */
export function FamilyRows({ rows, active, onPick }: { rows: FamilyRow[]; active: string; onPick: (id: string) => void }) {
  const t = useT();
  return (
    <ul className={s.family} data-testid="outlook-family">
      {rows.map((r) => (
        <li key={r.person.id}>
          <button type="button" aria-current={r.person.id === active ? 'true' : undefined} onClick={() => onPick(r.person.id)}>
            <Initial name={r.person.name} on={r.person.id === active} />
            <span className={s.familyWords}><b>{r.person.name}{r.approximate ? <i> · {t('approx')}</i> : null}</b><span>{r.text}</span></span>
            {r.status ? <span className={s.mark}><Mark status={r.status} /></span> : null}
            <Icon name="chevron-right" size={18} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Nobody has a birth date yet: the question, one button, and what the answer will hold. */
export function NeedBirth({ tone, title, ask, gives, back, saved }: { tone: SkyTone; title: string; ask: string; gives: string[]; back?: string; /** Someone saved by name only. */ saved?: Profile | undefined }) {
  const t = useT();
  return (
    <main className={s.screen} id="main" data-need>
      <AnswerSky tone={tone}>
        {back ? <AnswerBar title={title} backHref={back} testId="outlook-title" /> : <TabBar title={title} />}
        <h1 className={s.ask}>{ask}</h1>
        <p className={s.support}>{t('need.line')}</p>
        <a className={`${n.go} ${s.go}`} href={saved ? hrefFor('family', saved.id, 'edit') : hrefFor('family', 'new')} data-testid="need-add">{t('family.addBirth')}<ArrowIcon size={20} /></a>
        <p className={s.private}><Icon name="lock" size={16} /><span>{t('form.privacy')}</span></p>
        <div className={s.road}><RoadBed bead /></div>
      </AnswerSky>
      <Paper>
        <section aria-labelledby="nn">
          <Heading id="nn">{t('need.get')}</Heading>
          <ul className={s.gives}>{gives.map((g) => <li key={g}><Spark />{g}</li>)}</ul>
        </section>
      </Paper>
    </main>
  );
}
const Spark = () => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5c1.2 6.2 4.3 9.3 10.5 10.5-6.2 1.2-9.3 4.3-10.5 10.5-1.2-6.2-4.3-9.3-10.5-10.5 6.2-1.2 9.3-4.3 10.5-10.5Z" fill="currentColor" /></svg>;

/** The top of a tab, which has no way back. */
export const TabBar = ({ title, children }: { title: string; children?: ReactNode }) => <header className={s.tabBar}><span>{title}</span>{children}</header>;

/** The headline while it is worked out. */
export function WaitHead({ lead }: { lead: string }) {
  const t = useT();
  return (
    <div aria-busy="true">
      <p role="status" className={s.kicker} data-testid="outlook-pending">{t('today.calculating')}</p>
      <p className={`${s.h1} ${s.lead}`}>{lead}</p>
      <span className={s.bars} aria-hidden="true"><i /><i /></span>
    </div>
  );
}
export const WaitRows = ({ n: count }: { n: number }) => <div className={s.waitRows} aria-hidden="true">{Array.from({ length: count }, (_, i) => <span key={i}><i /><i /></span>)}</div>;

/** While the answer is worked out: its shape, with the headings it will have. */
export function Waiting({ tone, bar, lead, groups, title }: { tone: SkyTone; bar: ReactNode; lead: string; title: string; groups: { label?: string; rows: number }[] }) {
  return (
    <main className={s.screen} id="main">
      <AnswerSky tone={tone}>
        {bar}
        <WaitHead lead={lead} />
        <div className={s.road}><RoadBed bead /></div>
      </AnswerSky>
      <Paper busy>
        <section aria-hidden="true">
          <Heading id="wd">{title}</Heading>
          {groups.map((g, k) => (
            <Fragment key={k}>
              {g.label ? <p className={s.label}>{g.label}</p> : null}
              <WaitRows n={g.rows} />
            </Fragment>
          ))}
        </section>
      </Paper>
    </main>
  );
}

/** The answer could not be worked out. */
export function NoAnswer({ tone, bar }: { tone: SkyTone; bar: ReactNode }) {
  const t = useT();
  return (
    <main className={s.screen} id="main">
      <AnswerSky tone={tone}>{bar}<h1 className={s.ask} role="alert">{t('error.screen')}</h1></AnswerSky>
      <Paper>{null}</Paper>
    </main>
  );
}

/** "Show 3 more". */
export function ShowMore({ n: count, onClick, testId }: { n: number; onClick: () => void; testId: string }) {
  const t = useT();
  return <button type="button" className={`${n.sec} ${s.showMore}`} data-testid={testId} onClick={onClick}>{t('future.more' as MessageKey, { n: String(count) })}</button>;
}

/** Whoever is chosen, among the people an answer can be given for: the active person, or the first of them. */
export function useWho(ok: (p: Profile) => boolean): { people: Profile[]; who: Profile | undefined; all: Profile[]; loaded: boolean; pick: (id: string) => void } {
  const all = useProfiles((st) => st.profiles);
  const loaded = useProfiles((st) => st.loaded);
  const activeId = useProfiles((st) => st.activeId);
  const [first] = useState(() => ok);
  const people = all.filter(first);
  const who = people.find((p) => p.id === activeId) ?? people.find((p) => p.relation === 'self') ?? people[0];
  const pick = (id: string) => { void useProfiles.getState().setActive(id); window.scrollTo(0, 0); };
  return { people, who, all, loaded, pick };
}

// Design 2.0 dosha row (design/handoff-2/Match.dc.html): calm and factual. Absent: a green check and "Not present".
// Present: an amber half-diya with the existing present copy and the free things that help. Never red.
import { Icon } from './Icon';
import { WhyLink } from './WhySheet';
import s from './DoshaCallout.module.css';

type Props = {
  title: string;
  /** Present in the reading (and not balanced): shown in amber; otherwise a calm check. */
  present: boolean;
  statusLabel: string;
  body: string;
  helpsTitle?: string;
  helps?: string[];
  whyLabel: string;
  onWhy: () => void;
};

export function DoshaCallout({ title, present, statusLabel, body, helpsTitle, helps, whyLabel, onWhy }: Props) {
  return (
    <section className={s.dosha} data-testid="dosha" data-present={present ? 'true' : 'false'}>
      <span className={s.mark} aria-hidden="true"><Icon name={present ? 'half-diya' : 'check'} size={16} /></span>
      <div className={s.main}>
        <h3 className={s.title}>{title} · <span className={s.state}>{statusLabel}</span></h3>
        <p className={s.body}>{body}</p>
        {helps?.length ? (
          <div className={s.helps}>
            <span className={s.helpsTitle}>{helpsTitle}</span>
            <ul>{helps.map((h, i) => <li key={i}><span className={s.check}><Icon name="check" size={16} /></span><span>{h}</span></li>)}</ul>
          </div>
        ) : null}
        <WhyLink label={whyLabel} onClick={onWhy} />
      </div>
    </section>
  );
}

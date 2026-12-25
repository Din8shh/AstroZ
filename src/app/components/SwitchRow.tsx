// A line of words with a switch at its end; the whole line is the button.
import type { ReactNode } from 'react';
import s from './SwitchRow.module.css';

type Props = {
  title: ReactNode;
  sub: ReactNode;
  on: boolean;
  onChange: (on: boolean) => void;
  testId: string;
  /** On paper, not on the sky. */
  paper?: boolean | undefined;
};

export const SwitchRow = ({ title, sub, on, onChange, testId, paper }: Props) => (
  <button type="button" role="switch" aria-checked={on} className={paper ? `${s.row} ${s.paper}` : s.row} data-testid={testId} onClick={() => onChange(!on)}>
    <span className={s.words}><b className={s.title}>{title}</b><span className={s.sub}>{sub}</span></span>
    <span className={s.track} aria-hidden="true"><i className={s.knob} /></span>
  </button>
);

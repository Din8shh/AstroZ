// One of a few, side by side: real radio buttons under a pill (boards Future-*, More).
import s from './Segments.module.css';

type Props<T extends string | number> = {
  name: string;
  options: { id: T; text: string }[];
  value: T | null;
  onChange: (id: T) => void;
  testId?: string;
  /** The first choice needs more room than the others. */
  first?: boolean;
} & ({ label: string } | { labelledBy: string });

export function Segments<T extends string | number>({ name, options, value, onChange, testId, first, ...by }: Props<T>) {
  return (
    <div className={s.row} role="radiogroup" data-testid={testId} data-first={first || undefined} {...('label' in by ? { 'aria-label': by.label } : { 'aria-labelledby': by.labelledBy })}>
      {options.map((o) => (
        <label key={o.id}><input type="radio" name={name} checked={o.id === value} onChange={() => onChange(o.id)} /><span>{o.text}</span></label>
      ))}
    </div>
  );
}

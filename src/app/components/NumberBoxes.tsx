// Boxes that hold a date or a time as plain numbers and move on by themselves (Design 3.0): eight key presses for a
// birth date, no picker. A full box, a digit that can only stand alone (4 for a day) or a separator goes to the next
// box, Backspace in an empty one goes back, and a pasted date or time fills them all.
import { useEffect, useRef, type ReactNode } from 'react';
import { useT } from '../i18n';
import { readPastedDate, readPastedTime, type DateParts } from '../birthDate';
import n from '../styles/night.module.css';
import s from './NumberBoxes.module.css';

type Box = { key: string; label: string; max: number; placeholder: string; /** Above this, one digit is the whole answer. */ single: number };
type Common = { labelledBy: string; testId?: string; /** How many boxes, from the first, hold the mistake. */ invalid?: number; describedBy?: string; autoFocus?: boolean };
type Props = Common & {
  boxes: Box[];
  value: Record<string, string>;
  onChange: (v: Record<string, string>) => void;
  /** The last box was filled, by typing or by pasting. */
  onFull?: ((v: Record<string, string>) => void) | undefined;
  readPaste: (text: string) => Record<string, string> | null;
  /** Labels stand over the boxes (date) or are only spoken (time). */
  showLabels: boolean;
  between?: ReactNode;
  className?: string | undefined;
};

function NumberBoxes({ boxes, value, onChange, onFull, readPaste, showLabels, between, className, labelledBy, testId, invalid = 0, describedBy, autoFocus }: Props) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => { if (autoFocus) refs.current[0]?.focus({ preventScroll: true }); }, [autoFocus]);
  const goTo = (i: number) => { const el = refs.current[i]; el?.focus(); el?.select(); };
  return (
    <div className={className} role="group" aria-labelledby={labelledBy} data-testid={testId}>
      {boxes.map((b, i) => {
        const input = (
          <input ref={(el) => { refs.current[i] = el; }} className={n.box} inputMode="numeric" autoComplete="off" maxLength={b.max}
            enterKeyHint={i < boxes.length - 1 ? 'next' : 'go'} placeholder={b.placeholder} value={value[b.key] ?? ''}
            aria-label={showLabels ? undefined : b.label} aria-invalid={i < invalid || undefined} aria-describedby={i < invalid ? describedBy : undefined}
            onFocus={(e) => e.target.select()}
            onPaste={(e) => {
              const read = readPaste(e.clipboardData.getData('text'));
              if (!read) return;
              e.preventDefault();
              onChange(read);
              goTo(boxes.length - 1);
              onFull?.(read);
            }}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, '').slice(0, b.max);
              const separated = digits.length > 0 && /[\s/.:,-]$/.test(e.target.value);
              const now = { ...value, [b.key]: digits };
              onChange(now);
              if (!digits || digits.length < (value[b.key] ?? '').length) return; // deleting
              const full = digits.length === b.max || Number(digits[0]) > b.single;
              if (i < boxes.length - 1) { if (full || separated) goTo(i + 1); }
              else if (digits.length === b.max) onFull?.(now);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && !value[b.key] && i > 0) { e.preventDefault(); goTo(i - 1); }
              if (/^[/.:,-]$/.test(e.key) && value[b.key] && i < boxes.length - 1) { e.preventDefault(); goTo(i + 1); }
            }} />
        );
        return showLabels
          ? <label key={b.key} className={n.boxl}><span>{b.label}</span>{input}</label>
          : <span key={b.key} className={s.pair}>{i ? between : null}{input}</span>;
      })}
    </div>
  );
}

export function DateBoxes({ value, onChange, onFull, ...rest }: Common & { value: DateParts; onChange: (v: DateParts) => void; onFull?: (v: DateParts) => void }) {
  const t = useT();
  return (
    <NumberBoxes {...rest} className={n.boxes} showLabels value={value} onChange={(v) => onChange(v as DateParts)} onFull={onFull && ((v) => onFull(v as DateParts))} readPaste={readPastedDate}
      boxes={[
        { key: 'd', label: t('ask.day'), max: 2, placeholder: '25', single: 3 },
        { key: 'm', label: t('ask.month'), max: 2, placeholder: '03', single: 1 },
        { key: 'y', label: t('ask.year'), max: 4, placeholder: '1996', single: 9 },
      ]} />
  );
}

export type TimeParts = { h: string; m: string };

export function TimeBoxes({ value, onChange, onFull, ...rest }: Common & { value: TimeParts; onChange: (v: TimeParts) => void; onFull?: (v: TimeParts) => void }) {
  const t = useT();
  return (
    <NumberBoxes {...rest} className={s.time} showLabels={false} value={value} onChange={(v) => onChange(v as TimeParts)} onFull={onFull && ((v) => onFull(v as TimeParts))} readPaste={readPastedTime}
      between={<span className={s.colon} aria-hidden="true">:</span>}
      boxes={[
        { key: 'h', label: t('ask.hour'), max: 2, placeholder: '05', single: 2 },
        { key: 'm', label: t('ask.minute'), max: 2, placeholder: '42', single: 9 },
      ]} />
  );
}

// A paper sheet over a dimmed screen, for one short thing inside another (quick add, asking an elder, install steps).
// Escape or a tap outside closes it, focus stays inside while it is open and goes back to where it was.
import { useEffect, useRef, type ReactNode, type KeyboardEvent } from 'react';
import { Overlay } from './Overlay';
import n from '../styles/night.module.css';

type Props = {
  labelledBy: string;
  testId: string;
  closeLabel: string;
  onClose: () => void;
  /** Element focused on opening; the sheet itself when left out, so no phone keyboard jumps up unasked. */
  initialFocus?: string;
  children: ReactNode;
  /** A question that has to be answered, told by these words. */
  alert?: string;
};

const FOCUSABLE = 'a[href], button:not([disabled]):not([tabindex="-1"]), input:not([disabled])';

export function Sheet({ labelledBy, testId, closeLabel, onClose, initialFocus, alert, children }: Props) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const root = ref.current;
    (initialFocus ? root?.querySelector<HTMLElement>(initialFocus) ?? root : root)?.focus({ preventScroll: true });
    return () => prev?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose(); return; }
    if (e.key !== 'Tab' || !ref.current) return;
    const all = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = all[0], last = all[all.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  return (
    <Overlay>
      <div className={n.overlay} onKeyDown={onKeyDown}>
        <button type="button" className={n.scrim} aria-label={closeLabel} tabIndex={-1} onClick={onClose} />
        <section ref={ref} className={n.sheet} role={alert ? 'alertdialog' : 'dialog'} aria-describedby={alert} aria-modal="true" aria-labelledby={labelledBy} data-testid={testId} tabIndex={-1} style={{ outline: 'none' }}>
          <span className={n.grab} aria-hidden="true" />
          {children}
        </section>
      </div>
    </Overlay>
  );
}

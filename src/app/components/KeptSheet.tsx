// Everything kept on Today, each with a way to take it off (boards Kept-All, Kept-Undo). Taking off is instant, with
// Undo for six seconds or until the sheet closes; a keyboard or screen reader that is on Undo keeps it for as long.
import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { keptNow, useKept, type Kept } from '../keptStore';
import { useProfiles } from '../profiles';
import { Icon } from './Icon';
import { KeptRow, keptTitle } from './KeptCard';
import { Sheet } from './Sheet';
import n from '../styles/night.module.css';
import s from './Kept.module.css';

const UNDO_MS = 6000;

export function KeptSheet({ today, onClose }: { today: string; onClose: () => void }) {
  const t = useT();
  const items = useKept((st) => st.items);
  const people = useProfiles((st) => st.profiles);
  const list = keptNow(items, people, today);
  const [gone, setGone] = useState<Kept | null>(null);
  const undo = useRef<HTMLButtonElement>(null);
  const byKey = useRef(false);

  useEffect(() => {
    if (!gone) return;
    // The button that was pressed is gone with its row, so a keyboard goes on to Undo; a finger does not need it to.
    if (byKey.current) undo.current?.focus();
    const id = window.setInterval(() => { if (document.activeElement !== undo.current) setGone(null); }, UNDO_MS);
    return () => window.clearInterval(id);
  }, [gone]);

  const off = (x: Kept, keyboard: boolean) => { byKey.current = keyboard; useKept.getState().drop(x.id); setGone(x); };
  const back = () => { if (gone) useKept.getState().keep(gone); setGone(null); };

  return (
    <Sheet labelledBy="kept-all-h" testId="kept-sheet" closeLabel={t('form.close')} onClose={onClose}>
      <div className={s.sheetHead}>
        <h2 className={n.h2} id="kept-all-h">{t('kept.title')}</h2>
        <button type="button" className={n.rnd} aria-label={t('form.close')} onClick={onClose}><Icon name="close" size={20} /></button>
      </div>
      <p className={s.sub}>{t('kept.sub')}</p>
      <ul className={s.list}>
        {list.map((x) => (
          <KeptRow key={x.id} x={x} today={today} action={
            <button type="button" className={s.off} data-testid="unkeep" aria-label={t('kept.remove', { what: t(keptTitle(x)) })} onClick={(e) => off(x, e.detail === 0)}><Icon name="close" size={20} /></button>
          } />
        ))}
      </ul>
      <div role="status">
        {gone ? (
          <div className={s.undo} data-testid="kept-undo">
            <span>{t('kept.gone', { what: t(keptTitle(gone)) })}</span>
            <button ref={undo} type="button" onClick={back}>{t('kept.undo')}</button>
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}

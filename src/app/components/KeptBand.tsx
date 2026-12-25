// "Kept on Today" (Design 3.0): two cards at most, then "See all". Nothing kept means no band and no empty box.
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useT } from '../i18n';
import { keptNow, useKept } from '../keptStore';
import { useProfiles } from '../profiles';
import { KeptCard } from './KeptCard';
import s from './Kept.module.css';

const KeptSheet = lazy(() => import('./KeptSheet').then((m) => ({ default: m.KeptSheet })));

export function KeptBand({ today }: { today: string }) {
  const t = useT();
  const items = useKept((st) => st.items);
  const people = useProfiles((st) => st.profiles);
  const list = useMemo(() => keptNow(items, people, today), [items, people, today]);
  const [all, setAll] = useState(false);
  // A card rises the first time it is seen and never again.
  const [fresh] = useState(() => new Set(items.filter((x) => !x.seen).map((x) => x.id)));
  const shown = list.slice(0, 2);
  const ids = shown.map((x) => x.id).join(' ');
  useEffect(() => { if (ids) useKept.getState().markSeen(ids.split(' ')); }, [ids]);
  return (
    <>
      {list.length ? (
        <section className={s.band} data-testid="kept" aria-labelledby="kept-h">
          <div className={s.head}>
            <h2 className={s.h2} id="kept-h">{t('kept.title')}</h2>
            {list.length > 2 ? <button type="button" className={s.all} data-testid="kept-all" aria-haspopup="dialog" onClick={() => setAll(true)}>{t('kept.all', { n: String(list.length) })}</button> : null}
          </div>
          {shown.map((x) => <KeptCard key={x.id} x={x} today={today} rise={fresh.has(x.id)} />)}
        </section>
      ) : null}
      {/* Outside the band: taking the last one off must not take the sheet, and its Undo, away with it. */}
      {all ? <Suspense fallback={null}><KeptSheet today={today} onClose={() => setAll(false)} /></Suspense> : null}
    </>
  );
}

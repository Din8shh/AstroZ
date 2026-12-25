// The town, changed later from Today's chip (board Home-Town): the one in use, the ones used before, then search. Each
// answers with its own sunrise. A tap changes the town at once; the phone's location is never asked for.
import { useEffect, useState } from 'react';
import { todayIn } from '../dates';
import { useSunTimes } from '../hooks/useSun';
import { useT } from '../i18n';
import { FIRST_TOWNS, placeName, placesById, type Place } from '../places';
import { useSettings } from '../store/settings';
import { Icon } from './Icon';
import { PlaceField } from './PlaceField';
import { Sheet } from './Sheet';
import n from '../styles/night.module.css';
import s from './TownSheet.module.css';

export function TownSheet({ home, onClose }: { home: Place; onClose: () => void }) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const recentIds = useSettings((st) => st.recentPlaceIds);
  const setHomePlace = useSettings((st) => st.setHomePlaceId);
  const used = !!recentIds?.length;
  const [others, setOthers] = useState<Place[]>([]);
  useEffect(() => {
    let live = true;
    // Nothing used before: the first run's towns, so a change is still one tap. Outside India they would be no help.
    const ids = used ? recentIds : home.cc === 'IN' ? FIRST_TOWNS.filter((id) => id !== home.id).slice(0, 4) : [];
    placesById(ids).then((list) => { if (live) setOthers(list); }).catch(() => undefined);
    return () => { live = false; };
  }, [home.id, home.cc, used, recentIds]);
  const sun = useSunTimes([home, ...others], (p) => todayIn(p.tz));
  const pick = (p: Place) => { if (p.id !== home.id) setHomePlace(p.id); onClose(); };
  const chip = (p: Place, on: boolean) => (
    <button key={p.id} type="button" className={`${n.chip} ${s.town}`} aria-pressed={on} data-testid="town-option" onClick={() => pick(p)}>
      <span className={s.name}>{placeName(p, lang)}</span>
      <span className={s.sun}>{sun[p.id]?.sunrise?.time.slice(0, 5) ?? <i className={s.wait} />}</span>
    </button>
  );
  return (
    <Sheet labelledBy="town-sheet-h" testId="town-sheet" closeLabel={t('form.close')} onClose={onClose}>
      <div className={s.head}>
        <h2 className={n.h2} id="town-sheet-h">{t('mh.where')}</h2>
        <button type="button" className={n.rnd} aria-label={t('form.close')} onClick={onClose}><Icon name="close" size={20} /></button>
      </div>
      <p className={s.note}><Icon name="sunrise" size={18} /><span>{t('mh.whereNote')}</span></p>
      <div className={s.towns} role="group" aria-labelledby="town-sheet-h">
        {chip(home, true)}
        {used ? <span className={s.used}>{t('town.recent')}</span> : null}
        {others.length ? <div className={s.grid}>{others.map((p) => chip(p, false))}</div> : null}
      </div>
      <PlaceField small picked={null} onPick={(p) => { if (p) pick(p); }} testId="town-search" placeholder={t('town.search')} />
    </Sheet>
  );
}

// Nobody is saved yet: Today asks one small question in place of an empty section (Design 3.0). The name typed here
// is carried into the asking flow in memory.
import { useState, type FormEvent } from 'react';
import { useAsk } from '../askStore';
import { useT } from '../i18n';
import { navigate } from '../router';
import { Icon } from './Icon';
import { NightSky } from './NightSky';
import { ArrowIcon, star4 } from './SkyGlyphs';
import n from '../styles/night.module.css';
import s from './TodayInvite.module.css';

const OPEN: readonly (readonly [number, number])[] = [[50, 28], [84, 52], [112, 18], [138, 40]];
const QUIET = [[0, 60, 390, 120]] as const;

export function TodayInvite() {
  const t = useT();
  const [name, setName] = useState('');
  const go = (e: FormEvent) => {
    e.preventDefault();
    useAsk.getState().begin({ name: name.trim(), relation: null, from: 'today' });
    navigate('family', 'new');
  };
  return (
    <>
      <section className={s.card} data-testid="today-invite" aria-labelledby="invite-h">
        <NightSky seed={61} count={26} height={220} opacity={0.8} quiet={QUIET} />
        <svg className={s.stars} width="112" height="66" viewBox="0 0 150 90" aria-hidden="true">
          <path d="M16 62L50 28 84 52 112 18 138 40" fill="none" stroke="#CFC8FF" strokeWidth="1.3" strokeDasharray="1.5 5" strokeLinecap="round" />
          <path d={star4(16, 62, 9)} fill="var(--az-sun)" />
          {OPEN.map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" fill="none" stroke="#CFC8FF" strokeWidth="1.6" />)}
        </svg>
        <h2 className={s.title} id="invite-h">{t('invite.title')}</h2>
        <form onSubmit={go}>
          <label className={s.label} htmlFor="invite-name">{t('invite.label')}</label>
          <div className={s.row}>
            <input id="invite-name" className={s.input} data-testid="invite-name" value={name} autoComplete="off" enterKeyHint="go" placeholder={t('form.namePlaceholder')} onChange={(e) => setName(e.target.value)} />
            <button type="submit" className={s.go} data-testid="invite-go" aria-label={t('invite.go')}><ArrowIcon size={22} /></button>
          </div>
        </form>
      </section>
      <p className={`${n.priv} ${s.private}`}><Icon name="lock" size={16} /><span>{t('form.privacy')}</span></p>
    </>
  );
}

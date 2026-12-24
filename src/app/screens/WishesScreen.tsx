// Wishes, Design 2.0 (handover section 5, design/handoff-2/Wishes.dc.html): a night header with the title and
// intro over a soft wave, the family as person chips, and a bento of living wish cards. Each card is one link to
// its existing route; the marriage card shows the last match only while it is in memory.
import type { CSSProperties } from 'react';
import { seeded } from '../skyShapes';
import { AppHeader } from '../components/AppHeader';
import { Icon } from '../components/Icon';
import { OfflineBanner } from '../components/OfflineBanner';
import { WishCard, type WishId } from '../components/WishCard';
import { useNames } from '../hooks/useEngine';
import { useName, useT } from '../i18n';
import { firstLetter, formatScore } from '../lotus';
import { useMatch } from '../matchStore';
import { useProfiles, type Profile } from '../profiles';
import { hrefFor } from '../router';
import s from './Wishes.module.css';

/** The board's 34 stars over the header, from its fixed seed. */
const STARS = (() => {
  const rnd = seeded(5);
  return Array.from({ length: 34 }, () => ({ x: rnd() * 390, y: rnd() * 170, r: 0.4 + rnd() * 1.2, d: Math.round(rnd() * 3000), tw: 2 + rnd() * 3 }));
})();

const WISHES: WishId[] = ['muhurtham', 'house', 'job', 'income'];

export function WishesScreen() {
  const t = useT();
  const last = useMatch((st) => st.last);
  return (
    <main className={s.main} id="main">
      <section className={s.night}>
        <svg className={s.stars} viewBox="0 0 390 214" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
          {STARS.map((st, i) => (
            <circle key={i} cx={st.x.toFixed(1)} cy={st.y.toFixed(1)} r={st.r.toFixed(2)} className={s.star}
              style={{ animationDelay: `${st.d}ms`, animationDuration: `${st.tw.toFixed(2)}s` }} />
          ))}
        </svg>
        <AppHeader sky />
        <OfflineBanner />
        <h1 className={s.title}>{t('wishes.title')}</h1>
        <p className={s.intro}>{t('wishes.intro')}</p>
        <svg className={s.wave} viewBox="0 0 390 32" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 32V14c40-10 80-14 120-12s90 12 140 10 90-10 130-12v32Z" />
        </svg>
      </section>

      <People />

      <div className={s.grid}>
        <WishCard wish="marriage" title={t('wish.marriage')} subtitle={t('wish.marriageSub')} href={hrefFor('wishes', 'marriage')} delay={200}
          badge={last ? <><span>{formatScore(last.score)}/{last.max}</span><span>{last.a} · {last.b}</span></> : undefined} />
        {WISHES.map((w, i) => (
          <WishCard key={w} wish={w} title={t(`wish.${w}`)} subtitle={t(`wish.${w}Sub`)} href={hrefFor('wishes', w)} delay={280 + i * 80} />
        ))}
      </div>

      <p className={s.privacy}>
        <span className={s.lock}><Icon name="lock" size={20} /></span>
        {t('privacy.line')}
      </p>
    </main>
  );
}

/** Everyone saved on this phone: tap to make them the active person (Today's "your day" follows), or add one. */
function People() {
  const t = useT();
  const profiles = useProfiles((st) => st.profiles);
  const activeId = useProfiles((st) => st.activeId);
  const setActive = useProfiles((st) => st.setActive);
  return (
    <div className={s.people} role="group" aria-label={t('family.title')}>
      {profiles.map((p, i) => (
        <button key={p.id} type="button" className={s.person} aria-pressed={p.id === activeId} onClick={() => void setActive(p.id)}
          style={{ '--av': i % 2 ? 'var(--az-person-2)' : 'var(--az-kumkum)' } as CSSProperties}>
          <span className={s.av} aria-hidden="true">{firstLetter(p.name)}</span>
          <span className={s.who}><span>{p.name}</span><Star p={p} /></span>
        </button>
      ))}
      <a className={profiles.length ? s.add : `${s.add} ${s.addWide}`} href={hrefFor('family', 'new')} aria-label={profiles.length ? t('family.add') : undefined}>
        <Icon name="plus" size={18} />
        {profiles.length ? null : <span>{t('family.add')}</span>}
      </a>
    </div>
  );
}

/** Birth star from the chart; with a name only, the name's nakshatra (one or more candidates), labelled as such. */
function Star({ p }: { p: Profile }) {
  const t = useT();
  const names = useNames();
  const name = useName();
  if (!names) return null;
  const d = p.derived ?? {};
  const list = d.nakshatra ? [d.nakshatra] : (d.namaNakshatra ?? []);
  const text = list.map((n) => names.nakshatras[n - 1]).filter(Boolean).map((x) => name(x!)).join(' / ');
  if (!text) return null;
  return <span className={s.star2}>{d.nakshatra ? text : `${t('reveal.nama')}: ${text}`}</span>;
}

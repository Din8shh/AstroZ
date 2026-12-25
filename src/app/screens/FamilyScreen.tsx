// Family (Design 3.0, boards Kolam-*): everyone saved on this phone, as one kolam in the sky and as a list on the paper.
import { useEffect, useRef, useState } from 'react';
import { AnswerSky, Heading, Paper } from '../components/Answer';
import { ElderSheet } from '../components/ElderSheet';
import { Icon } from '../components/Icon';
import { Kolam } from '../components/Kolam';
import { initialOf } from '../components/ProfileChip';
import { useNames } from '../hooks/useEngine';
import { useName, useT } from '../i18n';
import { approxKey, relationChoice, useProfiles, type Profile } from '../profiles';
import { hrefFor } from '../router';
import o3 from '../components/Outlook.module.css';
import s from './Family.module.css';

/** Who was in the kolam when it was last on screen. */
let known: Set<string> | null = null;

const waiting = (p: Profile) => !p.birth?.timeKnown;

export function FamilyScreen() {
  const t = useT();
  const profiles = useProfiles((st) => st.profiles);
  const loaded = useProfiles((st) => st.loaded);
  const [elder, setElder] = useState<Profile | null>(null);
  const [fresh] = useState(() => (known ? profiles.find((p) => !known!.has(p.id))?.id : undefined));
  useEffect(() => { if (loaded) known = new Set(profiles.map((p) => p.id)); }, [loaded, profiles]);
  const none = loaded && !profiles.length;
  const list = useRef<HTMLUListElement>(null);
  /** From the count in the kolam to the first person it stands for. */
  const toRest = (n: number) => {
    const row = list.current?.children[n]?.querySelector('a');
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'center' });
  };
  const add = (
    <>
      <a className={s.add} href={hrefFor('family', 'new')} data-testid="family-add"><Icon name="plus" size={20} />{t('family.add')}</a>
      <p className={s.privacy}><Icon name="lock" size={18} /><span>{t('family.privacy')}</span></p>
    </>
  );
  return (
    <main className={o3.screen} id="main">
      <AnswerSky tone="family">
        <header className={s.head}><h1>{t('family.title')}</h1></header>
        {none ? <p className={s.first}>{t('kolam.none')}</p> : null}
        <div className={s.kolam} data-none={none || undefined}>
          <Kolam people={profiles.map((p) => ({ id: p.id, name: p.name, open: waiting(p) }))} fresh={fresh} onRest={toRest} />
        </div>
        {profiles.some(waiting) ? <p className={s.line} data-testid="kolam-line">{t('kolam.open')}</p> : null}
      </AnswerSky>
      <Paper>
        {none ? (
          <section className={s.group} aria-labelledby="fl">
            <Heading id="fl">{t('kolam.none.h')}</Heading>
            <p className={s.text}>{t('kolam.none.p')}</p>
            {add}
          </section>
        ) : (
          <>
            <section aria-label={t('family.listLabel')}>
              <ul ref={list} className={s.list} data-testid="family-list">
                {profiles.map((p) => <Person key={p.id} p={p} onElder={() => setElder(p)} />)}
              </ul>
            </section>
            <section className={s.group}>{add}</section>
          </>
        )}
      </Paper>
      {elder ? <ElderSheet relation={relationChoice(elder)} gender={elder.gender} onClose={() => setElder(null)} /> : null}
    </main>
  );
}

function Person({ p, onElder }: { p: Profile; onElder: () => void }) {
  const t = useT();
  const name = useName();
  const names = useNames();
  const d = p.derived ?? {};
  const nak = d.nakshatra && names?.nakshatras[d.nakshatra - 1];
  const rasi = d.rasi && names?.rasisCompound[d.rasi - 1];
  const lagna = p.birth?.timeKnown && d.lagna ? names?.rasisCompound[d.lagna - 1] : undefined;
  const stars = p.nameStar ? [p.nameStar.nakshatra] : d.namaNakshatra;
  const nama = stars?.map((n) => names?.nakshatras[n - 1]).filter(Boolean).map((x) => name(x!)).join(' / ');
  const rel = t(`rel.${relationChoice(p)}`);
  return (
    <li>
      <a className={s.row} href={hrefFor('family', p.id, 'reveal')} data-testid="person-row">
        <span className={s.avatar} data-open={(p.birth && waiting(p)) || undefined} aria-hidden="true">{initialOf(p.name)}</span>
        <span className={s.words}>
          <b>{p.name}{rel === p.name ? null : <span> · {rel}</span>}</b>
          <span>{p.birth
            ? [nak && name(nak), rasi && t('family.rasi', { rasi: name(rasi) }), lagna && t('family.lagna', { lagna: name(lagna) }), approxKey(p.birth) && t('approx')].filter(Boolean).join(' · ')
            : t('family.nameOnly', { nakshatra: nama || '—' })}</span>
        </span>
        <Icon name="chevron-right" size={20} />
      </a>
      {!p.birth ? <a className={s.ask} href={hrefFor('family', p.id, 'edit')} data-testid="add-birth"><Icon name="plus" size={18} /><span>{t('family.addBirth')}</span></a>
        : waiting(p) ? <button type="button" className={s.ask} data-testid="ask-elder" onClick={onElder}><Icon name="clock" size={18} /><span>{t('ask.elder.time')}</span></button> : null}
    </li>
  );
}

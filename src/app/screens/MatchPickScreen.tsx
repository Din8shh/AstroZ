// Marriage · who is being matched (Design 3.0, boards Pick-*): two places in the night sky, filled from the people on
// this phone or by quick add over the same screen, or two names for a names-only match.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { LangToggle } from '../components/LangToggle';
import { MatchOrbs, type Orb } from '../components/MatchOrbs';
import { NightSky } from '../components/NightSky';
import { initialOf } from '../components/ProfileChip';
import { QuickAdd, type QuickPreview } from '../components/QuickAdd';
import { ArrowIcon } from '../components/ArrowIcon';
import { BackIcon } from '../components/SkyGlyphs';
import { useNameStar } from '../hooks/useBirthSky';
import { usePlace } from '../hooks/useDay';
import { useNames } from '../hooks/useEngine';
import { useName, useT } from '../i18n';
import { useMatch, type Slot } from '../matchStore';
import { approxKey, useProfiles, type Profile } from '../profiles';
import { hrefFor, navigate } from '../router';
import { useSettings } from '../store/settings';
import n from '../styles/night.module.css';
import s from './MatchPick.module.css';

const QUIET = [[0, 0, 390, 420]] as const;

export function MatchPickScreen() {
  const t = useT();
  const m = useMatch();
  const names = useNames();
  const word = useName();
  const home = usePlace(useSettings((st) => st.homePlaceId));
  // Select the stable array, then filter: a selector that returns a new array re-renders forever.
  const all = useProfiles((st) => st.profiles);
  const profiles = useMemo(() => all.filter((p) => p.birth), [all]);
  const bride = profiles.find((p) => p.id === m.brideId);
  const groom = profiles.find((p) => p.id === m.groomId);
  const [quick, setQuick] = useState<Slot | null>(null);
  const [preview, setPreview] = useState<QuickPreview | null>(null);

  // First visit: put a woman and a man from the phone into the slots.
  useEffect(() => {
    if (quick) return; // someone being added goes where they were asked for
    if (!m.brideId) { const f = profiles.find((p) => p.gender === 'f' && p.id !== m.groomId); if (f) m.assign('bride', f.id); }
    if (!m.groomId) { const g = profiles.find((p) => p.gender === 'm' && p.id !== m.brideId); if (g) m.assign('groom', g.id); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiles.length]);

  const free: Slot | null = !bride ? 'bride' : !groom ? 'groom' : null;
  const tap = (p: Profile) => {
    if (p.id === m.brideId) return m.assign('bride', null);
    if (p.id === m.groomId) return m.assign('groom', null);
    m.assign(free ?? (p.gender === 'm' ? 'groom' : 'bride'), p.id);
  };
  const add = (slot: Slot) => { setPreview(null); setQuick(slot); };
  const saved = (p: Profile) => {
    // A name alone is matched by names, so the other person's name comes along.
    if (!p.birth) { const other = quick === 'bride' ? groom : bride; if (other) m.setName(quick === 'bride' ? 'groom' : 'bride', other.name); }
    m.bring(p, quick!);
  };
  const see = () => navigate('wishes', 'marriage', 'result');

  const starOf = (p: Profile): Pick<Orb, 'name' | 'nakshatra' | 'sub'> => {
    const d = p.derived, nak = d?.nakshatra;
    return { name: p.name, nakshatra: nak, sub: nak && names ? `${word(names.nakshatras[nak - 1]!)}${d.pada && p.birth?.timeKnown ? ` · ${d.pada}` : ''}` : undefined };
  };
  const orb = (slot: Slot, p: Profile | undefined): Orb => {
    const label = t(slot === 'bride' ? 'match.bride' : 'match.groom');
    if (quick === slot) return preview ? { label, ...preview } : { label, hot: true, onAdd: () => undefined, addLabel: t('family.add') };
    return p ? { label, ...starOf(p) } : { label, hot: !quick && slot === free, onAdd: () => add(slot), addLabel: t('family.add') };
  };

  const header = (
    <header className={`${n.hd} ${s.head}`}>
      <a className={n.rnd} href={hrefFor('wishes')} aria-label={t('nav.back')}><BackIcon /></a>
      <h1 className={s.title}>{t('match.title')}</h1>
      <LangToggle />
    </header>
  );
  const basis = (
    <div className={s.basis} role="radiogroup" aria-label={t('match.modeLabel')}>
      {(['chart', 'names'] as const).map((b) => (
        <button key={b} type="button" role="radio" aria-checked={m.basis === b} onClick={() => m.setBasis(b)}>{t(b === 'chart' ? 'match.byCharts' : 'match.byNames')}</button>
      ))}
    </div>
  );
  const cta = (ready: boolean, onIncomplete: () => void) => (
    <button type="button" className={n.go} aria-disabled={!ready || undefined} data-testid="match-cta" onClick={() => (ready ? see() : onIncomplete())}>{t('match.cta')}<ArrowIcon /></button>
  );
  const privacy = <p className={n.priv}><Icon name="lock" size={16} /><span>{t('form.privacy')}</span></p>;

  if (m.basis === 'names') {
    return (
      <div className={`${n.sky} ${n.night} ${s.screen}`}>
        <NightSky seed={91} quiet={QUIET} />
        {header}
        {basis}
        <NamesOnly cta={cta} />
        <div className={`${n.foot} ${n.mid} ${s.namesFoot}`}>{privacy}</div>
      </div>
    );
  }
  return (
    <div className={`${n.sky} ${n.night} ${s.screen}`} data-quick={quick ? (preview?.done ? 'done' : 'open') : undefined}>
      <NightSky seed={91} quiet={QUIET} />
      {header}
      {quick ? null : basis}
      <div className={s.orbs}><MatchOrbs bride={orb('bride', bride)} groom={orb('groom', groom)} size={!quick ? 126 : preview?.done ? 124 : 96} joined={!!bride && !!groom && (!quick || !!preview?.done)} /></div>
      {quick ? <QuickAdd slot={quick} home={home} onPreview={setPreview} onSaved={saved} onClose={() => { setQuick(null); setPreview(null); }} /> : null}
      <main className={`${n.sheet} ${s.sheet}`} id="main">
        {profiles.length ? (
          <>
            <h2 className={`${n.t14} ${n.b6} ${n.mut}`} id="pick-h">{t('match.savedPeople')}</h2>
            <div className={n.chips} role="group" aria-labelledby="pick-h">
              {profiles.map((p) => {
                const on = p.id === m.brideId || p.id === m.groomId;
                return (
                  <button key={p.id} type="button" className={`${n.chip} ${s.person}`} aria-pressed={on} onClick={() => tap(p)}>
                    <span className={s.av} aria-hidden="true">{on ? <Icon name="check" size={18} /> : initialOf(p.name)}</span>
                    <span className={s.who}>{p.name}{approxKey(p.birth) ? <small>{t('approx')}</small> : null}</span>
                  </button>
                );
              })}
              {free
                ? <button type="button" className={`${n.chip} ${n.dashed}`} data-testid="pick-add" onClick={() => add(free)}><Icon name="plus" size={18} />{t('family.add')}</button>
                : <a className={`${n.chip} ${n.dashed}`} data-testid="pick-add" href={hrefFor('family', 'new')}><Icon name="plus" size={18} />{t('family.add')}</a>}
            </div>
          </>
        ) : (
          <>
            <h2 className={n.h2}>{t('match.pickTwo')}</h2>
            <button type="button" className={`${n.chip} ${n.dashed} ${s.wide}`} data-testid="pick-add" onClick={() => add('bride')}><Icon name="plus" size={18} />{t('match.bride')}</button>
            <button type="button" className={`${n.chip} ${n.dashed} ${s.wide}`} onClick={() => add('groom')}><Icon name="plus" size={18} />{t('match.groom')}</button>
          </>
        )}
        <p className={`${n.t14} ${n.mut} ${s.note}`}>{t('match.timeNote')}</p>
        <div className={s.end}>{cta(!!bride && !!groom, () => { if (free) add(free); })}</div>
        {privacy}
      </main>
    </div>
  );
}

/** Names only: each name lights its own star while it is typed; the first sound can fit more than one. */
function NamesOnly({ cta }: { cta: (ready: boolean, onIncomplete: () => void) => ReactNode }) {
  const t = useT();
  const word = useName();
  const m = useMatch();
  const bride = useNameStar(m.brideName).nama, groom = useNameStar(m.groomName).nama;
  const orb = (label: string, name: string, nama: typeof bride, choice: number): Orb => {
    const star = nama?.candidates[choice] ?? nama?.candidates[0];
    return name.trim() ? { label, name: name.trim(), nakshatra: star?.nakshatra, sub: star ? `“${nama!.aksharam}” · ${word(star.name)}` : undefined } : { label };
  };
  const field = (slot: Slot, value: string, nama: typeof bride, choice: number) => (
    <div className={s.nameField}>
      <label className={`${n.t14} ${n.b6}`} htmlFor={`name-${slot}`}>{t(slot === 'bride' ? 'match.bride' : 'match.groom')}</label>
      <input id={`name-${slot}`} data-testid={`name-${slot}`} className={`${n.big} ${s.nameInput}`} value={value} autoComplete="off" autoCapitalize="words" spellCheck={false}
        placeholder={t('form.namePlaceholder')} onChange={(e) => m.setName(slot, e.target.value)} />
      {nama && nama.candidates.length > 1 ? (
        <div className={`${n.chips} ${s.choices}`} role="radiogroup" aria-label={t('reveal.nama')}>
          {nama.candidates.map((c, i) => <button key={`${c.nakshatra}-${c.pada}`} type="button" role="radio" aria-checked={i === choice} className={n.chip} onClick={() => m.setChoice(slot, i)}>{word(c.name)} · {c.pada}</button>)}
        </div>
      ) : null}
    </div>
  );
  const missing = !m.brideName.trim() ? 'bride' : !m.groomName.trim() ? 'groom' : null;
  return (
    <main className={n.ask} id="main">
      {field('bride', m.brideName, bride, m.brideChoice)}
      {field('groom', m.groomName, groom, m.groomChoice)}
      <div className={s.namesCta}>{cta(!missing, () => document.getElementById(`name-${missing}`)?.focus())}</div>
      <section className={s.namesSky} data-testid="sky-reply" aria-live="polite">
        <MatchOrbs bride={orb(t('match.bride'), m.brideName, bride, m.brideChoice)} groom={orb(t('match.groom'), m.groomName, groom, m.groomChoice)} size={118} joined={!missing} />
        <p className={n.t14}>{t('match.peruApprox')}</p>
      </section>
    </main>
  );
}

// First run (Design 2.0 Onboarding board): a muggu draws itself under the night sky, then the reader picks
// a language. Shown once, before Today; choosing saves the language in settings. Both languages are on
// screen at once, because the reader has not chosen yet.
import { useState } from 'react';
import { MugguBloom } from '../components/Muggulu';
import { translate } from '../i18n';
import { seeded } from '../skyShapes';
import { useSettings } from '../store/settings';
import type { Lang } from '../types';
import s from './Welcome.module.css';

/** The board's 70 stars, from its fixed seed. */
const STARS = (() => {
  const rnd = seeded(11);
  return Array.from({ length: 70 }, () => ({ x: rnd() * 390, y: rnd() * 844, r: 0.4 + rnd() * 1.3, d: Math.round(rnd() * 4000), tw: 2 + rnd() * 3.5 }));
})();

const Arrow = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

export function WelcomeScreen({ onChoose }: { onChoose: (lang: Lang) => void }) {
  const lang = useSettings((st) => st.lang);
  const t = (key: Parameters<typeof translate>[1]) => translate(lang, key);
  const [run, setRun] = useState(0);
  return (
    <main className={s.screen} id="main" data-testid="welcome">
      <svg className={s.stars} viewBox="0 0 390 844" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
        {STARS.map((st, i) => (
          <circle key={i} cx={st.x.toFixed(1)} cy={st.y.toFixed(1)} r={st.r.toFixed(2)} className={s.star}
            style={{ animationDelay: `${st.d}ms`, animationDuration: `${st.tw.toFixed(2)}s` }} />
        ))}
      </svg>
      <span className={s.shoot} aria-hidden="true" />
      <button type="button" className={s.replay} aria-label={t('welcome.replay')} onClick={() => setRun((r) => r + 1)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
      </button>

      <div className={s.muggu}><MugguBloom key={run} size="var(--muggu)" /></div>

      <div className={s.brand}>
        <div className={s.wordRow}>
          <h1 className={s.word} lang="te">{translate('te', 'app.name')}</h1>
          <svg className={s.diya} width="26" height="40" viewBox="0 0 26 40" aria-hidden="true">
            <path d="M13 2C8 10 6 15 6 19a7 7 0 0 0 14 0c0-4-2-9-7-17Z" className={s.flame} />
            <path d="M13 10c-2 4-3 6-3 8a3 3 0 0 0 6 0c0-2-1-4-3-8Z" className={`${s.flame} ${s.flameCore}`} />
            <path d="M3 30h20l-3 7H6Z" fill="#C8102E" /><path d="M1 28h24" stroke="#F5C43A" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        </div>
        <p className={s.latin} lang="en">{translate('en', 'app.name')}</p>
        <p className={s.taglineTe} lang="te">{translate('te', 'welcome.tagline')}</p>
        <p className={s.taglineEn} lang="en">{translate('en', 'welcome.tagline')}</p>
      </div>

      <div className={s.choose} role="group" aria-labelledby="welcome-lang">
        <p className={s.label} id="welcome-lang">{t('lang.groupLabel')}</p>
        <button type="button" lang="te" className={`${s.choice} ${s.te}`} onClick={() => onChoose('te')}>
          <span className={s.shimmer} aria-hidden="true" />
          <span className={s.choiceName}>{translate('te', 'lang.te')}</span>
          <Arrow />
        </button>
        <button type="button" lang="en" className={`${s.choice} ${s.en}`} onClick={() => onChoose('en')}>
          <span className={s.choiceName}>{translate('en', 'lang.en')}</span>
          <Arrow />
        </button>
        <p className={s.privacy}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          {t('privacy.line')}
        </p>
      </div>
    </main>
  );
}

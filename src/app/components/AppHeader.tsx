import { useT } from '../i18n';
import { useSettings } from '../store/settings';
import { LangToggle } from './LangToggle';
import s from './AppHeader.module.css';

/** Design 2.0 wordmark glyph: two petals drawing themselves around a kumkum bindu. */
function Glyph() {
  return (
    <svg className={s.glyph} width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <g fill="none" stroke="var(--az-sun)" strokeWidth="1.6" strokeLinecap="round">
        <path className={s.draw} d="M14 3 C20 8 20 20 14 25 C8 20 8 8 14 3 Z" />
        <path className={s.draw} style={{ animationDelay: '300ms' }} d="M3 14 C8 8 20 8 25 14 C20 20 8 20 3 14 Z" />
      </g>
      <circle cx="14" cy="14" r="2.2" fill="#E5484D" />
    </svg>
  );
}

/** The app header. `sky`: over the Today sky, text and chips take the sky's tone (set by the parent). */
export function AppHeader({ sky = false }: { sky?: boolean }) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const elder = useSettings((st) => st.elderText);
  const setElder = useSettings((st) => st.setElderText);
  const glyph = lang === 'te' ? 'అ+' : 'A+';
  return (
    <header className={sky ? `${s.header} ${s.sky}` : s.header}>
      <span className={s.brand}><Glyph />{t('app.name')}</span>
      <div className={s.tools}>
        {/* design/handoff TodayTeOffline: the "అ+" larger-text button next to the language toggle */}
        {/* The name starts with the visible "అ+" / "A+", so voice control users can say what they see (WCAG 2.5.3). */}
        <button type="button" className={s.elder} aria-pressed={elder} aria-label={`${glyph} ${t('header.elder')}`} onClick={() => setElder(!elder)}>
          <span aria-hidden="true" lang={lang}>{glyph}</span>
        </button>
        <LangToggle />
      </div>
    </header>
  );
}

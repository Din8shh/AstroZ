// Settings (Design 3.0, boards More-*): display (language, default city, larger text, theme), your data, method, a note
// (disclaimer), about (version, privacy, free remedies only, source code — AGPL §13).
import { useRef, useState, type ReactNode } from 'react';
import pkg from '../../../package.json';
import { AnswerSky, Heading, More, Paper } from '../components/Answer';
import { CityPicker } from '../components/CityPicker';
import { Icon } from '../components/Icon';
import { LangToggle } from '../components/LangToggle';
import o3 from '../components/Outlook.module.css';
import { Segments } from '../components/Segments';
import { Sheet } from '../components/Sheet';
import { SwitchRow } from '../components/SwitchRow';
import { usePlace } from '../hooks/useDay';
import { useT } from '../i18n';
import { placeLabel } from '../places';
import { useKept } from '../keptStore';
import { exportJson, useProfiles } from '../profiles';
import { hrefFor } from '../router';
import { useSettings } from '../store/settings';
import type { Theme } from '../types';
import n from '../styles/night.module.css';
import s from './More.module.css';

export const SOURCE_URL = 'https://github.com/Din8shh/AstroZ';

/** "More" tab opens Settings (docs/design-mapping.md §4.5). */
export function MoreScreen() {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const elder = useSettings((st) => st.elderText);
  const setElder = useSettings((st) => st.setElderText);
  const theme = useSettings((st) => st.theme);
  const setTheme = useSettings((st) => st.setTheme);
  const setHome = useSettings((st) => st.setHomePlaceId);
  const home = usePlace(useSettings((st) => st.homePlaceId));
  const profiles = useProfiles((st) => st.profiles);
  const deleteAll = useProfiles((st) => st.deleteAll);
  const kept = useKept((st) => st.items);
  const nothing = !profiles.length && !kept.length;
  const [asking, setAsking] = useState(false);
  const data = useRef<HTMLElement>(null);

  const exportFile = () => {
    const blob = new Blob([exportJson(profiles, kept)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astroz-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const confirmDelete = async () => {
    await deleteAll();
    setAsking(false);
    // The button that opened the sheet has nothing left to delete: the reader stays at the same part of the page.
    requestAnimationFrame(() => data.current?.focus());
  };

  return (
    <main className={o3.screen} id="main">
      <AnswerSky tone="more">
        <header className={s.head}><h1>{t('settings.title')}</h1></header>
        <p className={s.intro}>{t('settings.intro')}</p>
      </AnswerSky>
      <Paper>
        <Group id="g1" title={t('settings.display')}>
          <li className={s.inline}><Two id="lang-l" title={t('settings.language')} sub={t('settings.languageSub')} /><LangToggle /></li>
          <li>
            <Two title={t('settings.city')} sub={t('settings.citySub', { city: placeLabel(home, lang) })} />
            <div className={s.act}><CityPicker place={home} onChange={(p) => setHome(p.id)} /></div>
          </li>
          <li>
            <SwitchRow paper testId="elder-switch" title={t('settings.elder')} sub={t('settings.elderSub')} on={elder} onChange={setElder} />
            <div className={s.preview} aria-hidden="true">
              <span>{t('settings.elderPreview')}</span>
              <span className={`${s.sample} az-elder`}>{t('settings.elderSample')} <b className="az-times">09:11 – 10:36</b></span>
            </div>
          </li>
          <li>
            <Two id="theme-l" title={t('settings.theme')} />
            <div className={s.act}><Segments name="theme" labelledBy="theme-l" first value={theme} onChange={setTheme} options={(['system', 'light', 'dark'] as Theme[]).map((id) => ({ id, text: t(`settings.theme.${id}`) }))} /></div>
          </li>
        </Group>

        <Group id="g2" title={t('settings.yourData')} focus={data}>
          <li>
            <Two title={t('settings.export')} sub={t('settings.exportSub')} />
            <button type="button" className={s.btn} data-testid="export" onClick={exportFile} disabled={nothing}><Icon name="share" size={19} />{t('settings.export')}</button>
          </li>
          <li>
            <Two title={t('settings.deleteAll')} sub={t('settings.deleteSub')} />
            <button type="button" className={`${s.btn} ${s.danger}`} data-testid="delete-all" onClick={() => setAsking(true)} disabled={nothing}><Icon name="close" size={19} />{t('settings.deleteAll')}</button>
          </li>
        </Group>

        <Group id="g3" title={t('settings.method')}>
          <li>
            <Two title={t('settings.methodTitle')} />
            <ul className={s.bullets}>
              {(['settings.method1', 'settings.method2', 'settings.method3', 'settings.method4'] as const).map((k) => <li key={k}>{t(k)}</li>)}
            </ul>
            <More href={hrefFor('more', 'method')} testId="method-link">{t('settings.methodMore')}</More>
          </li>
        </Group>

        <Group id="g4" title={t('settings.note')}>
          <li>
            <p className={s.note}>{t('disclaimer.body')}</p>
            <More href={hrefFor('more', 'disclaimer')} testId="disclaimer-link">{t('settings.readDisclaimer')}</More>
          </li>
        </Group>

        <Group id="g5" title={t('settings.about')}>
          <li><Two title={t('app.name')} sub={t('settings.version', { version: pkg.version })} /></li>
          <li><a className={s.go} href={hrefFor('more', 'privacy')}><Two title={t('settings.privacy')} sub={t('settings.privacySub')} /><Icon name="chevron-right" size={20} /></a></li>
          <li><Two title={t('settings.freeOnly')} sub={t('settings.freeOnlySub')} /></li>
          <li><a className={s.go} href={SOURCE_URL} target="_blank" rel="noopener noreferrer" data-testid="source-link"><Two title={t('settings.source')} sub={t('settings.sourceSub')} /><Icon name="chevron-right" size={20} /></a></li>
        </Group>
      </Paper>
      {asking ? (
        <Sheet labelledBy="delete-h" alert="delete-p" testId="delete-sheet" closeLabel={t('form.close')} initialFocus="[data-testid=delete-export]" onClose={() => setAsking(false)}>
          <h2 className={n.h2} id="delete-h">{t('settings.deleteAll')}</h2>
          <p className={s.ask} id="delete-p">{t('settings.deleteSub')}</p>
          <button type="button" className={n.go} data-testid="delete-export" onClick={exportFile}><Icon name="share" size={20} />{t('settings.export')}</button>
          <button type="button" className={`${n.sec} ${s.confirm}`} data-testid="delete-confirm" onClick={() => void confirmDelete()}><Icon name="close" size={20} />{t('settings.deleteAll')}</button>
          <button type="button" className={`${n.txt} ${s.cancel}`} data-testid="delete-cancel" onClick={() => setAsking(false)}>{t('form.close')}</button>
        </Sheet>
      ) : null}
    </main>
  );
}

const Group = ({ id, title, focus, children }: { id: string; title: string; focus?: React.Ref<HTMLElement>; children: ReactNode }) => (
  <section ref={focus} tabIndex={focus ? -1 : undefined} className={s.group} aria-labelledby={id}><Heading id={id}>{title}</Heading><ul>{children}</ul></section>
);
const Two = ({ id, title, sub }: { id?: string; title: string; sub?: string }) => (
  <span className={s.two}><b id={id}>{title}</b>{sub ? <span>{sub}</span> : null}</span>
);

import { useState } from 'react';
import { useT } from '../i18n';
import { useInstall } from '../install';
import { Icon } from './Icon';
import { Sheet } from './Sheet';
import { AppMark, IosAddIcon, IosShareIcon } from './SkyGlyphs';
import n from '../styles/night.module.css';
import s from './InstallOffer.module.css';

/** One line at the end of the first Reveal. On an iPhone, Add opens the two steps instead of a prompt. */
export function InstallOffer({ onDone }: { onDone: () => void }) {
  const t = useT();
  const { event, how } = useInstall();
  const [steps, setSteps] = useState(false);
  const add = async () => {
    if (how === 'safari') { setSteps(true); return; }
    onDone();
    await event?.prompt().catch(() => undefined);
    useInstall.setState({ event: null, how: null }); // a prompt can be used only once
  };
  return (
    <>
      <section className={s.offer} data-testid="install-offer" aria-labelledby="install-h">
        <AppMark size={38} />
        <div className={s.words}>
          <h2 id="install-h">{t('install.title')}</h2>
          <p>{t('install.sub')}</p>
        </div>
        <button type="button" className={`${n.sec} ${s.add}`} onClick={add}>{t('install.yes')}</button>
        <button type="button" className={s.no} aria-label={t('install.no')} onClick={onDone}><Icon name="close" size={18} /></button>
      </section>
      {steps ? (
        <Sheet labelledBy="install-steps-h" testId="install-steps" closeLabel={t('form.close')} onClose={() => setSteps(false)}>
          <div className={s.top}>
            <AppMark size={48} />
            <h2 className={n.h2} id="install-steps-h">{t('install.title')}</h2>
          </div>
          <ol className={s.steps}>
            <li><span className={s.no1} aria-hidden="true">1</span><span className={s.icon}><IosShareIcon /></span><span>{t('install.ios1')}</span></li>
            <li><span className={s.no1} aria-hidden="true">2</span><span className={s.icon}><IosAddIcon /></span><span>{t('install.ios2')}</span></li>
          </ol>
          <button type="button" className={n.go} data-testid="install-done" onClick={onDone}>{t('install.ok')}</button>
        </Sheet>
      ) : null}
    </>
  );
}

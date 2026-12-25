import { useSyncExternalStore } from 'react';
import { useT } from '../i18n';
import { Icon } from './Icon';
import s from './OfflineBanner.module.css';

function subscribe(cb: () => void) {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); };
}

export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);

export function OfflineBanner() {
  const online = useOnline();
  const t = useT();
  if (online) return null;
  return (
    <div className={s.banner} role="status" data-testid="offline-banner">
      <span className={s.icon}><Icon name="offline" /></span>
      <div className={s.text}>
        <span className={s.title}>{t('offline.title')}</span>
        <span className={s.body}>{t('offline.body')}</span>
      </div>
    </div>
  );
}

/** The same in a few words beside the town on Today, where everything works without a network (Design 3.0). */
export function OfflineNote({ short, className }: { /** Room for one word only. */ short: boolean; className: string | undefined }) {
  const online = useOnline();
  const t = useT();
  if (online) return null;
  const words = t('offline.title');
  const first = words.split(' — ')[0]!;
  return (
    <span className={className} role="status" data-testid="offline-note">
      <Icon name="offline" size={17} />
      <span className={short ? 'az-sr' : s.full}>{words}</span>
      <span className={short ? undefined : s.first} aria-hidden="true">{first}</span>
    </span>
  );
}

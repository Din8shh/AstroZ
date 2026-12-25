// How a person's day looks, by shape first and colour second (Design 3.0): a full leaf with a tick, a half-filled ring,
// an open ring. There is no red mark. The word always goes with it, in the label or beside it.
import type { DayMark as Mark } from '../../engine/api';
import type { MessageKey } from '../i18n';

export const MARK_KEY: Record<Mark, MessageKey> = { good: 'status.good', mixed: 'status.mixed', gentle: 'glance.gentle' };

export function DayMark({ mark, size = 18 }: { mark: Mark; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden="true">
      {mark === 'good' ? (
        <>
          <circle cx="9" cy="9" r="8" fill="var(--az-leaf-ink)" stroke="var(--az-bg)" strokeWidth="2" />
          <path d="M5.6 9.2l2.4 2.4 4.4-4.8" fill="none" stroke="var(--az-bg)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="9" cy="9" r="8" fill="var(--az-bg)" stroke="var(--az-bg)" strokeWidth="2" />
          <circle cx="9" cy="9" r="5.8" fill="none" stroke={mark === 'mixed' ? 'var(--az-caution-ink)' : 'var(--az-ink)'} strokeWidth="1.8" />
          {mark === 'mixed' ? <path d="M9 3.2a5.8 5.8 0 0 1 0 11.6z" fill="var(--az-caution-ink)" /> : null}
        </>
      )}
    </svg>
  );
}

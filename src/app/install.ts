// "Keep AstroZ on this phone" (Design 3.0): offered once, after the first person's chart, and only where it can be
// done: the browser's own install prompt, or Safari on an iPhone or iPad, which has none and needs two taps.
import { create } from 'zustand';
import { isStandalone } from './pwa';

/** Chromium's event; not in TypeScript's DOM types. */
type InstallPrompt = Event & { prompt: () => Promise<unknown> };

type State = { event: InstallPrompt | null; how: 'prompt' | 'safari' | null };
export const useInstall = create<State>()(() => ({ event: null, how: null }));

/** Safari itself: other browsers on an iPhone have no "Add to Home Screen" in the same place. */
export function isIosSafari(ua: string, touchPoints: number): boolean {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  return ios && /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPT\/|OPiOS|GSA\/|DuckDuckGo/.test(ua);
}

export function initInstall(): void {
  if (isStandalone()) return;
  if (isIosSafari(navigator.userAgent, navigator.maxTouchPoints)) useInstall.setState({ how: 'safari' });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // we ask at a better moment than the first page load
    useInstall.setState({ event: e as InstallPrompt, how: 'prompt' });
  });
  window.addEventListener('appinstalled', () => useInstall.setState({ event: null, how: null }));
}

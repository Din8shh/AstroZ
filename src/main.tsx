import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './app/styles/tokens.css';
import './app/styles/base.css';
import './app/styles/motion.css';
import { CLOCK_FONT } from './app/styles/clock-font';
import { App, prefetchTabs } from './app/App';
import { useSettings } from './app/store/settings';
import { useProfiles } from './app/profiles';
import { useKept } from './app/keptStore';
import { useMatch } from './app/matchStore';
import { initInstall } from './app/install';
import { registerPwa } from './app/pwa';
import { initEngine } from './engine/client';

const root = document.getElementById('root');
if (!root) throw new Error('#root missing');

const settingsReady = useSettings.getState().load();
void useProfiles.getState().load();
void useKept.getState().load();
void useMatch.getState().loadPair();
initInstall();
// Let the static shell in index.html paint first, then mount the app after one painted frame (~16–32 ms):
// the first paint never waits for React, on fast and slow devices alike. The mount also waits (at most
// 300 ms) for the saved settings, so the first screen is already in the reader's language, and a first
// run opens on Welcome without Today flashing first; and for the 2 KB digit fonts of the wheel's clock and the
// large date (clock-font.ts), so Today's largest texts paint in their first frame.
const shellPainted = new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
const clockFont = 'FontFace' in window
  ? Promise.all(Object.entries(CLOCK_FONT).map(([weight, data]) => {
      const face = new FontFace('AstroZ Clock', `url(data:font/woff2;base64,${data})`, { weight, unicodeRange: 'U+0020, U+0030-003A' });
      document.fonts.add(face);
      return face.load();
    })).then(() => undefined, () => undefined)
  : undefined;
const readyOrTimeout = Promise.race([Promise.all([settingsReady, clockFont]), new Promise<void>((done) => setTimeout(done, 300))]);
void Promise.all([shellPainted, readyOrTimeout]).then(() => {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  registerPwa();
});

// Warm the engine worker once the page has loaded, so the first reading is instant; then fetch the other tabs'
// code (not part of the first download), so switching tabs never waits.
window.addEventListener('load', () => {
  initEngine().catch((err: unknown) => console.error('engine init failed', err));
  setTimeout(prefetchTabs, 1000);
}, { once: true });

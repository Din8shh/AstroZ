import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './app/styles/tokens.css';
import './app/styles/base.css';
import './app/styles/motion.css';
import { App } from './app/App';
import { useSettings } from './app/store/settings';
import { useProfiles } from './app/profiles';
import { registerPwa } from './app/pwa';
import { initEngine } from './engine/client';

const root = document.getElementById('root');
if (!root) throw new Error('#root missing');

const settingsReady = useSettings.getState().load();
void useProfiles.getState().load();
// Let the static shell in index.html paint first, then mount the app after one painted frame (~16–32 ms):
// the first paint never waits for React, on fast and slow devices alike. The mount also waits (at most
// 300 ms) for the saved settings, so the first screen is already in the reader's language, and a first
// run opens on Welcome without Today flashing first.
const shellPainted = new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
const settingsOrTimeout = Promise.race([settingsReady, new Promise<void>((done) => setTimeout(done, 300))]);
void Promise.all([shellPainted, settingsOrTimeout]).then(() => {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  registerPwa();
});

// Warm the engine worker once the page has loaded, so the first reading is instant.
window.addEventListener('load', () => {
  initEngine().catch((err: unknown) => console.error('engine init failed', err));
}, { once: true });

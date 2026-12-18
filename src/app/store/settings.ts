import { create } from 'zustand';
import { get, keys, set } from 'idb-keyval';
import type { Lang, Settings, Theme } from '../types';

const KEY = 'settings';

export const DEFAULT_SETTINGS: Settings = {
  lang: 'te',
  homePlaceId: '1269843', // GeoNames id: Hyderabad
  elderText: false,
  theme: 'system',
};

type SettingsState = Settings & {
  loaded: boolean;
  /**
   * True on the very first run (Welcome shows): IndexedDB was readable and held nothing of ours yet. Settings are
   * saved only when one is changed, so a returning reader with saved people but no saved settings is not a first
   * run. Not stored.
   */
  firstRun: boolean;
  setLang: (lang: Lang) => void;
  setTheme: (theme: Theme) => void;
  setElderText: (on: boolean) => void;
  setHomePlaceId: (id: string) => void;
  load: () => Promise<void>;
};

function pick(s: SettingsState): Settings {
  return { lang: s.lang, homePlaceId: s.homePlaceId, elderText: s.elderText, theme: s.theme };
}

export const useSettings = create<SettingsState>()((setState, getState) => {
  const save = () => {
    setState({ firstRun: false });
    // IndexedDB can be unavailable (private mode, blocked storage): the app still works, it just forgets.
    set(KEY, pick(getState())).catch(() => undefined);
  };
  return {
    ...DEFAULT_SETTINGS,
    loaded: false,
    firstRun: false,
    setLang: (lang) => { setState({ lang }); save(); },
    setTheme: (theme) => { setState({ theme }); save(); },
    setElderText: (elderText) => { setState({ elderText }); save(); },
    setHomePlaceId: (homePlaceId) => { setState({ homePlaceId }); save(); },
    load: async () => {
      try {
        const [stored, saved] = await Promise.all([get<Partial<Settings>>(KEY), keys()]);
        setState({ ...DEFAULT_SETTINGS, ...stored, loaded: true, firstRun: stored === undefined && saved.length === 0 });
      } catch {
        setState({ loaded: true }); // storage blocked: never a first run, or Welcome would show on every launch
      }
    },
  };
});

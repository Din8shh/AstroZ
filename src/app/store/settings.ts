import { create } from 'zustand';
import { get, keys, set } from 'idb-keyval';
import type { Lang, Settings, Theme } from '../types';

const KEY = 'settings';

const DEFAULT_SETTINGS: Settings = {
  lang: 'te',
  homePlaceId: '1269843', // GeoNames id: Hyderabad
  elderText: false,
  theme: 'system',
};

const RECENT_TOWNS = 2;

type SettingsState = Settings & {
  loaded: boolean;
  /**
   * True on the very first run (Welcome shows): IndexedDB was readable and held nothing of ours yet. Settings are
   * saved only when one is changed, so a returning reader with saved people but no saved settings is not a first
   * run. Not stored.
   */
  firstRun: boolean;
  /**
   * True once the reader has a home town of their own. Until then homePlaceId holds Hyderabad so Today can work, but
   * it is not saved, and the start page asks for the town. Anyone who used the app before Design 3.0 keeps the town
   * they had and is not asked. Not stored: it follows from what is.
   */
  townChosen: boolean;
  setLang: (lang: Lang) => void;
  setTheme: (theme: Theme) => void;
  setElderText: (on: boolean) => void;
  setHomePlaceId: (id: string) => void;
  setInstallOffered: () => void;
  setMindSeen: () => void;
  load: () => Promise<void>;
};

function pick(s: SettingsState): Partial<Settings> {
  return { lang: s.lang, ...(s.townChosen && { homePlaceId: s.homePlaceId }), ...(s.recentPlaceIds?.length && { recentPlaceIds: s.recentPlaceIds }), elderText: s.elderText, theme: s.theme, ...(s.installOffered && { installOffered: true }), ...(s.mindSeen && { mindSeen: true }) };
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
    townChosen: false,
    setLang: (lang) => { setState({ lang }); save(); },
    setTheme: (theme) => { setState({ theme }); save(); },
    setElderText: (elderText) => { setState({ elderText }); save(); },
    setHomePlaceId: (homePlaceId) => {
      const { townChosen, homePlaceId: before, recentPlaceIds = [] } = getState();
      const recent = [...(townChosen ? [before] : []), ...recentPlaceIds].filter((id, i, all) => id !== homePlaceId && all.indexOf(id) === i).slice(0, RECENT_TOWNS);
      setState({ homePlaceId, townChosen: true, recentPlaceIds: recent });
      save();
    },
    setInstallOffered: () => { setState({ installOffered: true }); save(); },
    setMindSeen: () => { if (!getState().mindSeen) { setState({ mindSeen: true }); save(); } },
    load: async () => {
      try {
        const [stored, saved] = await Promise.all([get<Partial<Settings>>(KEY), keys()]);
        const firstRun = stored === undefined && saved.length === 0;
        // Saved people but no saved settings: a reader from before, whose town has always been Hyderabad.
        const townChosen = stored ? !!stored.homePlaceId : !firstRun;
        setState({ ...DEFAULT_SETTINGS, ...stored, loaded: true, firstRun, townChosen });
      } catch {
        // Storage blocked: never a first run, or Welcome and the town question would show on every launch.
        setState({ loaded: true, townChosen: true });
      }
    },
  };
});

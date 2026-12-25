// Shared app types (docs/SPEC.md §5).
export type Lang = 'te' | 'en';
export type Theme = 'system' | 'light' | 'dark';

export type Settings = {
  lang: Lang;
  homePlaceId: string;
  elderText: boolean;
  theme: Theme;
  /** Towns used before this one, newest first, so changing back is one tap. */
  recentPlaceIds?: string[];
  /** Adding the app to the phone has been offered; it is offered once. */
  installOffered?: true;
  /** "On your mind" on the Ask tab has been opened, so its dot is gone for good. */
  mindSeen?: true;
};

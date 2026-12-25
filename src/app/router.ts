import { useSyncExternalStore } from 'react';

// Hash routing only: GitHub Pages has no SPA fallback. Never put birth details in a route.
export const TABS = ['today', 'wishes', 'future', 'family', 'more'] as const;
export type Tab = (typeof TABS)[number];
const DEFAULT_TAB: Tab = 'today';

export type Route = { tab: Tab; rest: string[] };

function parseRoute(hash: string): Route {
  const [path = ''] = hash.replace(/^#\/?/, '').split('?');
  const [seg = '', ...rest] = path.split('/').filter(Boolean);
  return (TABS as readonly string[]).includes(seg) ? { tab: seg as Tab, rest } : { tab: DEFAULT_TAB, rest: [] };
}

/** The app was opened at its start page (the installed app's start_url, or the bare address), not a link to a screen. */
export const atStartPage = (hash: string) => hash === '' || hash === '#' || hash === '#/';

/** Kept for callers that only need the tab. */
export const parseHash = (hash: string): Tab => parseRoute(hash).tab;

export function hrefFor(tab: Tab, ...rest: string[]): string {
  return `#/${[tab, ...rest].join('/')}`;
}

export function navigate(tab: Tab, ...rest: string[]): void {
  window.location.hash = hrefFor(tab, ...rest);
}

/** Go there in place of the current history entry, so Back does not return to this one. */
export function replaceWith(tab: Tab, ...rest: string[]): void {
  window.location.replace(hrefFor(tab, ...rest));
}

// Where the reader was before this screen: a flow that asks for a person returns there. Kept in memory, never in a route.
let current = typeof window === 'undefined' ? '' : window.location.hash;
let previous: string | null = null;
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => { previous = current; current = window.location.hash; });

export const isDate = (x: string | undefined): x is string => !!x && /^\d{4}-\d{2}-\d{2}$/.test(x);

/** One value after the "?" of the route on screen, like the date in "#/wishes/muhurtham?date=2027-02-11". */
export const queryOf = (name: string): string | null => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(name);

/** The route before this one as "tab/rest", or null when the app was opened on this screen. */
export function cameFrom(): string | null {
  if (previous === null) return null;
  const r = parseRoute(previous);
  return [r.tab, ...r.rest].join('/');
}

/** The route on screen now, as "tab/rest". */
export function here(): string {
  const r = parseRoute(window.location.hash);
  return [r.tab, ...r.rest].join('/');
}

/** Step back `n` history entries, then call `then` (at once when there is nothing to step over). */
export function unwind(n: number, then: () => void): void {
  if (n <= 0) { then(); return; }
  window.addEventListener('hashchange', then, { once: true });
  window.history.go(-n);
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

const snapshot = () => window.location.hash;

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, snapshot, () => '');
  return parseRoute(hash);
}

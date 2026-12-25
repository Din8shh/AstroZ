import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { useT } from './i18n';
import { useSettings } from './store/settings';
import { atStartPage, isDate, navigate, TABS, useRoute, type Route } from './router';
import { AppHeader } from './components/AppHeader';
import { OfflineBanner } from './components/OfflineBanner';
import { BottomNav } from './components/BottomNav';
import { UpdateToast } from './components/UpdateToast';
import { PullToRefresh } from './components/PullToRefresh';
import { ScreenBoundary } from './components/ScreenBoundary';
import { TodayScreen } from './screens/TodayScreen';
import type { WorryKind } from '../engine/api';
import type { Lang } from './types';
// Full-screen flows load on demand (smaller first download; every chunk is precached for offline use).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const lazyNamed = <K extends string>(load: () => Promise<Record<K, ComponentType<any>>>, name: K) =>
  lazy(async () => ({ default: (await load())[name]! }));
const EditScreen = lazyNamed(() => import('./screens/EditScreen'), 'EditScreen') as ComponentType<{ id: string; place?: boolean }>;
const AskScreen = lazyNamed(() => import('./screens/AskScreen'), 'AskScreen') as ComponentType<{ step?: string | undefined }>;
const RevealScreen = lazyNamed(() => import('./screens/RevealScreen'), 'RevealScreen') as ComponentType<{ id: string }>;
const MatchPickScreen = lazyNamed(() => import('./screens/MatchPickScreen'), 'MatchPickScreen') as ComponentType;
const MatchResultScreen = lazyNamed(() => import('./screens/MatchResultScreen'), 'MatchResultScreen') as ComponentType;
const MuhurthamScreen = lazyNamed(() => import('./screens/MuhurthamScreen'), 'MuhurthamScreen') as ComponentType;
const MuhurthamDetailScreen = lazyNamed(() => import('./screens/MuhurthamDetailScreen'), 'MuhurthamDetailScreen') as ComponentType<{ date: string; base: 'muhurtham' | 'house' }>;
const NewHouseScreen = lazyNamed(() => import('./screens/NewHouseScreen'), 'NewHouseScreen') as ComponentType;
const JobScreen = lazyNamed(() => import('./screens/JobScreen'), 'JobScreen') as ComponentType;
const IncomeScreen = lazyNamed(() => import('./screens/IncomeScreen'), 'IncomeScreen') as ComponentType;
const WorryScreen = lazyNamed(() => import('./screens/WorryScreen'), 'WorryScreen') as ComponentType<{ kind: WorryKind }>;
const WorryRoadScreen = lazyNamed(() => import('./screens/WorryRoadScreen'), 'WorryRoadScreen') as ComponentType<{ kind: WorryKind }>;
const FutureDetailScreen = lazyNamed(() => import('./screens/FutureDetailScreen'), 'FutureDetailScreen') as ComponentType<{ personId: string; start: string; end: string }>;
const InfoScreen = lazyNamed(() => import('./screens/InfoScreen'), 'InfoScreen') as ComponentType<{ page: 'method' | 'privacy' | 'disclaimer' }>;
// Kept out of the first download too, so Today, the start screen, paints sooner: Welcome shows once, on a first
// run, and the other tabs are fetched in the background after load (prefetchTabs, main.tsx), so a tab is ready
// before anyone taps it.
const WelcomeScreen = lazyNamed(() => import('./screens/WelcomeScreen'), 'WelcomeScreen') as ComponentType<{ onChoose: (lang: Lang) => void }>;
const TownScreen = lazyNamed(() => import('./screens/TownScreen'), 'TownScreen') as ComponentType;
const loadWishes = () => import('./screens/WishesScreen');
const loadFuture = () => import('./screens/FutureScreen');
const loadFamily = () => import('./screens/FamilyScreen');
const loadMore = () => import('./screens/MoreScreen');
const WishesScreen = lazyNamed(loadWishes, 'WishesScreen') as ComponentType;
const FutureScreen = lazyNamed(loadFuture, 'FutureScreen') as ComponentType;
const FamilyScreen = lazyNamed(loadFamily, 'FamilyScreen') as ComponentType;
const MoreScreen = lazyNamed(loadMore, 'MoreScreen') as ComponentType;
/** Fetch the other tabs' code once the first screen is up. */
export function prefetchTabs(): void {
  for (const load of [loadWishes, loadFuture, loadFamily, loadMore]) load().catch(() => undefined);
}
import s from './App.module.css';

const WORRIES: WorryKind[] = ['guru-balam', 'shani'];
/** Screens opened from a tab, with their own header. */
function subScreen(r: Route) {
  if (r.tab === 'wishes' && r.rest[0] === 'marriage') return r.rest[1] === 'result' ? <MatchResultScreen /> : <MatchPickScreen />;
  // Muhurtham routes carry only the civil date of a result, never who it is for.
  if (r.tab === 'wishes' && r.rest[0] === 'muhurtham') return isDate(r.rest[1]) ? <MuhurthamDetailScreen key={r.rest[1]} date={r.rest[1]} base="muhurtham" /> : <MuhurthamScreen />;
  if (r.tab === 'wishes' && r.rest[0] === 'job') return <JobScreen />;
  if (r.tab === 'wishes' && r.rest[0] === 'income') return <IncomeScreen />;
  if (r.tab === 'wishes' && r.rest[0] === 'house') return isDate(r.rest[1]) ? <MuhurthamDetailScreen key={r.rest[1]} date={r.rest[1]} base="house" /> : <NewHouseScreen />;
  // A worry is asked for whoever is chosen on its screen: the route names the question, never the person.
  const worry = r.tab === 'wishes' && WORRIES.find((k) => k === r.rest[0]);
  if (worry) return r.rest[1] === 'road' ? <WorryRoadScreen key={worry} kind={worry} /> : <WorryScreen key={worry} kind={worry} />;
  // Future detail: a random profile id and the period's dates only.
  if (r.tab === 'future' && r.rest.length === 3 && isDate(r.rest[1]) && isDate(r.rest[2])) return <FutureDetailScreen key={r.rest.join('/')} personId={r.rest[0]!} start={r.rest[1]} end={r.rest[2]} />;
  if (r.tab === 'more' && (r.rest[0] === 'method' || r.rest[0] === 'privacy' || r.rest[0] === 'disclaimer')) return <InfoScreen key={r.rest[0]} page={r.rest[0]} />;
  if (r.tab !== 'family') return null;
  const [a, b] = r.rest;
  if (a === 'new') return <AskScreen step={b} />;
  if (a && b === 'edit') return <EditScreen key={a} id={a} place={r.rest[2] === 'place'} />;
  if (a && b === 'reveal') return <RevealScreen id={a} />;
  return null;
}

/** How the next screen should come in, given where we were (see styles/motion.css). */
function viewDirection(prev: Route | null, next: Route, prevDepth: number, nextDepth: number): string | null {
  if (!prev) return null; // first screen after launch: no animation, nothing delays the first paint
  if (prev.tab === next.tab) {
    if (nextDepth > prevDepth) return 'forward';
    if (nextDepth < prevDepth) return 'back';
    return 'fade';
  }
  if (prevDepth === 0 && nextDepth === 0) return TABS.indexOf(next.tab) > TABS.indexOf(prev.tab) ? 'right' : 'left';
  return nextDepth > prevDepth ? 'forward' : nextDepth < prevDepth ? 'back' : 'fade';
}

const TAB_SCREENS = { today: TodayScreen, wishes: WishesScreen, future: FutureScreen, family: FamilyScreen, more: MoreScreen };

export function App() {
  const lang = useSettings((st) => st.lang);
  const theme = useSettings((st) => st.theme);
  const elder = useSettings((st) => st.elderText);
  const route = useRoute();
  // Welcome shows once: on the very first run (no settings saved yet), when opened at the start page.
  // A link to a screen opens that screen. Choosing a language saves settings, so it never shows again.
  const [openedAtStart] = useState(() => atStartPage(window.location.hash));
  const firstRun = useSettings((st) => st.loaded && st.firstRun);
  const setLang = useSettings((st) => st.setLang);
  const welcome = openedAtStart && firstRun;
  // Then the town, until one is chosen: Today's times belong to a town. Asked at the start page only, like Welcome.
  const townOpen = useSettings((st) => st.loaded && !st.townChosen);
  const askTown = openedAtStart && townOpen && route.tab === 'today' && route.rest.length === 0;
  const choose = (l: Lang) => { setLang(l); navigate('today'); };

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.dataset.theme = theme;
  }, [lang, theme]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.tab, route.rest.join('/')]);

  const sub = subScreen(route);
  const Current = TAB_SCREENS[route.tab];
  const depth = sub ? route.rest.length : 0;
  // The five questions are one screen: its sky and answers stay while the step changes.
  const asking = route.tab === 'family' && route.rest[0] === 'new';
  // Answers keep the bottom nav (Design 3.0). Only the screens that ask something first do without it: adding or
  // changing a person with what follows, and choosing the two people of a match.
  const bare = !!sub && (route.tab === 'family' || (route.tab === 'wishes' && route.rest[0] === 'marriage' && route.rest[1] !== 'result'));
  const viewKey = asking ? 'family/new' : sub ? `${route.tab}/${route.rest.join('/')}` : route.tab;
  const prev = useRef<{ route: Route; depth: number } | null>(null);
  const dir = useMemo(
    () => viewDirection(prev.current?.route ?? null, route, prev.current?.depth ?? 0, depth),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewKey],
  );
  useEffect(() => { prev.current = { route, depth }; }, [viewKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const viewClass = dir ? `az-view az-view-${dir}` : 'az-view';
  if (welcome) {
    return (
      <div className={['az', `az-${lang}`, s.app].join(' ')}>
        <UpdateToast />
        <Suspense fallback={<div className={s.night} />}><WelcomeScreen onChoose={choose} /></Suspense>
      </div>
    );
  }
  const app = ['az', `az-${lang}`, elder && 'az-elder', s.app].filter(Boolean).join(' ');
  if (askTown) {
    return (
      <div className={app}>
        <UpdateToast />
        <Suspense fallback={<div className={s.night} />}><TownScreen /></Suspense>
      </div>
    );
  }
  return (
    <div className={app}>
      <PullToRefresh />
      <UpdateToast />
      {sub ? <div key={viewKey} className={viewClass}><Boundary><Suspense fallback={asking ? <div className={s.night} /> : <Loading />}>{sub}</Suspense></Boundary></div> : (
        <>
          {/* Today and Wishes draw their own header and offline banner over the sky (Design 2.0). */}
          {route.tab === 'today' || route.tab === 'wishes' ? null : <><AppHeader /><OfflineBanner /></>}
          <div key={viewKey} className={viewClass}><Suspense fallback={null}><Current /></Suspense></div>
        </>
      )}
      {bare ? null : <BottomNav active={route.tab} />}
    </div>
  );
}

function Loading() {
  const t = useT();
  return <p role="status" style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--az-ink-muted)' }}>{t('today.calculating')}</p>;
}

function Boundary({ children }: { children: React.ReactNode }) {
  const t = useT();
  return <ScreenBoundary message={t('error.screen')} retry={t('error.retry')}>{children}</ScreenBoundary>;
}

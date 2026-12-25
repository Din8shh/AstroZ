// An answer screen stays as the reader left it while they look at something opened from it: which parts are open, the
// scale, and the place on the page. Leaving it any other way starts it afresh. In memory only.
import { useEffect, useState } from 'react';
import { cameFrom, here } from '../router';

type Left = { route: string; to: string; y: number; as: unknown };
const left = new Map<string, Left>();

/** Back from what was opened, or from something next to it: a month leads on to the month after it. */
const cameBack = ({ route, to }: Left, from: string | null) => from === to || (to.startsWith(`${route}/`) && !!from?.startsWith(`${route}/`));

/** `ready`: the page has its full height, so the place on it can be found again. */
export function useStay<T extends object>(screen: string, fresh: T, ready: boolean): [T, (change: Partial<T>) => void] {
  const [back] = useState(() => { const was = left.get(screen); return was && cameBack(was, cameFrom()) ? was : null; });
  const [now, setNow] = useState<T>(() => (back?.as as T | undefined) ?? fresh);
  const [seen] = useState(() => ({ y: 0, now }));
  seen.now = now;
  useEffect(() => {
    const route = here();
    // The browser may move the page of a screen that is already gone: its place was read before that.
    const read = () => { if (here() === route) seen.y = window.scrollY; };
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('click', read, true); // a tap can come before the page has said that it moved
    return () => {
      window.removeEventListener('scroll', read);
      window.removeEventListener('click', read, true);
      left.set(screen, { route, to: here(), y: seen.y, as: seen.now });
    };
  }, [screen, seen]);
  useEffect(() => {
    if (!ready || !back) return;
    const f = requestAnimationFrame(() => window.scrollTo(0, back.y));
    return () => cancelAnimationFrame(f);
  }, [ready, back]);
  return [now, (change) => setNow((was) => ({ ...was, ...change }))];
}

// Design 2.0 "one sky, one clock": a single time value t per screen (handover section 3). Live by default,
// set by dragging or the keyboard, reset by Back to now; tweens run on one requestAnimationFrame loop.
// Sky, bead, centre plate, anga tiles and the timeline all read this t; no component keeps its own clock.
import { useCallback, useEffect, useRef, useState } from 'react';
import { clampT, easeInOutCubic, type SunMinutes } from '../dayWheel';

export const prefersReducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export type DayTime = {
  /** The chosen minute of the day (null until the day's sun times are known). */
  t: number | null;
  /** Live "now", in the same minutes. */
  now: number | null;
  /** True while t is not the live time: after a scrub, while dragging, and during any tween but the intro. */
  away: boolean;
  /**
   * True during the load intro (sunrise to now). Only the sun and the elapsed arc sweep then: the clock, verdict,
   * tiles and timeline stay on now, because the screen already showed now while the day was calculating.
   */
  intro: boolean;
  /** True after the person moved t themselves (Back to now is shown). */
  scrubbed: boolean;
  dragging: boolean;
  /** Set t at once (drag, keyboard); marks the wheel as scrubbed. */
  scrubTo: (t: number) => void;
  /** Glide to t over ms (timeline taps); marks the wheel as scrubbed. */
  glideTo: (t: number, ms?: number) => void;
  /** Glide back to the live time over 800 ms. */
  backToNow: () => void;
  setDragging: (on: boolean) => void;
};

type Options = {
  /** Current minute of the panchangam day (see dayWheel.nowMinutes); called on mount and every refreshMs. */
  nowMinutes: () => number;
  /** Changes when the day changes (date or place): the intro tween runs again. */
  dayKey: string;
  refreshMs?: number;
  introMs?: number;
};

export function useDayTime(sun: SunMinutes | null, { nowMinutes, dayKey, refreshMs = 20_000, introMs = 2000 }: Options): DayTime {
  const [t, setT] = useState<number | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [scrubbed, setScrubbed] = useState(false);
  const [dragging, setDraggingState] = useState(false);
  const [moving, setMoving] = useState(false);
  const [intro, setIntro] = useState(false);
  const raf = useRef(0);
  const tRef = useRef<number | null>(null);
  const state = useRef({ scrubbed: false, dragging: false, moving: false, intro: false });
  const sunRef = useRef(sun);
  sunRef.current = sun;
  const nowRef = useRef(nowMinutes);
  nowRef.current = nowMinutes;

  const put = useCallback((v: number) => { tRef.current = v; setT(v); }, []);
  const liveNow = useCallback(() => {
    const s = sunRef.current;
    return s ? clampT(nowRef.current(), s) : nowRef.current();
  }, []);

  const settle = useCallback(() => {
    const st = state.current;
    if (st.moving) { st.moving = false; setMoving(false); }
    if (st.intro) { st.intro = false; setIntro(false); }
  }, []);

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    settle();
  }, [settle]);

  const tween = useCallback((from: number, to: number, ms: number, isIntro = false) => {
    stop();
    if (prefersReducedMotion() || ms <= 0 || from === to) { put(to); return; }
    const t0 = performance.now();
    state.current.moving = true;
    setMoving(true);
    if (isIntro) { state.current.intro = true; setIntro(true); }
    const step = (ts: number) => {
      const k = Math.min(1, (ts - t0) / ms);
      put(from + (to - from) * easeInOutCubic(k));
      if (k < 1) raf.current = requestAnimationFrame(step);
      else settle();
    };
    raf.current = requestAnimationFrame(step);
  }, [put, stop, settle]);

  // Intro: once the day's sun times are known, the sun sweeps from sunrise to now (or lands on now under Reduce
  // Motion). The readouts stay on now throughout (see intro above).
  const ready = sun !== null;
  useEffect(() => {
    const s = sunRef.current;
    if (!s) { tRef.current = null; setT(null); return; }
    const n = liveNow();
    setNow(n);
    state.current.scrubbed = false;
    setScrubbed(false);
    tween(s.sr, n, introMs, true);
    return stop;
  }, [ready, dayKey, introMs, liveNow, tween, stop]);

  // Live refresh: now moves on; t follows it unless the person has moved it.
  useEffect(() => {
    if (!ready) return;
    const id = setInterval(() => {
      const n = liveNow();
      setNow(n);
      const st = state.current;
      if (!st.scrubbed && !st.dragging && !st.moving) put(n);
    }, refreshMs);
    return () => clearInterval(id);
  }, [ready, dayKey, refreshMs, liveNow, put]);

  const markScrubbed = useCallback(() => {
    if (!state.current.scrubbed) { state.current.scrubbed = true; setScrubbed(true); }
  }, []);

  const scrubTo = useCallback((v: number) => {
    stop();
    markScrubbed();
    const s = sunRef.current;
    put(s ? clampT(v, s) : v);
  }, [markScrubbed, put, stop]);

  const glideTo = useCallback((v: number, ms = 700) => {
    markScrubbed();
    const s = sunRef.current;
    tween(tRef.current ?? v, s ? clampT(v, s) : v, ms);
  }, [markScrubbed, tween]);

  const backToNow = useCallback(() => {
    state.current.scrubbed = false;
    setScrubbed(false);
    const n = liveNow();
    setNow(n);
    tween(tRef.current ?? n, n, 800);
  }, [liveNow, tween]);

  const setDragging = useCallback((on: boolean) => {
    state.current.dragging = on;
    setDraggingState(on);
    if (on) { stop(); markScrubbed(); }
  }, [markScrubbed, stop]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return { t, now, away: scrubbed || dragging || (moving && !intro), intro, scrubbed, dragging, scrubTo, glideTo, backToNow, setDragging };
}

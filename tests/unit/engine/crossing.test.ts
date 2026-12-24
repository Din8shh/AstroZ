// findCrossing predicts which step of its search grid holds the crossing instead of walking there one evaluation
// at a time. This checks the prediction against the plain walk: the same instant, bit for bit, for every angle
// the engine searches, in both directions, with every step size the engine uses.
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_EPHEMERIS_OPTIONS, loadEphemeris } from '../../../src/engine/ephemeris';
import type { Ephemeris } from '../../../src/engine/ephemeris/types';
import { angles, findCrossing } from '../../../src/engine/core/panchangam';

const SECOND = 1 / 86_400;
const HOUR = 1 / 24;
const wrap180 = (d: number) => {
  const x = ((d % 360) + 360) % 360;
  return x > 180 ? x - 360 : x;
};

/** The reference: step along the grid one evaluation at a time, then bisect to 1 second. */
function walkCrossing(f: (jd: number) => number, target: number, from: number, direction: 1 | -1, maxDays = 32, step = HOUR): number {
  const g = (t: number) => wrap180(f(t) - target);
  let a = from;
  let ga = g(a);
  for (let n = 0; n * step <= maxDays; n++) {
    const b = a + direction * step;
    const gb = g(b);
    const crossed = direction === 1 ? ga < 0 && gb >= 0 : ga >= 0 && gb < 0;
    if (crossed) {
      let lo = Math.min(a, b);
      let hi = Math.max(a, b);
      while (hi - lo > SECOND) {
        const mid = (lo + hi) / 2;
        if (g(mid) < 0) lo = mid;
        else hi = mid;
      }
      return hi;
    }
    a = b;
    ga = gb;
  }
  throw new Error(`no crossing of ${target}° within ${maxDays} days`);
}

// Deterministic pseudo-random numbers (mulberry32), so a failure can be reproduced.
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const outcome = (run: () => number): number | string => {
  try { return run(); } catch (err) { return (err as Error).message; }
};

describe('findCrossing', () => {
  let eph: Ephemeris;
  beforeAll(async () => { eph = await loadEphemeris(DEFAULT_EPHEMERIS_OPTIONS); });

  const JD_1900 = 2415020.5, JD_2100 = 2488069.5;
  // [angle, division in degrees, maxDays, step]: the searches the engine makes (panchangam.ts, engine.ts, outlook.ts).
  const searches = [
    ['moon', 360 / 27, 32, HOUR], // nakshatra
    ['moon', 360 / 108, 32, HOUR], // pada
    ['moon', 30, 32, HOUR], // Moon's rasi
    ['sun', 30, 32, HOUR], // Sun's rasi: up to 30 days away
    ['elongation', 12, 32, HOUR], // tithi
    ['elongation', 6, 32, HOUR], // karana
    ['yogaSum', 360 / 27, 32, HOUR], // yoga
    ['elongation', 360, 35, 6 * HOUR], // new moon (amanta month)
    ['elongation', 12, 3, HOUR], // end of padyami after a new moon
  ] as const;

  for (const [angle, span, maxDays, step] of searches) {
    it(`${angle} every ${span.toFixed(2)}°, ${maxDays} days by ${Math.round(step * 24)} h: same instant as the plain walk`, () => {
      const f = angles(eph)[angle];
      const rand = rng(Math.round(span * 1000) + maxDays);
      for (let i = 0; i < 60; i++) {
        const from = JD_1900 + rand() * (JD_2100 - JD_1900);
        const target = (Math.floor(rand() * (360 / span)) * span) % 360;
        for (const direction of [1, -1] as const) {
          const want = outcome(() => walkCrossing(f, target, from, direction, maxDays, step));
          const got = outcome(() => findCrossing(f, target, from, direction, maxDays, step));
          expect(Object.is(got, want), `${angle} → ${target}° from JD ${from} dir ${direction}: ${got} vs ${want}`).toBe(true);
        }
      }
    });
  }

  it('chained searches from a boundary (start + 1 s), as the anga spans do: same instants', () => {
    const a = angles(eph);
    const rand = rng(7);
    for (let i = 0; i < 40; i++) {
      const from = JD_1900 + rand() * (JD_2100 - JD_1900);
      for (const [f, span, count] of [[a.moon, 360 / 27, 27], [a.elongation, 12, 30], [a.yogaSum, 360 / 27, 27], [a.elongation, 6, 60], [a.sun, 30, 12]] as const) {
        const idx = Math.floor(f(from) / span);
        const start = findCrossing(f, idx * span, from + SECOND, -1);
        expect(Object.is(start, walkCrossing(f, idx * span, from + SECOND, -1))).toBe(true);
        const end = findCrossing(f, ((idx + 1) % count) * span, start + SECOND, 1);
        expect(Object.is(end, walkCrossing(f, ((idx + 1) % count) * span, start + SECOND, 1))).toBe(true);
        expect(end).toBeGreaterThan(start);
      }
    }
  });

  const same = (f: (jd: number) => number, target: number, from: number, direction: 1 | -1, maxDays?: number, step?: number) => {
    const want = outcome(() => walkCrossing(f, target, from, direction, maxDays, step));
    const got = outcome(() => findCrossing(f, target, from, direction, maxDays, step));
    expect(Object.is(got, want), `→ ${target}° from JD ${from} dir ${direction} (${maxDays ?? 32} d): ${got} vs ${want}`).toBe(true);
    return want;
  };

  it('crossings in the first steps, from exactly on a crossing, and within a second of one', () => {
    const a = angles(eph);
    const rand = rng(11);
    for (let i = 0; i < 12; i++) {
      const t0 = JD_1900 + rand() * (JD_2100 - JD_1900);
      for (const [f, span] of [[a.moon, 360 / 27], [a.sun, 30], [a.elongation, 12], [a.yogaSum, 360 / 27]] as const) {
        const target = ((Math.floor(f(t0) / span) + 1) * span) % 360;
        const x = walkCrossing(f, target, t0, 1); // a real boundary
        for (const direction of [1, -1] as const) {
          // The boundary lies 0, 1, 2 and 3 steps away, and the search starts on it or a second either side.
          for (const off of [0.4 * HOUR, 1.4 * HOUR, 2.4 * HOUR, 3.4 * HOUR, 0, SECOND, -SECOND, 0.5 * SECOND]) same(f, target, x - direction * off, direction);
        }
      }
    }
  });

  it('crossings at the edge of the search limit, either side', () => {
    const a = angles(eph);
    const rand = rng(13);
    const limits = [[a.sun, 32, HOUR], [a.elongation, 3, HOUR], [a.elongation, 35, 6 * HOUR], [a.moon, 32, HOUR]] as const;
    for (let i = 0; i < 8; i++) {
      const from = JD_1900 + rand() * (JD_2100 - JD_1900);
      for (const [f, maxDays, step] of limits) {
        for (const direction of [1, -1] as const) {
          // Aim at the value the angle has just inside and just outside the last step the walk takes.
          for (const steps of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) {
            const at = from + direction * (maxDays + steps * step);
            const got = same(f, f(at), from, direction, maxDays, step);
            if (f === a.sun && steps > 1) expect(typeof got).toBe('string'); // beyond the limit the walk throws (the Moon and the elongation come round again first)
          }
        }
      }
    }
  });

  it('two crossings inside the window: the first one', () => {
    const f = angles(eph).moon; // a full turn every 27.3 days, so 32 days hold the same longitude twice
    const rand = rng(17);
    for (let i = 0; i < 20; i++) {
      const from = JD_1900 + rand() * (JD_2100 - JD_1900);
      for (const direction of [1, -1] as const) {
        const got = same(f, f(from + direction * 2), from, direction);
        expect(Math.abs((got as number) - (from + direction * 2))).toBeLessThan(2 * SECOND);
      }
    }
  });

  it('step sizes that do not divide the limit: same last step as the walk', () => {
    const f = angles(eph).elongation;
    const from = 2461400.5;
    for (const [maxDays, step] of [[1.75, 1 / 144], [1, 0.3], [2, 1 / 7]] as const) {
      for (const steps of [-1.5, -0.5, 0.5, 1.5]) same(f, f(from + maxDays + steps * step), from, 1, maxDays, step);
    }
  });

  it('an angle whose rate swings far from its first step falls back to the walk', () => {
    // Not an angle the engine searches: the rate in the first hour is an eighth of the mean rate.
    const f = (t: number) => (((285.5736682098359 + 13.176 * t + 1.1424229229334741 * Math.sin((2 * Math.PI * t) / 0.6 + 0.20674706725092853)) % 360) + 360) % 360;
    same(f, 105.94383551739156, 345.32170300371945, -1);
  });

  it('a crossing beyond maxDays is the same error', () => {
    const f = angles(eph).sun;
    const from = 2461400.5;
    const target = (f(from) + 200) % 360; // about 200 days ahead
    expect(() => findCrossing(f, target, from, 1)).toThrow(/no crossing/);
    expect(() => walkCrossing(f, target, from, 1)).toThrow(/no crossing/);
  });
});

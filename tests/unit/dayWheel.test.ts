// Design 2.0 day wheel and sky helpers (src/app/dayWheel.ts, src/app/sky.ts).
// Numbers are the boards' day: Hyderabad, Thu 17 Dec 2026 — sunrise 06:39, sunset 17:44, next sunrise 06:40.
import { describe, expect, it } from 'vitest';
import {
  ang, arcPath, clampT, easeInOutCubic, hm, keyStep, moonLit, nowMinutes, progress, pt, splitDuration, statusAt,
  sunMinutes, timeAt, toMinutes, type WheelPeriod,
} from '../../src/app/dayWheel';
import { hexToRgb, luminance, skyAt, skyStops } from '../../src/app/sky';

const SUN = { sr: 399, ss: 1064, nsr: 1840 };
const lt = (date: string, time: string) => ({ jdUt: 0, date, time, offsetMinutes: 330 });

// The board's periods for 17 Dec 2026 (engine output, minutes).
const P: WheelPeriod[] = [
  { key: 'yamagandam', start: 399, end: 482, status: 'avoid' },
  { key: 'amrita', start: 421, end: 523, status: 'good' },
  { key: 'gulika', start: 565, end: 648, status: 'avoid' },
  { key: 'durmuhurtham', start: 621, end: 665, status: 'avoid' },
  { key: 'abhijit', start: 709, end: 754, status: 'good' },
  { key: 'rahu', start: 815, end: 898, status: 'avoid' },
  { key: 'durmuhurtham', start: 887, end: 931, status: 'avoid' },
  { key: 'varjyam', start: 1522, end: 1621, status: 'avoid' },
];

describe('minutes from LocalTime', () => {
  it('counts from local midnight of the panchangam date and past 1440 after midnight; drops seconds', () => {
    expect(toMinutes(lt('2026-12-17', '06:39:41'), '2026-12-17')).toBe(399);
    expect(toMinutes(lt('2026-12-18', '02:00:00'), '2026-12-17')).toBe(1560);
    expect(toMinutes(lt('2026-12-18', '06:40:05'), '2026-12-17')).toBe(1840);
  });
  it('sunMinutes reads a panchangam day', () => {
    expect(sunMinutes({ date: '2026-12-17', sunrise: lt('2026-12-17', '06:39:41'), sunset: lt('2026-12-17', '17:44:12'), nextSunrise: lt('2026-12-18', '06:40:05') })).toEqual(SUN);
  });
  it('now in minutes keeps seconds as a fraction; after midnight it runs past 1440', () => {
    expect(nowMinutes({ date: '2026-12-17', time: '13:50:30' }, '2026-12-17')).toBeCloseTo(830.5);
    expect(nowMinutes({ date: '2026-12-18', time: '02:00:00' }, '2026-12-17')).toBe(1560);
  });
});

describe('wheel geometry', () => {
  it('sunrise at the left, midday at the top, sunset at the right, the night in the lower half', () => {
    expect(ang(399, SUN)).toBe(180);
    expect(ang((399 + 1064) / 2, SUN)).toBeCloseTo(90);
    expect(ang(1064, SUN)).toBe(0);
    expect(ang((1064 + 1840) / 2, SUN)).toBeCloseTo(-90);
    expect(ang(1840, SUN)).toBe(-180);
    const [x, y] = pt(90, 140);
    expect(x).toBeCloseTo(170);
    expect(y).toBeCloseTo(30);
  });

  it('timeAt inverts the angle anywhere on the dial (pointer at radius 125, as the e2e spec drags)', () => {
    const rect = { left: 10, top: 200, width: 340, height: 340 };
    for (const t of [420, 600, 730, 830, 1000, 1100, 1300, 1560, 1800]) {
      const [x, y] = pt(ang(t, SUN), 125);
      expect(timeAt(rect.left + x, rect.top + y, rect, SUN)).toBeCloseTo(t, 6);
    }
  });

  it('timeAt scales with the rendered size of the wheel', () => {
    const rect = { left: 0, top: 0, width: 306, height: 306 }; // 340 px wheel scaled to 0.9
    const [x, y] = pt(ang(1200, SUN), 100, 153);
    expect(timeAt(x, y, rect, SUN)).toBeCloseTo(1200, 6);
  });

  it('arcPath draws clockwise on screen and reports its length', () => {
    const half = arcPath(399, 1064, 140, SUN);
    expect(half.d).toBe('M30.0 170.0A140 140 0 0 1 310.0 170.0');
    expect(half.len).toBe(Math.ceil(140 * Math.PI));
    const rahu = arcPath(815, 898, 140, SUN);
    expect(rahu.d.startsWith('M')).toBe(true);
    expect(rahu.len).toBeGreaterThan(0);
    expect(arcPath(1064, 1839.5, 140, SUN).d).toContain(' 0 0 1 ');
  });

  it('clampT keeps t between sunrise and the next sunrise', () => {
    expect(clampT(100, SUN)).toBe(399);
    expect(clampT(2000, SUN)).toBe(1840);
    expect(clampT(900, SUN)).toBe(900);
  });
});

describe('status at t (avoid beats good beats clear)', () => {
  it('13:50 is Rahu kalam, ending in 68 min', () => {
    expect(statusAt(830, P)).toMatchObject({ kind: 'avoid', period: { key: 'rahu' }, endsIn: 68 });
    expect(statusAt(830.9, P)).toMatchObject({ kind: 'avoid', endsIn: 68 });
  });
  it('12:10 is Abhijit (good)', () => {
    expect(statusAt(730, P)).toMatchObject({ kind: 'good', period: { key: 'abhijit' }, endsIn: 24 });
  });
  it('avoid wins where Yamagandam and Amrita kalam overlap', () => {
    expect(statusAt(450, P)).toMatchObject({ kind: 'avoid', period: { key: 'yamagandam' } });
    expect(statusAt(482, P)).toMatchObject({ kind: 'good', period: { key: 'amrita' } });
  });
  it('sunrise itself is Yamagandam; an end minute belongs to what follows', () => {
    expect(statusAt(399, P)).toMatchObject({ kind: 'avoid', period: { key: 'yamagandam' } });
    expect(statusAt(898, P)).toMatchObject({ kind: 'avoid', period: { key: 'durmuhurtham' } });
  });
  it('clear: names the next period and when it starts, or none', () => {
    expect(statusAt(530, P)).toEqual({ kind: 'clear', next: P[2], nextIn: 35 });
    expect(statusAt(1000, P)).toMatchObject({ kind: 'clear', next: { key: 'varjyam' }, nextIn: 522 });
    expect(statusAt(1700, P)).toEqual({ kind: 'clear', next: null, nextIn: null });
  });
  it('a tapped period names the verdict where it overlaps another of the same kind', () => {
    expect(statusAt(622, P)).toMatchObject({ kind: 'avoid', period: { key: 'gulika' } });
    expect(statusAt(622, P, 'durmuhurtham')).toMatchObject({ kind: 'avoid', period: { key: 'durmuhurtham' }, endsIn: 43 });
    // A preference never makes a good period beat an avoid one, and is ignored where it does not run.
    expect(statusAt(450, P, 'amrita')).toMatchObject({ kind: 'avoid', period: { key: 'yamagandam' } });
    expect(statusAt(830, P, 'gulika')).toMatchObject({ kind: 'avoid', period: { key: 'rahu' } });
  });
  it('02:00 the next morning is Varjyam', () => {
    expect(statusAt(1560, P)).toMatchObject({ kind: 'avoid', period: { key: 'varjyam' } });
  });
});

describe('display helpers', () => {
  it('hm wraps past midnight', () => {
    expect(hm(830)).toBe('13:50');
    expect(hm(830.99)).toBe('13:50');
    expect(hm(1560)).toBe('02:00');
    expect(hm(1440)).toBe('00:00');
  });
  it('durations split into hours and minutes, at least 1 min', () => {
    expect(splitDuration(68)).toEqual({ h: 1, m: 8 });
    expect(splitDuration(24)).toEqual({ h: 0, m: 24 });
    expect(splitDuration(120)).toEqual({ h: 2, m: 0 });
    expect(splitDuration(0.2)).toEqual({ h: 0, m: 1 });
  });
  it('moon lit fraction: new at amavasya, full at purnima, waxing in shukla paksha', () => {
    expect(moonLit(15).lit).toBeGreaterThan(0.99);
    expect(moonLit(30).lit).toBeLessThan(0.01);
    expect(moonLit(8).lit).toBeCloseTo(0.5, 1);
    expect(moonLit(8).waxing).toBe(true);
    expect(moonLit(23).waxing).toBe(false);
  });
  it('progress is clamped to 0..1', () => {
    expect(progress(830, 399, 1064)).toBeCloseTo((830 - 399) / 665);
    expect(progress(100, 399, 1064)).toBe(0);
    expect(progress(2000, 399, 1064)).toBe(1);
  });
  it('ease in-out cubic runs 0 → 1 through 0.5', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
  });
  it('keyboard: arrows 5 min, Page keys 60 min, Home sunrise, End next sunrise', () => {
    expect(keyStep('Home', 830, SUN)).toBe(399);
    expect(keyStep('ArrowRight', 399, SUN)).toBe(404);
    expect(keyStep('ArrowLeft', 830.6, SUN)).toBe(825);
    expect(keyStep('PageUp', 830, SUN)).toBe(890);
    expect(keyStep('PageDown', 420, SUN)).toBe(399);
    expect(keyStep('End', 830, SUN)).toBe(1840);
    expect(keyStep('Tab', 830, SUN)).toBeNull();
  });
});

describe('sky', () => {
  it('stops are in time order and anchored to the day', () => {
    const at = skyStops(SUN).map((s) => s.at);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(at).toContain(399 - 99);
    expect(at).toContain(1840 - 40);
  });
  it('sunrise is exactly the sunrise stop', () => {
    const s = skyAt(399, SUN);
    expect(s.top).toEqual(hexToRgb('#3B3C82'));
    expect(s.bottom).toEqual(hexToRgb('#F29C5E'));
  });
  it('13:50 is a light sky with no stars; 02:00 is dark with every star', () => {
    expect(skyAt(830, SUN)).toMatchObject({ tone: 'light', stars: 0, night: false });
    expect(skyAt(1560, SUN)).toMatchObject({ tone: 'dark', stars: 1, night: true });
    expect(luminance(skyAt(1560, SUN).top)).toBeLessThan(0.1);
  });
  it('dusk and pre-dawn are dark, the morning is light, sunrise glows half-way', () => {
    expect(skyAt(1100, SUN).tone).toBe('dark');
    expect(skyAt(1800, SUN).tone).toBe('dark');
    expect(skyAt(470, SUN).tone).toBe('light');
    expect(skyAt(399, SUN).stars).toBe(0.35);
  });
  it('luminance runs 0 (black) to 1 (white)', () => {
    expect(luminance([0, 0, 0])).toBe(0);
    expect(luminance([255, 255, 255])).toBeCloseTo(1);
  });
});

describe('formatDuration', () => {
  it('reads "1 h 8 min", "2 h" and "24 min" in English', async () => {
    const { formatDuration, translate } = await import('../../src/app/i18n');
    const t = (k: Parameters<typeof translate>[1], v?: Record<string, string>) => translate('en', k, v);
    expect(formatDuration(t, 68)).toBe('1 h 8 min');
    expect(formatDuration(t, 120)).toBe('2 h');
    expect(formatDuration(t, 24)).toBe('24 min');
  });
});

describe('moonPath', () => {
  it('lit on the right while waxing and on the left while waning', async () => {
    const { moonPath } = await import('../../src/app/dayWheel');
    expect(moonPath(8, 13)).toMatch(/^M0 -13A13 13 0 0 1 0 13A/); // right half first
    expect(moonPath(23, 13)).toMatch(/^M0 -13A13 13 0 0 0 0 13A/); // left half first
    expect(moonPath(15, 13)).toContain(' 0 0 1 0 -13Z'); // nearly full: terminator bulges left
  });
});

describe('sky lower tone', () => {
  it('follows the bottom colour alone (the hint row sits low on the screen)', () => {
    expect(skyAt(830, SUN).toneLow).toBe('light');
    expect(skyAt(1560, SUN).toneLow).toBe('dark');
  });
});

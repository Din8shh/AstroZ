// Design 2.0 marriage lotus helpers (src/app/lotus.ts). The kootas are the board's pair: Meghana and Kiran, 26/36.
import { describe, expect, it } from 'vitest';
import {
  countUp, fillRadius, firstLetter, formatScore, INNER_R, LC, labelPoint, petalHalfWidth, petalLength, petalPath,
  petalRotation, showerPetals, SPARKS, summaryPicks,
} from '../../src/app/lotus';

const K = [
  { id: 'varna', points: 1, max: 1 }, { id: 'vashya', points: 1, max: 2 }, { id: 'tara', points: 1.5, max: 3 },
  { id: 'yoni', points: 2, max: 4 }, { id: 'grahaMaitri', points: 0.5, max: 5 }, { id: 'gana', points: 5, max: 6 },
  { id: 'bhakoot', points: 7, max: 7 }, { id: 'nadi', points: 8, max: 8 },
];

describe('lotus geometry', () => {
  it('turns petal i by −90 + 45i degrees, so Varna points up and Nadi up-left', () => {
    expect(K.map((_, i) => petalRotation(i))).toEqual([-90, -45, 0, 45, 90, 135, 180, 225]);
  });

  it('sizes a petal by the koota’s maximum points', () => {
    expect(petalLength(8)).toBe(106);
    expect(petalHalfWidth(8)).toBeCloseTo(27.2);
    expect(petalLength(1)).toBe(39.5);
  });

  it('draws each petal from the inner radius to its tip', () => {
    const d = petalPath(8);
    expect(d.startsWith(`M${LC + INNER_R} ${LC}C`)).toBe(true);
    expect(d).toContain(` ${LC + INNER_R + 106} ${LC}C`);
    expect(d.endsWith('Z')).toBe(true);
  });

  it('fills a petal in proportion to its points, past the tip when full', () => {
    expect(fillRadius(0, 5)).toBe(INNER_R);
    expect(fillRadius(0.5, 5)).toBeCloseTo(INNER_R + petalLength(5) * 0.1);
    expect(fillRadius(8, 8)).toBe(INNER_R + 106 + 4);
    expect(fillRadius(9, 8)).toBe(INNER_R + 106 + 4);
  });

  it('puts each label 14 px past its tip and inside the 340 px box', () => {
    const top = labelPoint(0, 1);
    expect(top.x).toBeCloseTo(LC);
    expect(top.y).toBeCloseTo(LC - (INNER_R + 39.5 + 14));
    for (const [i, k] of K.entries()) {
      const p = labelPoint(i, k.max);
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(340);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(340);
    }
  });

  it('has 12 sparks 70 px out, alternating colours', () => {
    expect(SPARKS).toHaveLength(12);
    expect(SPARKS[0]).toEqual({ x: 70, y: 0, gold: false });
    expect(SPARKS[3]).toMatchObject({ x: 0, y: 70, gold: true });
  });

  it('makes the same 28-petal shower every time, within the screen and the board’s timing', () => {
    // The board starts petals 2.2–3.8 s in and lets each fall for 2.6–4.4 s; the shower is removed at 7.6 s.
    const a = showerPetals(), b = showerPetals();
    expect(a).toEqual(b);
    expect(a).toHaveLength(28);
    for (const p of a) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(380);
      expect(p.delay).toBeGreaterThanOrEqual(2200);
      expect(p.delay).toBeLessThanOrEqual(3800);
      expect(p.dur).toBeGreaterThanOrEqual(2.6);
      expect(p.dur).toBeLessThanOrEqual(4.4);
    }
  });
});

describe('count-up and summary', () => {
  it('counts 0 to the score with an ease-out and lands exactly on it', () => {
    expect(countUp(26, 0)).toBe(0);
    expect(countUp(26, 750)).toBe(23); // 26 · (1 − 0.5³) = 22.75
    expect(countUp(26, 1500)).toBe(26);
    expect(countUp(26, 9000)).toBe(26);
  });

  it('steps a half-point score by halves', () => {
    for (let ms = 0; ms <= 1500; ms += 100) expect(countUp(22.5, ms) * 2 % 1).toBe(0);
    expect(countUp(22.5, 1500)).toBe(22.5);
  });

  it('formats whole and half scores', () => {
    expect(formatScore(26)).toBe('26');
    expect(formatScore(22.5)).toBe('22.5');
  });

  it('picks the two heaviest full kootas in koota order and the lowest one', () => {
    expect(summaryPicks(K)).toEqual({ full: ['bhakoot', 'nadi'], low: 'grahaMaitri' });
  });

  it('can have no full koota and no low one', () => {
    const half = K.map((k) => ({ ...k, points: k.max / 2 }));
    expect(summaryPicks(half)).toEqual({ full: [], low: null });
    expect(summaryPicks([{ id: 'nadi', points: 8, max: 8 }])).toEqual({ full: ['nadi'], low: null });
  });
});

describe('firstLetter', () => {
  it('takes the first grapheme, upper-cased', () => {
    expect(firstLetter('meghana')).toBe('M');
    expect(firstLetter('  Kiran')).toBe('K');
    expect(firstLetter('మేఘన')).toBe('మే');
    expect(firstLetter('')).toBe('');
  });
});

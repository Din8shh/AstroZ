import { describe, expect, it } from 'vitest';
import { MUGGU_DOTS, MUGGU_PATHS, MUGGU_SIZE, ringPoints, rosePoints, wavePoints } from '../../src/app/muggu';
import { atStartPage } from '../../src/app/router';

const C = MUGGU_SIZE / 2;
const radii = (pts: readonly (readonly [number, number])[]) => pts.map(([x, y]) => Math.hypot(x - C, y - C));

describe('Welcome muggu geometry', () => {
  it('the rose has eight petals that meet at the centre and reach radius 72', () => {
    const r = radii(rosePoints());
    expect(Math.min(...r)).toBeLessThan(3); // sampled every 1°: the nearest samples to the centre crossing at 22.5° are 2.5 px out
    expect(Math.max(...r)).toBeCloseTo(72, 5);
    // a petal tip every 45°: r = 72 at θ = k·45° for the 8 tips (cos 4θ = ±1)
    const pts = rosePoints();
    const tips = pts.filter((_, i) => i % 45 === 0).map(([x, y]) => Math.hypot(x - C, y - C));
    expect(tips).toHaveLength(8);
    for (const t of tips) expect(t).toBeCloseTo(72, 5);
  });
  it('the loop ring stays between radius 87 and 117 and makes 16 loops', () => {
    const r = radii(ringPoints());
    expect(Math.min(...r)).toBeCloseTo(87, 0);
    expect(Math.max(...r)).toBeCloseTo(117, 0);
    const outer = r.filter((v, i) => v > r[(i + r.length - 1) % r.length]! && v >= r[(i + 1) % r.length]!).length;
    expect(outer).toBe(16); // the 17t term against one turn of the circle: 17 − 1 loops
  });
  it('the border waves eight times between radius 119 and 137', () => {
    const r = radii(wavePoints());
    expect(Math.min(...r)).toBeCloseTo(119, 5);
    expect(Math.max(...r)).toBeCloseTo(137, 5);
  });
  it('paths are closed and stay inside the 300 px box (with the kumkum dots on its edge)', () => {
    for (const d of Object.values(MUGGU_PATHS)) {
      expect(d.startsWith('M') && d.endsWith('Z')).toBe(true);
      const nums = d.slice(1, -1).split(/[ L]/).map(Number);
      expect(Math.min(...nums)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...nums)).toBeLessThanOrEqual(MUGGU_SIZE);
    }
  });
  it('32 dots: 8 gold, 16 white, 8 kumkum, popping in that order', () => {
    expect(MUGGU_DOTS.map((d) => d.tone).join(',')).toBe([...Array(8).fill('gold'), ...Array(16).fill('white'), ...Array(8).fill('kumkum')].join(','));
    const first = (tone: string) => MUGGU_DOTS.find((d) => d.tone === tone)!.delay;
    expect(first('gold')).toBeLessThan(first('white'));
    expect(first('white')).toBeLessThan(first('kumkum'));
    expect(Math.max(...MUGGU_DOTS.map((d) => d.delay))).toBeLessThan(1300);
  });
});

describe('Welcome shows only at the start page', () => {
  it('the bare address and #/ are the start page; a link to a screen is not', () => {
    for (const h of ['', '#', '#/']) expect(atStartPage(h)).toBe(true);
    for (const h of ['#/today', '#/wishes', '#/family/new']) expect(atStartPage(h)).toBe(false);
  });
});

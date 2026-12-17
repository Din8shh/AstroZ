import { describe, expect, it } from 'vitest';
import data from '../../src/app/data/asterisms.json';
import { asterismOf, moonSpot, phaseNumber, project, rewindDate, segmentPath, starRadius } from '../../src/app/asterism';

describe('asterisms.json', () => {
  it('has a source, version and notes, and one shape for each of the 27 nakshatras', () => {
    expect(data.source).toMatch(/HYG/);
    expect(data.version).toBeTruthy();
    expect(data.notes).toBeTruthy();
    expect(data.asterisms.map((a) => a.nakshatra)).toEqual(Array.from({ length: 27 }, (_, i) => i + 1));
  });
  it('every star has a position and magnitude, and every line joins stars of its own shape', () => {
    for (const a of data.asterisms) {
      expect(a.stars.length).toBeGreaterThan(0);
      for (const st of a.stars) {
        expect(st.ra).toBeGreaterThanOrEqual(0);
        expect(st.ra).toBeLessThan(360);
        expect(Math.abs(st.dec)).toBeLessThanOrEqual(90);
        expect(typeof st.mag).toBe('number');
      }
      for (const line of a.lines) for (const i of line) expect(i).toBeLessThan(a.stars.length);
    }
  });
  it('the yogataras are where catalogues put them (J2000, within 0.05°)', () => {
    const near = (n: number, id: string, ra: number, dec: number) => {
      const st = asterismOf(n).stars.find((x) => x.id === id)!;
      expect(Math.abs(st.ra - ra)).toBeLessThan(0.05);
      expect(Math.abs(st.dec - dec)).toBeLessThan(0.05);
    };
    near(4, 'α Tau', 68.98, 16.51); // Aldebaran
    near(14, 'α Vir', 201.30, -11.16); // Spica
    near(15, 'α Boo', 213.92, 19.18); // Arcturus
    near(18, 'α Sco', 247.35, -26.43); // Antares
  });
});

describe('project', () => {
  const box = { cx: 175, cy: 211, w: 140, h: 100 };
  it('Rohini: fits the box, Aldebaran is the bright warm star and sits east (left) of ε Tau', () => {
    const d = project(asterismOf(4), box);
    expect(d.box.x1 - d.box.x0).toBeLessThanOrEqual(140.5);
    expect(d.box.y1 - d.box.y0).toBeLessThanOrEqual(100.5);
    const ald = d.stars[d.bright]!;
    expect(ald.star.name).toBe('Aldebaran');
    expect(ald.warm).toBe(true);
    const eps = d.stars.find((x) => x.star.id === 'ε Tau')!;
    expect(ald.x).toBeLessThan(eps.x);
    expect(eps.y).toBeLessThan(ald.y); // ε Tau is further north: higher on screen
    expect(d.paths).toHaveLength(1);
    expect(d.paths[0]!.len).toBeGreaterThan(100);
  });
  it('a single star sits at the centre; a tight cluster is capped in scale', () => {
    const one = project(asterismOf(14), box);
    expect([one.stars[0]!.x, one.stars[0]!.y]).toEqual([175, 211]);
    const pleiades = project(asterismOf(3), box, 60);
    expect(pleiades.box.x1 - pleiades.box.x0).toBeLessThan(80);
  });
  it('the Moon sits left of the shape, never off the left edge', () => {
    const d = project(asterismOf(4), box);
    const m = moonSpot(d);
    expect(m.x).toBeLessThan(d.box.x0);
    expect(m.x).toBeGreaterThanOrEqual(46);
  });
});

describe('small helpers', () => {
  it('star sizes follow magnitude', () => {
    expect(starRadius(0.87)).toBeCloseTo(5.5, 1);
    expect(starRadius(3.5)).toBeCloseTo(3.3, 1);
    expect(starRadius(9)).toBe(1.6);
  });
  it('moon phase from the Sun–Moon elongation: new, full, waning', () => {
    expect(phaseNumber(100, 100)).toBe(0.5);
    expect(phaseNumber(10, 190)).toBe(15.5);
    expect(phaseNumber(350, 80)).toBeCloseTo(8, 5);
  });
  it('segment paths and the rewind counter', () => {
    expect(segmentPath(0, 12)).toMatch(/^M[-\d.]+ [-\d.]+L/);
    expect(rewindDate('2026-12-17', '1996-03-25', 0)).toBe('2026-12-17');
    expect(rewindDate('2026-12-17', '1996-03-25', 1)).toBe('1996-03-25');
    expect(rewindDate('2026-12-17', '1996-03-25', 0.5) < '2000-01-01').toBe(true); // ease-out: most of the way at half time
  });
});

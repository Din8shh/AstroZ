// Display geometry for Reveal's birth sky (handover sections 5 and 7): the 27 asterism shapes from
// data/asterisms.json projected into the sky box, star sizes from magnitude, segment-ring paths for the fact tiles,
// and the Moon's phase for the drawing. None of this is astrology: it draws what the engine already returned.
import data from './data/asterisms.json';

export type CatalogStar = { id: string; name?: string; ra: number; dec: number; mag: number; ci?: number; hip?: number };
export type Asterism = { nakshatra: number; stars: CatalogStar[]; lines: number[][]; note?: string };
export type DrawnStar = { x: number; y: number; r: number; warm: boolean; star: CatalogStar };
export type Drawn = { stars: DrawnStar[]; paths: { d: string; len: number }[]; bright: number; box: { x0: number; y0: number; x1: number; y1: number } };

const ASTERISMS = (data as { asterisms: Asterism[] }).asterisms;

/** The shape for nakshatra n (1–27). */
export function asterismOf(n: number): Asterism {
  const a = ASTERISMS.find((x) => x.nakshatra === n);
  if (!a) throw new Error(`no asterism for nakshatra ${n}`);
  return a;
}

/** Board sizes: Aldebaran (mag 0.87) is 5.5 px, the Hyades around mag 3.5 about 3.3 px. */
export const starRadius = (mag: number) => Math.max(1.6, Math.min(6, 5.5 - (mag - 0.9) * 0.84));

/** Project an asterism into a box (sky view: north up, east to the left) and fit it, at most `maxScale` px per degree. */
export function project(a: Asterism, box: { cx: number; cy: number; w: number; h: number }, maxScale = 60): Drawn {
  const ra0 = a.stars.reduce((s, x) => s + x.ra, 0) / a.stars.length;
  const dec0 = a.stars.reduce((s, x) => s + x.dec, 0) / a.stars.length;
  const k = Math.cos((dec0 * Math.PI) / 180);
  const raw = a.stars.map((s) => {
    let d = s.ra - ra0;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return { x: -d * k, y: -(s.dec - dec0) };
  });
  const xs = raw.map((p) => p.x), ys = raw.map((p) => p.y);
  const spanX = Math.max(...xs) - Math.min(...xs), spanY = Math.max(...ys) - Math.min(...ys);
  const scale = Math.min(maxScale, spanX ? box.w / spanX : Infinity, spanY ? box.h / spanY : Infinity);
  const midX = (Math.max(...xs) + Math.min(...xs)) / 2, midY = (Math.max(...ys) + Math.min(...ys)) / 2;
  const round = (v: number) => Math.round(v * 10) / 10;
  const stars = raw.map((p, i) => {
    const s = a.stars[i]!;
    return { x: round(box.cx + (p.x - midX) * scale), y: round(box.cy + (p.y - midY) * scale), r: Math.round(starRadius(s.mag) * 10) / 10, warm: (s.ci ?? 0) >= 1, star: s };
  });
  const paths = a.lines.map((line) => {
    const pts = line.map((i) => stars[i]!);
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
    return { d: pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(''), len: Math.ceil(len) };
  });
  let bright = 0;
  a.stars.forEach((s, i) => { if (s.mag < a.stars[bright]!.mag) bright = i; });
  const sx = stars.map((p) => p.x), sy = stars.map((p) => p.y);
  return { stars, paths, bright, box: { x0: Math.min(...sx), y0: Math.min(...sy), x1: Math.max(...sx), y1: Math.max(...sy) } };
}

/** Where the Moon sits beside the asterism: left of it and level with its top (board: 46 px left, 4 px down). */
export function moonSpot(d: Drawn, minX = 46): { x: number; y: number } {
  return { x: Math.max(minX, Math.round(d.box.x0 - 46)), y: Math.round(d.box.y0 + 4) };
}

/** Reveal's birth sky, where the asking flow's five stars land: this shape, moved into a 390 px wide sky. */
export const SKY_SHIFT = { x: 20, y: -26 };
export const birthShape = (nakshatra: number) => project(asterismOf(nakshatra), { cx: 175, cy: 211, w: 140, h: 100 });

/** The Moon's phase for the drawing, as the fractional day number moonPath() takes (1–30), from the Sun–Moon
 *  elongation the chart already has. A display mapping only; tithi itself comes from the engine elsewhere. */
export function phaseNumber(sunLongitude: number, moonLongitude: number): number {
  const e = (((moonLongitude - sunLongitude) % 360) + 360) % 360;
  return Math.min(30, e / 12 + 0.5);
}

/** One segment of a fact tile's ring (inner radius 6, outer 14, small gaps), as on the board. */
export function segmentPath(i: number, n: number): string {
  const g = 0.06;
  const a1 = (i / n) * 2 * Math.PI - Math.PI / 2 + g, a2 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2 - g;
  const P = (a: number, r: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  return `M${P(a1, 6)}L${P(a1, 14)}A14 14 0 0 1 ${P(a2, 14)}L${P(a2, 6)}A6 6 0 0 0 ${P(a1, 6)}Z`;
}

/** Eased date between today and the birth date for the rewind counter (ease-out quart, k in 0…1). */
export function rewindDate(from: string, to: string, k: number): string {
  const a = Date.parse(`${from}T00:00:00Z`), b = Date.parse(`${to}T00:00:00Z`);
  const e = 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 4);
  return new Date(a + (b - a) * e).toISOString().slice(0, 10);
}

// Design 2.0 marriage lotus (handover section 5, design/handoff-2/Match.dc.html): geometry, the count-up and the
// summary picks. Pure display mapping of the engine's koota points; no astrology is calculated here.
//
// Eight petals in koota order (Varna … Nadi), petal i rotated −90 + 45i degrees about the centre (Varna points up).
// Petal length L = 30 + 9.5·max, half-width W = 12 + 1.9·max, from an inner radius of 48. A petal is filled by a
// circle of radius 48 + L·points/max clipped to the petal, so a full koota fills its petal to the tip.

/** Lotus viewBox size and centre (the 340 px flower). */
export const LOTUS = 340;
export const LC = LOTUS / 2;
export const INNER_R = 48;

/** "26", "22.5": whole scores without a decimal, halves with one. */
export const formatScore = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export const petalRotation = (i: number) => -90 + 45 * i;
export const petalLength = (max: number) => 30 + 9.5 * max;
export const petalHalfWidth = (max: number) => 12 + 1.9 * max;

const f1 = (n: number) => Number(n.toFixed(2));

/** The petal outline, pointing right (0°) from the inner radius; the caller rotates it into place. */
export function petalPath(max: number): string {
  const L = petalLength(max), W = petalHalfWidth(max), x = LC + INNER_R, tip = x + L, c = LC;
  return `M${f1(x)} ${c}C${f1(x + L * 0.22)} ${f1(c - W)} ${f1(x + L * 0.7)} ${f1(c - W * 0.85)} ${f1(tip)} ${c}`
    + `C${f1(x + L * 0.7)} ${f1(c + W * 0.85)} ${f1(x + L * 0.22)} ${f1(c + W)} ${f1(x)} ${c}Z`;
}

/** The midrib line along the petal. */
export function veinPath(max: number): string {
  const x = LC + INNER_R, tip = x + petalLength(max);
  return `M${f1(x + 6)} ${LC}L${f1(tip - 8)} ${LC}`;
}

/** Radius of the filling circle: the inner radius plus the filled share of the petal (a little past the tip when full). */
export function fillRadius(points: number, max: number): number {
  const f = max > 0 ? Math.max(0, Math.min(1, points / max)) : 0;
  return f1(INNER_R + petalLength(max) * f + (f >= 1 ? 4 : 0));
}

/** Where the "points/max" label sits: 14 px beyond the tip, on the petal's axis. */
export function labelPoint(i: number, max: number): { x: number; y: number } {
  const a = (petalRotation(i) * Math.PI) / 180, R = INNER_R + petalLength(max) + 14;
  return { x: f1(LC + R * Math.cos(a)), y: f1(LC + R * Math.sin(a)) };
}

/** The 12 sparks of the burst: unit offsets of 70 px, every 30 degrees, alternating gold and pink. */
export const SPARKS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6;
  return { x: Math.round(Math.cos(a) * 70), y: Math.round(Math.sin(a) * 70), gold: i % 2 === 1 };
});

/** A fixed-seed generator, so every render (and every screenshot) shows the same shower and stars. */
export function seeded(seed: number): () => number {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

export type FallingPetal = { x: number; size: number; delay: number; dur: number; dx: number; rot: number; colour: number };

/** The board's 28-petal shower (x across 0…380 px of a 390 px screen, 2.2–3.8 s in). Colours index PETAL_COLOURS. */
export function showerPetals(count = 28, seed = 31): FallingPetal[] {
  const rnd = seeded(seed);
  // The board draws 44 stars from the same seed first; skip them so the shower matches the board's.
  for (let i = 0; i < 44 * 5; i++) rnd();
  return Array.from({ length: count }, (_, i) => ({
    x: Math.round(rnd() * 380), size: Math.round(12 + rnd() * 10), delay: Math.round(2200 + rnd() * 1600),
    dur: Number((2.6 + rnd() * 1.8).toFixed(2)), dx: Math.round(-60 + rnd() * 120), rot: Math.round(240 + rnd() * 480), colour: i % 5,
  }));
}
export const PETAL_COLOURS = ['#FF9F1C', '#F5C43A', '#FF6F91', '#E5484D', '#FFB020'] as const;

/** Ease-out cubic, the count-up's curve. */
export const easeOutCubic = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

/**
 * The centre number while it counts up: `elapsed` ms after the count starts, over `dur` ms. Whole scores step by
 * one, half-point scores by halves, and the last frame is exactly the score.
 */
export function countUp(score: number, elapsed: number, dur = 1500): number {
  if (elapsed >= dur) return score;
  const v = score * easeOutCubic(elapsed / dur);
  return Number.isInteger(score) ? Math.round(v) : Math.round(v * 2) / 2;
}

export type KootaPoints = { id: string; points: number; max: number };

/**
 * The detail card's one-line summary, picked from the koota points: the (up to two) heaviest kootas at full points,
 * listed in koota order, and the heaviest koota below half its points. Either may be empty.
 */
export function summaryPicks(kootas: KootaPoints[]): { full: string[]; low: string | null } {
  const order = new Map(kootas.map((k, i) => [k.id, i]));
  const full = kootas.filter((k) => k.max > 0 && k.points >= k.max)
    .sort((a, b) => b.max - a.max).slice(0, 2)
    .sort((a, b) => order.get(a.id)! - order.get(b.id)!).map((k) => k.id);
  const low = kootas.filter((k) => k.max > 0 && k.points / k.max < 0.5)
    .sort((a, b) => a.points / a.max - b.points / b.max || b.max - a.max)[0];
  return { full, low: low?.id ?? null };
}

/** The first written letter (grapheme), so a Telugu name shows "మే", not a bare consonant. */
export function firstLetter(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '';
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: 'grapheme' }) => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter;
  const first = Seg ? (new Seg(undefined, { granularity: 'grapheme' }).segment(trimmed)[Symbol.iterator]().next().value?.segment ?? '') : Array.from(trimmed)[0] ?? '';
  return first.toLocaleUpperCase();
}

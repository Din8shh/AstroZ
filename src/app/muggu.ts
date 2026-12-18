// Geometry of the Welcome muggu (Design 2.0 Onboarding board): an 8-petal rose, a loop ring
// (epitrochoid; its 17t term gives 16 loops) and a wave border around a kumkum bindu, in a 300 × 300 box centred on 150, 150.
// Display only: no astrology here.

export const MUGGU_SIZE = 300;
const C = MUGGU_SIZE / 2;

export type Pt = readonly [number, number];
export type MugguDot = { x: number; y: number; r: number; tone: 'gold' | 'white' | 'kumkum'; delay: number };

/** n angles evenly spaced over one turn. */
const turns = (n: number) => Array.from({ length: n }, (_, i) => (i * 2 * Math.PI) / n);
const closed = (pts: Pt[]) => `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;

/** Rose r = 72·cos 4θ: eight petals, each passing through the centre. */
export const rosePoints = (): Pt[] => turns(360).map((t) => [C + 72 * Math.cos(4 * t) * Math.cos(t), C + 72 * Math.cos(4 * t) * Math.sin(t)]);
/** Epitrochoid of radius 102 with loops of 15: 16 loops, one between each pair of white dots. */
export const ringPoints = (): Pt[] => turns(720).map((t) => [C + 102 * Math.cos(t) - 15 * Math.cos(17 * t), C + 102 * Math.sin(t) - 15 * Math.sin(17 * t)]);
/** Border that waves eight times between radius 119 and 137. */
export const wavePoints = (): Pt[] => turns(320).map((t) => { const r = 128 + 9 * Math.cos(8 * t); return [C + r * Math.cos(t), C + r * Math.sin(t)]; });

export const MUGGU_PATHS = { rose: closed(rosePoints()), ring: closed(ringPoints()), wave: closed(wavePoints()) };

/** The dots (pulli): 8 gold between the petals, 16 white inside the ring, 8 kumkum outside the border, popping in that order. */
export const MUGGU_DOTS: MugguDot[] = [
  ...Array.from({ length: 8 }, (_, k): MugguDot => { const a = (k * Math.PI) / 4 + Math.PI / 8; return { x: C + 40 * Math.cos(a), y: C + 40 * Math.sin(a), r: 3.2, tone: 'gold', delay: 80 + k * 50 }; }),
  ...Array.from({ length: 16 }, (_, k): MugguDot => { const a = (k * Math.PI) / 8 + Math.PI / 16; return { x: C + 108 * Math.cos(a), y: C + 108 * Math.sin(a), r: 2.6, tone: 'white', delay: 420 + k * 30 }; }),
  ...Array.from({ length: 8 }, (_, k): MugguDot => { const a = (k * Math.PI) / 4; return { x: C + 148 * Math.cos(a), y: C + 148 * Math.sin(a), r: 3.6, tone: 'kumkum', delay: 900 + k * 40 }; }),
];

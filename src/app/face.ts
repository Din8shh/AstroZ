// Faces in muggu line (Design 3.0, step 1 of the asking flow): rice-flour strokes that draw themselves when the reader
// says who the person is. Relation and gender only choose the drawing; no photo, no likeness. Static markup built
// from numbers and constants (never user input), so MugguFace may set it as HTML, as Icon does.
export type FaceKind = 'f' | 'm' | 'mother' | 'father' | 'son' | 'daughter' | 'any';

type Flour = { w?: number; c?: string; delay?: number; o?: number };

const flour = (d: string, { w = 2.4, c = '#FFF6E6', delay = 0, o = 1 }: Flour = {}) =>
  `<path data-draw pathLength="1" d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="${o}" style="animation-delay:${delay}ms"/>`;

/** A closed ring of small loops, as on a muggu's border. */
export function loopRing(cx: number, cy: number, R: number, amp: number, k: number, steps: number): string {
  const pts: string[] = []; for (let i = 0; i < steps; i++) { const t = (i * 2 * Math.PI) / steps; pts.push(`${(cx + R * Math.cos(t) - amp * Math.cos(k * t)).toFixed(1)} ${(cy + R * Math.sin(t) - amp * Math.sin(k * t)).toFixed(1)}`); }
  return `M${pts.join('L')}Z`;
}
/** The inside of a 200 by 200 svg. f: a woman, m: a man, any: not chosen yet (a dotted outline). */
export function faceMarkup(kind: FaceKind, ring = true): string {
  const f = flour, gold = '#F5C43A', red = '#F0606A', out: string[] = [];
  if (ring) out.push(f(loopRing(100, 100, 88, 7.5, 25, 900), { w: 1.3, o: 0.55 }), ...Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12 + Math.PI / 24; return `<circle cx="${(100 + 90 * Math.cos(a)).toFixed(1)}" cy="${(100 + 90 * Math.sin(a)).toFixed(1)}" r="1.5" fill="#FFF6E6" opacity=".8"/>`; }));
  const kid = kind === 'son' || kind === 'daughter';
  const T0 = kid ? 'translate(12 20) scale(.88)' : 'translate(0 2)';
  const g: string[] = [];
  const eyes = () => { g.push(f('M79 95q7 5.5 14 0', { delay: 260 }), f('M107 95q7 5.5 14 0', { delay: 260 }), f('M78 84q8-5.5 16-1.5', { w: 1.8, delay: 240 }), f('M106 82.5q8-4 16 1.5', { w: 1.8, delay: 240 }), f('M100 94q-1 8-3 12 3 2.4 6 .4', { w: 1.8, delay: 300 })); };
  const smile = () => g.push(f('M89 116q11 8.5 22 0', { delay: 330 }));
  const bindi = (y = 77) => g.push(`<circle data-pop style="animation-delay:520ms" cx="100" cy="${y}" r="3.6" fill="${red}"/>`);
  const tilak = () => g.push(f('M100 70v10', { c: red, w: 3.4, delay: 520 }));
  const jaw = () => g.push(f('M66 84c0 34 15 54 34 54s34-20 34-54', { delay: 80 }));
  const sareeBody = () => g.push(f('M88 134v9c-3 8-32 9-40 31', { delay: 360 }), f('M112 134v9c3 8 32 9 40 31', { delay: 360 }), f('M112 144c-10 13-34 19-48 30M118 149c-8 11-26 18-38 25', { w: 1.7, delay: 420 }), f('M86 145q14 15 28 0', { c: gold, w: 2, delay: 440 }), `<circle cx="100" cy="155.5" r="3" fill="${gold}"/>`);
  const kurta = () => g.push(f('M88 134v9c-3 8-32 9-40 31', { delay: 360 }), f('M112 134v9c3 8 32 9 40 31', { delay: 360 }), f('M88 143l12 15 12-15', { delay: 400 }), f('M100 158v16', { w: 1.7, delay: 430 }));
  const jhumka = (y = 106) => { for (const x of [63.5, 136.5]) g.push(`<path d="M${x - 4} ${y + 6}h8l-1.6-5.6h-4.800z" fill="${gold}"/><circle cx="${x}" cy="${y - 2}" r="1.8" fill="${gold}"/>`); };
  const flowers = (pts: [number, number][]) => g.push(...pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.1" fill="#FFF6E6"/>`));
  if (kind === 'any') {
    return `${ring ? `<circle cx="100" cy="100" r="88" fill="none" stroke="#CFC8FF" stroke-width="1.4" stroke-dasharray="1 8" stroke-linecap="round" opacity=".7"/>` : ''}<g fill="none" stroke="#CFC8FF" stroke-width="1.8" stroke-dasharray="1 6.5" stroke-linecap="round" opacity=".85"><path d="M66 86c0 34 15 54 34 54s34-20 34-54c0-26-14-38-34-38S66 60 66 86z"/><path d="M88 136v9c-3 8-32 9-40 31M112 136v9c3 8 32 9 40 31"/></g>`;
  }
  if (kind === 'f' || kind === 'mother') {
    g.push(f('M66 86c-2-24 14-34 34-36 20 2 36 12 34 36', { delay: 0 }), f('M100 50c-6 12-20 20-34 26M100 50c6 12 20 20 34 26', { delay: 60 }));
    g.push(f('M66 92c-7-2-13-20-7-36 6-14 22-22 41-22s35 8 41 22c6 16 0 34-7 36', { delay: 0 }));
    if (kind === 'mother') { g.push(f('M118 36c4-12 22-12 25 0 2 8-3 14-9 15', { delay: 120 })); flowers([[113, 30], [121, 24.5], [130.5, 22], [140, 24.5], [147, 32]]); g.push(f('M75 52c8-6 14-9 22-10M106 42c8 1 15 5 20 10', { w: 1.3, o: 0.7, delay: 140 })); }
    else { g.push(f('M137 92c8 14 6 30 0 46s-4 24 2 32M129 118c4 12 3 22-1 34', { delay: 120 }), f('M130 134q7 3 9-3M128 150q6 3 9-2', { w: 1.5, delay: 180 })); flowers([[139, 74], [143, 82], [144.5, 91], [143, 100]]); }
    jaw(); eyes(); smile(); bindi(); jhumka(); sareeBody();
  } else if (kind === 'm' || kind === 'father') {
    g.push(f('M66 88c-6-4-8-18-3-30 6-15 20-22 38-21 18 0 31 8 36 21 4 12 2 25-3 30', { delay: 0 }), f('M66 78c10-2 18-8 24-16 10 8 28 12 44 14', { delay: 60 }));
    if (kind === 'father') g.push(f('M72 60c6-8 14-12 24-13M108 46c9 1 16 5 21 12', { w: 1.3, o: 0.7, delay: 120 }));
    jaw(); g.push(f('M66 92c-5-3-8 2-6 8 1 5 5 8 8 7M134 92c5-3 8 2 6 8-1 5-5 8-8 7', { w: 1.8, delay: 160 }));
    eyes(); g.push(f('M85 111c5-5 11-4 15-1 4-3 10-4 15 1-5 3-10 3-15 0-5 3-10 3-15 0z', { w: 2, delay: 320 }), f('M93 120q7 4 14 0', { w: 1.8, delay: 340 })); tilak(); kurta();
    if (kind === 'father') g.push(f('M121 147c-4 10-8 18-14 27', { w: 1.6, c: gold, delay: 440 }));
  } else if (kind === 'son') {
    g.push(f('M66 88c-7-6-8-24 0-34 8-11 22-15 36-14 16 1 28 8 32 20 3 10 1 22-2 28', { delay: 0 }), f('M68 76c8-1 10-8 14-12 4 6 12 9 18 8 8 5 20 6 32 4', { delay: 60 }), f('M100 40c-3-8 3-13 9-11M106 41c1-5 6-7 10-5', { delay: 120 }));
    jaw(); g.push(f('M66 92c-5-3-8 2-6 8 1 5 5 8 8 7M134 92c5-3 8 2 6 8-1 5-5 8-8 7', { w: 1.8, delay: 160 })); eyes(); g.push(f('M87 114q13 12 26 0', { delay: 330 })); tilak(); kurta();
  } else {
    g.push(f('M66 86c-2-24 14-34 34-36 20 2 36 12 34 36', { delay: 0 }), f('M100 50c-6 12-20 20-34 26M100 50c6 12 20 20 34 26', { delay: 60 }), f('M66 90c-7-4-12-20-6-34 6-13 20-20 40-20s34 7 40 20c6 14 1 30-6 34', { delay: 0 }));
    for (const s of [-1, 1]) { const x = (v: number) => 100 + s * v; g.push(f(`M${x(40)} 88C${x(54)} 94 ${x(52)} 108 ${x(46)} 116S${x(48)} 134 ${x(52)} 140`, { delay: 120 }), f(`M${x(36)} 92C${x(42)} 100 ${x(40)} 110 ${x(38)} 116`, { w: 1.6, delay: 140 }), `<g fill="${red}"><path d="M${x(48)} 142l${-s * 8}-5v10zM${x(48)} 142l${s * 8}-5v10z"/></g>`); }
    jaw(); eyes(); g.push(f('M87 114q13 12 26 0', { delay: 330 })); bindi(); kurta();
  }
  out.push(`<g transform="${T0}">${g.join('')}</g>`);
  return out.join('');
}

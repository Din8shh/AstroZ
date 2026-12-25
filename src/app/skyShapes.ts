// Small pieces the first screen draws its night sky with. Kept apart from the lotus and the icon set, so Today's
// first download carries only these.

/** A fixed-seed generator, so every render (and every screenshot) shows the same shower and stars. */
export function seeded(seed: number): () => number {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

/** A four-point star centred on (x, y) with radius r, as a path. */
export function star4(x: number, y: number, r: number): string {
  const q = r * 0.24, f = (v: number) => Math.round(v * 100) / 100;
  return `M${f(x)} ${f(y - r)}C${f(x + q * 0.4)} ${f(y - q)} ${f(x + q)} ${f(y - q * 0.4)} ${f(x + r)} ${f(y)}C${f(x + q)} ${f(y + q * 0.4)} ${f(x + q * 0.4)} ${f(y + q)} ${f(x)} ${f(y + r)}C${f(x - q * 0.4)} ${f(y + q)} ${f(x - q)} ${f(y + q * 0.4)} ${f(x - r)} ${f(y)}C${f(x - q)} ${f(y - q * 0.4)} ${f(x - q * 0.4)} ${f(y - q)} ${f(x)} ${f(y - r)}Z`;
}

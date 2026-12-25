// Enforces CLAUDE.md "Architecture rules" that a type checker cannot.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(name) ? [p] : [];
  });
}
const SRC = files('src').map((p) => ({ path: relative('.', p).split(sep).join('/'), text: readFileSync(p, 'utf8') }));
const imports = (text: string) => [...text.matchAll(/(?:import|from)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1] ?? '');

describe('architecture', () => {
  it('only src/engine/ephemeris/ imports the ephemeris library', () => {
    const offenders = SRC.filter((f) => !f.path.startsWith('src/engine/ephemeris/'))
      .filter((f) => imports(f.text).some((i) => /swisseph|astronomy-engine/.test(i)))
      .map((f) => f.path);
    expect(offenders).toEqual([]);
  });

  it('the UI reaches the engine only through client.ts and api.ts', () => {
    const offenders = SRC.filter((f) => !f.path.startsWith('src/engine/'))
      .flatMap((f) => imports(f.text).filter((i) => /engine\//.test(i) && !/engine\/(client|api)$/.test(i)).map((i) => `${f.path} → ${i}`));
    expect(offenders).toEqual([]);
  });

  // A class that is not in its stylesheet is undefined at run time: the screen loses its layout and nothing else fails.
  it('every CSS module class a component names is in its stylesheet', () => {
    const missing = SRC.flatMap((f) => [...f.text.matchAll(/import (\w+) from '([^']+\.module\.css)'/g)].flatMap(([, name = '', sheet = '']) => {
      const css = readFileSync(join(dirname(f.path), sheet), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      const classes = new Set([...css.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]));
      const used = [...f.text.matchAll(new RegExp(`(?<![\\w.$])${name}\\.([A-Za-z_]\\w*)`, 'g'))].map((m) => m[1]);
      return used.filter((c) => !classes.has(c)).map((c) => `${f.path}: ${c} (${sheet})`);
    }));
    expect(missing).toEqual([]);
  });
});

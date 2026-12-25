import { describe, expect, it } from 'vitest';
import te from '../../src/content/te.json';
import en from '../../src/content/en.json';
import { parseHash } from '../../src/app/router';

describe('content catalogs', () => {
  const pending = new Set<string>((te as { $pending?: string[] }).$pending ?? []);
  const draft: string[] = (te as { $draft?: string[] }).$draft ?? [];
  const borrowed: Record<string, string> = (te as { $borrowed?: Record<string, string> }).$borrowed ?? {};
  const LISTS = new Set(['$pending', '$draft', '$borrowed']);
  const teKeys = Object.keys(te).filter((k) => !LISTS.has(k));

  it('te and en have exactly the same keys', () => {
    expect(teKeys.sort()).toEqual(Object.keys(en).sort());
  });

  it('every string is non-empty', () => {
    for (const [k, v] of [...Object.entries(te), ...Object.entries(en)]) {
      if (LISTS.has(k)) continue;
      expect(String(v).trim(), k).not.toBe('');
    }
  });

  it('Telugu strings are not left in English (except brand-neutral keys)', () => {
    const latinOnly = new Set(['lang.en', '$source', ...LISTS, 'ask.date.use', 'reveal.titleOf', 'reveal.saved', 'exit.task', 'why.title', 'future.span', 'future.d.range', 'today.range', 'today.wheel.valueText', 'match.summary.and', 'kept.returns', 'mind.pick', 'worry.if', 'worry.fromName', 'mh.joined']); // why.title is a pure template: {koota} · {points}/{max}; match.summary.and is {a}, {b} (the board's Telugu joins with a comma); the Design 3.0 ones are a bare {name}, {date}, {rasi} or {task}
    for (const [k, v] of Object.entries(te)) {
      if (latinOnly.has(k) || pending.has(k)) continue;
      expect(/[ఀ-౿]/.test(String(v)), `te.${k} has no Telugu script`).toBe(true);
    }
  });

  if (pending.size) it.todo(`human-written Telugu needed for content keys: ${[...pending].join(', ')}`);

  // Design 3.0: no Telugu is written by Claude. A new line either stays English ($pending) or is put together from
  // Telugu the app already has ($borrowed), and this proves that nothing else got in.
  it('every $borrowed key is exactly the words it says it borrows', () => {
    const T = te as unknown as Record<string, string>;
    for (const [k, from] of Object.entries(borrowed)) {
      expect(k in en, `$borrowed lists unknown key ${k}`).toBe(true);
      expect(pending.has(k) || draft.includes(k), `${k} is on two lists`).toBe(false);
      if (from.startsWith('~')) {
        const [src, word] = from.slice(1).split(':') as [string, string];
        expect(T[src], `te.${k}`).toContain(word);
        expect(T[k], `te.${k}`).toBe(word);
        continue;
      }
      // <key> is a whole line, <key:words> some words of it.
      const words = from.replace(/<([^>:]+)(?::([^>]+))?>/g, (_, src: string, some?: string) => {
        expect(src in borrowed || pending.has(src), `te.${k} borrows from ${src}, which is not Telugu a person gave`).toBe(false);
        if (some) expect(T[src], `te.${k}`).toContain(some);
        return some ?? T[src] ?? `missing ${src}`;
      });
      expect(T[k], `te.${k}`).toBe(words);
      expect(words.replace(/\{\w+\}/g, '').replace(/<[^>]+>/g, ''), `te.${k}: only borrowed words, a name or a dot`).not.toMatch(/[A-Za-z]/);
    }
  });
  if (Object.keys(borrowed).length) it.todo(`a person may write better Telugu for ${Object.keys(borrowed).length} Design 3.0 lines that borrow words: ${Object.keys(borrowed).join(', ')}`);

  // Design 2.0: Telugu that Claude drafted from the boards. CLAUDE.md: Telugu strings are written by a human.
  it('every $draft key exists, holds Telugu, and keeps the English placeholders', () => {
    for (const k of draft) {
      expect(k in en, `$draft lists unknown key ${k}`).toBe(true);
      const v = String((te as Record<string, unknown>)[k]);
      expect(/[ఀ-౿]/.test(v), `te.${k} draft has no Telugu script`).toBe(true);
      const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
      expect(ph(v), `te.${k} placeholders`).toEqual(ph(String((en as Record<string, unknown>)[k])));
    }
  });
  if (draft.length) it.todo(`a person must rewrite ${draft.length} Telugu drafts from Design 2.0: ${draft.join(', ')}`);
});

describe('hash router', () => {
  it.each([
    ['', 'today'],
    ['#/', 'today'],
    ['#/wishes', 'wishes'],
    ['#/family/abc', 'family'],
    ['#/more?x=1', 'more'],
    ['#/unknown', 'today'],
  ])('%s → %s', (hash, tab) => {
    expect(parseHash(hash)).toBe(tab);
  });
});

/** Rules for the presentation code. */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { linear, areaSide, apportion } from '../src/lib/scale.ts';

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(svelte|ts)$/.test(f) ? [p] : [];
  });
const code = files('src').filter((f) => !f.includes('generated') && !f.endsWith('.d.ts'));

describe('presentation code', () => {
  it('contains no amounts of its own – every number comes from the data', () => {
    const AMOUNT = [
      /\b\d{1,3}(?:\.\d{3})+(?:,\d+)?\b/, // 1.234 or 68.688
      /\b\d+,\d+\s*(?:Mio|Mrd|Tsd|%|€|Prozent|Euro)/, // 3,9 Mio.
      /\b\d+\s*(?:Mio\.|Mrd\.|Tsd\.|Millionen|Milliarden|Euro\b|€)/, // 15 Mio.
    ];
    for (const f of code) {
      // comments may explain with examples
      const text = readFileSync(f, 'utf8')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '');
      for (const re of AMOUNT) expect(re.exec(text)?.[0], `${f} contains an amount literal`).toBeUndefined();
    }
  });

  it('reads numbers only through src/data/site.ts accessors (which record their flags)', () => {
    for (const f of code.filter((f) => f.startsWith(join('src', 'pages')) || f.startsWith(join('src', 'lib'))))
      expect(/site\.(series|measures|equity|debt|plannedThen)\b/.exec(readFileSync(f, 'utf8'))?.[0], f).toBeUndefined();
  });
});

describe('scales', () => {
  it('map zero to zero and are proportional', () => {
    const s = linear(200, 100);
    expect(s(0)).toBe(0);
    expect(s(200)).toBe(100);
    expect(s(50) * 2).toBeCloseTo(s(100));
    const a = areaSide(400, 20);
    expect(a(100) ** 2 * 4).toBeCloseTo(a(400) ** 2);
  });

  it('apportion whole units that add up exactly, each off by less than one unit', () => {
    const parts = [263, 51, 17, 9.5, 0.4];
    const { counts, unitValue } = apportion(parts, 300);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(300);
    counts.forEach((c, i) => expect(Math.abs(c * unitValue - parts[i])).toBeLessThan(unitValue));
  });
});

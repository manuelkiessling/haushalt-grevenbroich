/** Rules for the presentation code. */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { linear, linearFrom, areaSide, apportion } from '../src/lib/scale.ts';
import { flow, flowYears } from '../src/pages/diagramme/data.ts';
import { layoutFlow } from '../src/pages/diagramme/flowLayout.ts';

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

  it('keep differences proportional on the one axis that starts above zero', () => {
    const s = linearFrom(100, 300, 50);
    expect(s(100)).toBe(0);
    expect(s(300)).toBe(50);
    expect(s(250) - s(200)).toBeCloseTo(2 * (s(150) - s(125)));
  });

  it('draw every stream of Takt 3 as thick as its amount, and together exactly as long as the bar', () => {
    const years = flowYears();
    expect(years.length).toBeGreaterThan(0);
    const max = Math.max(...years.map((y) => flow(y).aufwendungen.v));
    for (const y of years) {
      const f = flow(y);
      const rows = [...(f.gap ? [{ value: f.gap.v, parts: [{ value: f.gap.v, cat: 'gap' as const }] }] : []), ...f.sources.map((x) => ({ value: x.value.v, parts: x.parts.map((p) => ({ value: p.value.v, cat: p.cat })) }))];
      const segs = [...(f.gap ? [{ id: 'gap' as const, value: f.gap.v }] : []), ...f.cats.map((c) => ({ id: c.id, value: c.value.v }))];
      const g = layoutFlow({ rows, bar: f.aufwendungen.v, segs, max, extent: 470, minRow: 50, height: 600, top: 6 });
      const streams = g.rows.flatMap((r) => r.parts);
      // all streams together, and all segments together, are the bar
      expect(streams.reduce((t, p) => t + p.t, 0)).toBeCloseTo(g.BH, 6);
      expect(g.segs.reduce((t, s) => t + s.h, 0)).toBeCloseTo(g.BH, 6);
      // proportional: thickness ÷ amount is the same for every stream and for the bar
      for (const p of streams) expect(p.t / p.value).toBeCloseTo(g.BH / f.aufwendungen.v, 12);
      // each stream lands inside the segment of its category, and the streams follow each other without gaps
      for (const p of streams) {
        const s = g.segs.find((x) => x.id === p.cat)!;
        expect(p.r0).toBeGreaterThanOrEqual(s.top - 1e-6);
        expect(p.r0 + p.t).toBeLessThanOrEqual(s.top + s.h + 1e-6);
      }
      streams.forEach((p, i) => expect(p.r0).toBeCloseTo(i ? streams[i - 1].r0 + streams[i - 1].t : g.barTop, 6));
    }
  });

  it('apportion whole units that add up exactly, each off by less than one unit', () => {
    const parts = [263, 51, 17, 9.5, 0.4];
    const { counts, unitValue } = apportion(parts, 300);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(300);
    counts.forEach((c, i) => expect(Math.abs(c * unitValue - parts[i])).toBeLessThan(unitValue));
  });
});

/**
 * Geometry of the flow in Takt 3 (Income.svelte), kept apart from the component so tests/honesty.test.ts can check
 * it: every stream is as thick as its amount on one linear scale from zero (src/lib/scale.ts), the streams together
 * are exactly as long as the bar they flow into, and each lands in the bar's segment of its category.
 */
import { linear } from '../../lib/scale.ts';

export interface FlowInput<C extends string> {
  /** the rows on the left, top to bottom; each with its streams (amount and category of the bar it lands in) */
  rows: Array<{ value: number; parts: Array<{ value: number; cat: C }> }>;
  /** the bar on the right (the Aufwendungen) and its segments, top to bottom */
  bar: number;
  segs: Array<{ id: C; value: number }>;
  /** the largest bar of all years (so the years share one scale) and the length it gets */
  max: number;
  extent: number;
  /** smallest height of a row, and the height of the whole drawing area */
  minRow: number;
  height: number;
  top: number;
}

/** a row is as tall as its stream plus some air, at least `minRow` (room for the label) */
export const rowHeight = (scale: (v: number) => number, minRow: number) => (v: number) => Math.max(minRow, scale(v) + 10);

export function layoutFlow<C extends string>(f: FlowInput<C>) {
  const scale = linear(f.max, f.extent);
  const rowH = rowHeight(scale, f.minRow);
  const BH = scale(f.bar);
  const barTop = f.top + f.height - BH;
  const LH = f.rows.reduce((t, r) => t + rowH(r.value), 0);
  // the rows are centred on the bar, as far as the drawing area allows
  let cy = Math.min(Math.max(f.top, barTop + BH / 2 - LH / 2), f.top + f.height - LH);
  let rc = barTop;
  const rows = f.rows.map((r, i) => {
    const h = rowH(r.value);
    const thick = scale(r.value);
    const top = cy;
    let nc = cy + (h - thick) / 2;
    cy += h;
    const parts = r.parts.map((p) => {
      const t = scale(p.value);
      const s = { cat: p.cat, value: p.value, t, l0: nc, r0: rc };
      nc += t;
      rc += t;
      return s;
    });
    return { i, top, h, nodeTop: top + (h - thick) / 2, thick, parts };
  });
  let sc = barTop;
  const segs = f.segs.map((s) => {
    const h = scale(s.value);
    const out = { id: s.id, value: s.value, top: sc, h };
    sc += h;
    return out;
  });
  return { rows, segs, barTop, BH, scale };
}

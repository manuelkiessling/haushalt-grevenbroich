/**
 * The street as a grid of text cells: layout (which item stands where, in cells) and drawing (Canvas 2D).
 * Our own small renderer – deterministic, no randomness at run time, one cell = one character position.
 *
 * Windows: every window is one cell of the grid with a wall cell beside and above it, so a house of `wc`
 * window columns is 2·wc+1 cells wide and grows by two rows per floor. Windows are counted bottom-up, left to right.
 */

export const COLORS = {
  sky: '#22304a',
  skyLow: '#2b3b5a',
  horizon: '#34476a',
  ziegel: '#6b5446',
  putz: '#7d8794',
  beton: '#5d6672',
  on: '#f4b23e',
  off: '#17202f',
  offLine: '#b9c2d0',
  reserve: '#a9cdff',
  text: '#eef1f6',
  muted: '#b9c2d0',
  line: '#9aa6b8',
  star: '#8d9bb3',
  road: '#1b2638',
  /** kinds of income: Steuern, Zuwendungen, Gebühren, übrige */
  inc: ['#f4b23e', '#f7d58f', '#c98f2c', '#b9c2d0'],
};

export const LOOK = { DARK: 0, LIT: 1, GMA: 2, RES: 3 } as const;

export interface HouseGeom {
  key: string;
  wc: number;
  /** most floors in any year shown */
  floors: number;
  facade: 'ziegel' | 'putz' | 'beton';
  finance: boolean;
  /** most scaffold bays (investment units) shown on this house */
  bays: number;
}

export interface IncomeGeom {
  /** unit columns */
  wc: number;
  /** most unit rows in any year shown (bands and the empty rows between them) */
  floors: number;
}

/** cells to the right of the income column kept free for the labels of its bands */
export const INCOME_GUTTER = 16;

export interface Item {
  key: string;
  kind: 'income' | 'house';
  w: number;
  h: number;
  house?: HouseGeom;
  income?: IncomeGeom;
}

export interface Placed extends Item {
  /** left column and bottom row (the row the item stands on) */
  x: number;
  y: number;
}

export interface Layout {
  cw: number;
  ch: number;
  cols: number;
  rows: number;
  /** offset of the grid in the stage, px */
  ox: number;
  oy: number;
  items: Placed[];
  /** ground rows (sidewalk) of the street rows, with their extent */
  streets: Array<{ y: number; x0: number; x1: number }>;
}

/* ---------- the income column: the Erträge, one box per unit, by kind ---------- */
// Unlike the windows (one per window bay), the boxes stand close together, one per cell, so the column stays about as
// tall as the houses; the boxes themselves are drawn like the window panes.

/** unit rows per kind: each kind starts on a new row, with an empty row between kinds; the units are exact */
export function incomeBands(wc: number, counts: number[]) {
  let k = 0;
  return counts.map((n) => {
    const b = { k0: k, rows: Math.ceil(n / wc), n };
    if (n) k += b.rows + 1;
    return b;
  });
}
export const incomeFloors = (wc: number, counts: number[]) => Math.max(0, ...incomeBands(wc, counts).filter((b) => b.n).map((b) => b.k0 + b.rows));

/** share of sky cells with a star */
const STARS = 1 / 80;
const ROOF = 2;
const GROUND = 2;

export function houseRows(floors: number) {
  return GROUND + 2 * Math.max(floors, 0);
}

export const INCOME_KEY = 'ertraege';

export function itemsFor(houses: HouseGeom[], income: IncomeGeom): Item[] {
  const inc: Item = { key: INCOME_KEY, kind: 'income', w: income.wc + 1 + INCOME_GUTTER, h: income.floors + 2, income };
  return [
    inc,
    ...houses.map((h) => {
      const scaffoldFloors = Math.ceil(h.bays / h.wc);
      const tall = Math.max(h.floors, scaffoldFloors);
      return { key: h.key, kind: 'house' as const, w: 2 * h.wc + 1, h: houseRows(tall) + ROOF, house: h };
    }),
  ];
}

const GAP = 3;

function pack(items: Item[], cols: number) {
  const lines: Item[][] = [[]];
  let used = 0;
  for (const it of items) {
    const need = (used ? GAP : 0) + it.w;
    if (used && used + need > cols) {
      lines.push([]);
      used = 0;
    }
    lines.at(-1)!.push(it);
    used += used ? GAP + it.w : it.w;
  }
  return lines;
}

/** the largest cells for which the whole street fits into w × h px */
export function layout(items: Item[], w: number, h: number, maxCell = 12, minCell = 3): Layout {
  for (let cw = maxCell; cw >= minCell; cw -= 0.25) {
    const ch = Math.round(cw * 1.7 * 4) / 4;
    const cols = Math.floor(w / cw);
    const rows = Math.floor(h / ch);
    if (items.some((i) => i.w > cols)) continue;
    const lines = pack(items, cols);
    // room above every row for the house labels (about 24 px)
    const SKY = Math.max(2, Math.ceil(24 / ch));
    const heights = lines.map((l) => Math.max(...l.map((i) => i.h)) + 2);
    const need = SKY + heights.reduce((a, b) => a + b, 0) + (lines.length - 1) * SKY;
    if (need > rows && cw > minCell) continue;
    const placed: Placed[] = [];
    const streets: Layout['streets'] = [];
    let y = SKY;
    let maxX = 0;
    lines.forEach((l, li) => {
      y += heights[li] - 2;
      let x = 0;
      for (const it of l) {
        placed.push({ ...it, x, y: y - 1 });
        x += it.w + GAP;
      }
      maxX = Math.max(maxX, x - GAP);
      streets.push({ y, x0: 0, x1: x - GAP });
      y += 2 + SKY;
    });
    // street rows run the full width of the composition
    for (const s of streets) s.x1 = maxX;
    const usedRows = y - SKY;
    return {
      cw,
      ch,
      cols: maxX,
      rows: usedRows,
      ox: Math.max(0, Math.floor((w - maxX * cw) / 2)),
      oy: Math.max(0, Math.floor((h - usedRows * ch) / 2)),
      items: placed,
      streets,
    };
  }
  throw new Error('no layout');
}

/* ---------- scene ---------- */

export interface WindowAnim {
  from: Uint8Array;
  to: Uint8Array;
  /** ms timestamp when the window switches */
  at: Float64Array;
}

export interface Scene {
  counts: Record<string, number>;
  windows: Record<string, WindowAnim>;
  /** investment units per house (null: no scaffolds) */
  bays: Record<string, number> | null;
  focus: Set<string> | null;
  /** income units per kind (see COLORS.inc) */
  income: number[];
}

export interface Camera {
  s: number;
  x: number;
  y: number;
}

/** item rectangle in layout px (relative to the grid origin), using the current number of floors */
export function itemRect(L: Layout, it: Placed, scene?: Scene) {
  let h = it.h;
  if (it.income && scene) h = incomeFloors(it.income.wc, scene.income) + 2;
  if (it.house && scene) {
    const n = scene.counts[it.key] ?? 0;
    const floors = Math.ceil(n / it.house.wc);
    const bays = scene.bays?.[it.key] ?? 0;
    const sf = Math.ceil(bays / it.house.wc);
    h = houseRows(Math.max(floors, sf, 0)) + ROOF;
  }
  return { x: it.x * L.cw, y: (it.y - h + 1) * L.ch, w: it.w * L.cw, h: h * L.ch };
}

/** camera that shows the focused items as large as possible (but never smaller than the whole street) */
export function cameraFor(L: Layout, focus: Set<string> | null, w: number, h: number, scene?: Scene, maxZoom = 2.4): Camera {
  const base: Camera = { s: 1, x: L.ox, y: L.oy };
  if (!focus || !focus.size) return base;
  const rs = L.items.filter((i) => focus.has(i.key)).map((i) => itemRect(L, i, scene));
  if (!rs.length) return base;
  const pad = 3 * L.cw;
  const x0 = Math.min(...rs.map((r) => r.x)) - pad;
  const x1 = Math.max(...rs.map((r) => r.x + r.w)) + pad;
  const y0 = Math.min(...rs.map((r) => r.y)) - pad * 2;
  const y1 = Math.max(...rs.map((r) => r.y + r.h)) + 3 * L.ch;
  const s = Math.max(1, Math.min(w / (x1 - x0), h / (y1 - y0), maxZoom));
  return { s, x: w / 2 - ((x0 + x1) / 2) * s, y: h / 2 - ((y0 + y1) / 2) * s };
}

/* ---------- drawing ---------- */

/** deterministic hash in [0, 1) */
export function hash(a: number, b = 0) {
  let x = (a * 374761393 + b * 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
export const keyHash = (k: string) => [...k].reduce((t, c) => t * 31 + c.charCodeAt(0), 7);

interface Ctx {
  c: CanvasRenderingContext2D;
  L: Layout;
}

function glyph({ c, L }: Ctx, ch: string, x: number, y: number, color: string) {
  c.fillStyle = color;
  c.fillText(ch, x * L.cw + L.cw / 2, y * L.ch + L.ch * 0.56);
}
function cell({ c, L }: Ctx, x: number, y: number, color: string, w = 1, h = 1) {
  c.fillStyle = color;
  c.fillRect(x * L.cw, y * L.ch, w * L.cw + 0.5, h * L.ch + 0.5);
}

function windowAt(g: Ctx, x: number, y: number, look: number) {
  const { c, L } = g;
  const px = x * L.cw;
  const py = y * L.ch;
  const ix = Math.max(0.5, L.cw * 0.08);
  const iy = Math.max(0.5, L.ch * 0.1);
  // the frame: dark, so a lit pane stands out against any facade
  c.fillStyle = COLORS.off;
  c.fillRect(px - ix, py - iy, L.cw + 2 * ix, L.ch + 2 * iy);
  const f = Math.max(0.75, L.cw * 0.12);
  if (look === LOOK.LIT) {
    c.fillStyle = COLORS.on;
    c.fillRect(px + f * 0.4, py + f * 0.4, L.cw - f * 0.8, L.ch - f * 0.8);
  } else if (look === LOOK.RES) {
    c.fillStyle = COLORS.reserve;
    c.fillRect(px + f * 0.4, py + f * 0.4, L.cw - f * 0.8, L.ch - f * 0.8);
    // a bar across: reserve windows differ by shape as well as by colour
    c.fillStyle = COLORS.off;
    c.fillRect(px, py + L.ch * 0.42, L.cw, Math.max(1, L.ch * 0.16));
  } else if (look === LOOK.GMA) {
    c.strokeStyle = COLORS.on;
    c.lineWidth = Math.max(1, f * 0.7);
    c.strokeRect(px + f, py + f, L.cw - 2 * f, L.ch - 2 * f);
  } else {
    c.strokeStyle = COLORS.offLine;
    c.lineWidth = Math.max(1, f * 0.6);
    c.strokeRect(px + f, py + f, L.cw - 2 * f, L.ch - 2 * f);
  }
}

function drawIncome(g: Ctx, it: Placed, scene: Scene) {
  const { c, L } = g;
  const wc = it.income!.wc;
  const bottom = it.y;
  // a plain plinth; the boxes stand on it in bands, bottom-up, left to right
  for (let x = it.x; x < it.x + wc; x++) glyph(g, '=', x, bottom, COLORS.line);
  const f = Math.max(0.75, L.cw * 0.12);
  incomeBands(wc, scene.income).forEach((b, gi) => {
    c.fillStyle = COLORS.inc[gi] ?? COLORS.inc.at(-1)!;
    for (let j = 0; j < b.n; j++) {
      const k = b.k0 + Math.floor(j / wc);
      const px = (it.x + (j % wc)) * L.cw;
      const py = (bottom - 1 - k) * L.ch;
      c.fillRect(px + f, py + f, L.cw - 2 * f, L.ch - 2 * f);
    }
  });
}

function drawHouse(g: Ctx, it: Placed, scene: Scene, t: number) {
  const h = it.house!;
  const n = scene.counts[it.key] ?? 0;
  const floors = Math.ceil(n / h.wc);
  const bottom = it.y;
  const left = it.x;
  const facadeH = houseRows(floors);
  const top = bottom - facadeH + 1;
  const facade = COLORS[h.facade];
  if (n === 0) {
    // an empty lot: a fence
    for (let i = 0; i < it.w; i++) glyph(g, i % 3 === 0 ? '|' : '-', left + i, bottom, COLORS.line);
  } else {
    cell(g, left, top, facade, it.w, facadeH);
    // texture: brick joints / concrete grid, faint
    const tex = h.facade === 'ziegel' ? '_' : h.facade === 'beton' ? '.' : '';
    if (tex)
      for (let y = top; y <= bottom; y++)
        for (let x = left; x < left + it.w; x++)
          if ((y - top) % 2 === 1 && (x + y) % 2 === 0) glyph(g, tex, x, y, h.facade === 'ziegel' ? '#7c6453' : '#6b7480');
    // windows
    const anim = scene.windows[it.key];
    for (let k = 0; k < floors; k++)
      for (let i = 0; i < h.wc; i++) {
        const idx = k * h.wc + i;
        if (idx >= n) break;
        const look = anim ? (t >= anim.at[idx] ? anim.to[idx] : anim.from[idx]) : LOOK.LIT;
        windowAt(g, left + 1 + 2 * i, bottom - 2 - 2 * k, look);
      }
    // door
    const dx = left + Math.floor(it.w / 2);
    cell(g, dx, bottom, COLORS.off);
    // roof
    const ry = top - 1;
    if (h.finance || it.w >= 15) {
      for (let x = left; x < left + it.w; x++) glyph(g, '=', x, ry, COLORS.line);
      glyph(g, '|', left + 2, ry - 1, COLORS.line);
      glyph(g, 'T', left + 2, ry - 2 < 0 ? ry - 1 : ry - 2, COLORS.line);
    } else {
      glyph(g, '/', left, ry, COLORS.line);
      glyph(g, '\\', left + it.w - 1, ry, COLORS.line);
      for (let x = left + 1; x < left + it.w - 1; x++) glyph(g, '-', x, ry, COLORS.line);
      glyph(g, '/', left + 1, ry - 1, COLORS.line);
      glyph(g, '\\', left + it.w - 2, ry - 1, COLORS.line);
      for (let x = left + 2; x < left + it.w - 2; x++) glyph(g, '_', x, ry - 1, COLORS.line);
    }
  }
  // scaffolding: one bay (a window and its wall cells) per unit of investment, bottom-up; beyond the facade it stands free
  const bays = scene.bays?.[it.key] ?? 0;
  if (bays) {
    const { c, L } = g;
    c.strokeStyle = COLORS.text;
    c.lineWidth = Math.max(1, L.cw * 0.14);
    c.beginPath();
    for (let b = 0; b < bays; b++) {
      const k = Math.floor(b / h.wc);
      const i = b % h.wc;
      const x0 = (left + 2 * i + 0.5) * L.cw;
      const x1 = (left + 2 * i + 2.5) * L.cw;
      const y0 = (bottom - 2 - 2 * k - 0.5) * L.ch;
      const y1 = (bottom - 2 * k + 0.5) * L.ch;
      c.rect(x0, y0, x1 - x0, y1 - y0);
      // the diagonal brace of a scaffold bay
      c.moveTo(x0, y1);
      c.lineTo(x1, y0);
    }
    c.stroke();
  }
}

/** draw the whole scene; `cam` maps layout px to stage px */
export function draw(c: CanvasRenderingContext2D, L: Layout, scene: Scene, cam: Camera, w: number, h: number, dpr: number, t: number, font: string) {
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = COLORS.sky;
  c.fillRect(0, 0, w, h);
  c.setTransform(dpr * cam.s, 0, 0, dpr * cam.s, dpr * cam.x, dpr * cam.y);
  c.font = `${Math.round(L.ch * 0.78 * 4) / 4}px ${font}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const g: Ctx = { c, L };
  // horizon bands behind each street row
  for (const s of L.streets) {
    cell(g, -40, s.y - 7, COLORS.skyLow, s.x1 + 80, 4);
    cell(g, -40, s.y - 3, COLORS.horizon, s.x1 + 80, 3);
  }
  // stars, fixed
  for (let y = 0; y < L.rows; y++)
    for (let x = 0; x < L.cols; x++) {
      const r = hash(x, y);
      if (r < STARS) glyph(g, r < STARS / 3 ? '+' : '.', x, y, COLORS.star);
    }
  // the street: sidewalk and road, lamps in some gaps
  for (const s of L.streets) {
    cell(g, -40, s.y, COLORS.road, s.x1 + 80, 2);
    for (let x = s.x0; x < s.x1; x++) {
      glyph(g, '_', x, s.y - 1, COLORS.line);
      if (x % 4 < 2) glyph(g, '-', x, s.y + 1, COLORS.muted);
    }
  }
  const dim = (k: string) => scene.focus && scene.focus.size && !scene.focus.has(k);
  for (const it of L.items) {
    if (it.kind === 'income') drawIncome(g, it, scene);
    else drawHouse(g, it, scene, t);
    if (dim(it.key)) {
      // veil, so the focused houses stand out
      const r = itemRect(L, it, scene);
      c.globalAlpha = 0.66;
      c.fillStyle = COLORS.sky;
      c.fillRect(r.x - L.cw, r.y - 2 * L.ch, r.w + 2 * L.cw, r.h + 2 * L.ch);
      c.globalAlpha = 1;
    }
  }
  // lamps between items on the same row
  L.items.forEach((it, i) => {
    const next = L.items[i + 1];
    if (!next || next.y !== it.y || i % 2) return;
    const x = it.x + it.w + 1;
    glyph(g, '|', x, it.y, COLORS.line);
    glyph(g, '|', x, it.y - 1, COLORS.line);
    cell(g, x, it.y - 2 + 0.45, COLORS.on, 1, 0.3);
  });
}

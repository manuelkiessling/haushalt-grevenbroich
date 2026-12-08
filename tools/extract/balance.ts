/**
 * Two small tables from the Vorbericht/appendix that the site needs for "how much is left" and "how much is owed":
 *  - Übersicht über die Entwicklung des Eigenkapitals (reserves, year by year)
 *  - Stand der voraussichtlichen Verbindlichkeiten (debt at three points in time)
 * Amounts are assigned to the column whose header ends nearest to the amount's right edge.
 */
import { isAmount, parseCents, joinItems, type Page, type Line } from './pdf.ts';
import type { Cents } from './model.ts';

export interface EquityTable {
  page: number;
  /** HHJ year → status as printed (IST / Plan) */
  columns: Array<{ year: number; status: string }>;
  rows: Array<{ label: string; values: Record<string, Cents | null> }>;
  notes: string[];
}

export interface LiabilitiesTable {
  page: number;
  columns: Array<{ key: 'endeVorvorjahr' | 'beginnHaushaltsjahr' | 'endeHaushaltsjahr'; label: string }>;
  rows: Array<{ nr: string; label: string; values: Record<string, Cents | null> }>;
  notes: string[];
}

function assign(line: Line, heads: Array<{ key: string; r: number }>, page: number): { label: string; values: Record<string, Cents | null> } {
  const values: Record<string, Cents | null> = Object.fromEntries(heads.map((h) => [h.key, null]));
  const label = [];
  for (const it of line.items) {
    if (!isAmount(it.s.trim())) {
      label.push(it);
      continue;
    }
    const near = heads.map((h) => ({ h, d: Math.abs(h.r - it.r) })).sort((a, b) => a.d - b.d);
    if (!(near[0].d < 30 && near[1].d > 50)) throw new Error(`p.${page}: amount ${it.s} at ${it.r} matches no column`);
    if (values[near[0].h.key] !== null) throw new Error(`p.${page}: two amounts in column ${near[0].h.key}`);
    values[near[0].h.key] = parseCents(it.s.trim());
  }
  return { label: joinItems(label).trim(), values };
}

const notesAfter = (lines: Line[], from: number) =>
  lines
    .slice(from)
    .map((l) => l.text.trim())
    .filter((t) => t && !/^\d{1,3}$/.test(t));

export function parseEquity(pages: Page[]): EquityTable | null {
  const isHead = (l: Line) => l.items.filter((i) => /^HHJ \d{4}$/.test(i.s.trim())).length >= 4;
  // not the table of contents: the page with the heading and the year header
  const p = pages.find((x) => x.lines.some((l) => /^Übersicht über die Entwicklung des Eigenkapitals/.test(l.text.trim())) && x.lines.some(isHead));
  if (!p) return null;
  const hi = p.lines.findIndex(isHead);
  const heads = p.lines[hi].items.filter((i) => /^HHJ \d{4}$/.test(i.s.trim())).map((i) => ({ key: i.s.trim().slice(4), r: i.r, x: i.x }));
  const status = p.lines[hi + 1].items;
  const columns = heads.map((h) => ({
    year: Number(h.key),
    status: status.find((s) => s.x < h.r && s.r > h.x)?.s.trim() ?? '',
  }));
  const rows: EquityTable['rows'] = [];
  let i = hi + 2;
  for (; i < p.lines.length && !/^Anmerkungen/.test(p.lines[i].text.trim()); i++) rows.push(assign(p.lines[i], heads, p.n));
  return { page: p.n, columns, rows, notes: notesAfter(p.lines, i + 1) };
}

export function parseLiabilities(pages: Page[]): LiabilitiesTable | null {
  const p = pages.find((x) => x.lines.some((l) => /^Stand der voraussichtlichen Verbindlichkeiten$/.test(l.text.trim())) && x.lines.some((l) => /^1\. Anleihen/.test(l.text.trim())));
  if (!p) return null;
  const first = p.lines.findIndex((l) => /^1\. Anleihen/.test(l.text.trim()));
  // the three amount columns: right edges of the amounts in the first row
  const amounts = p.lines[first].items.filter((i) => isAmount(i.s.trim()));
  if (amounts.length !== 3) throw new Error(`p.${p.n}: expected three columns in "Anleihen"`);
  const keys = ['endeVorvorjahr', 'beginnHaushaltsjahr', 'endeHaushaltsjahr'] as const;
  const heads = amounts.map((a, k) => ({ key: keys[k], r: a.r }));
  const header = p.lines.slice(0, first).map((l) => l.text).join(' ');
  const date = /(\d{2}\.\d{2}\.\d{4})/.exec(header)?.[1];
  if (!date) throw new Error(`p.${p.n}: no date in the header of the liabilities table`);
  const labels = [date, 'Beginn des Haushaltsjahres', 'Ende des Haushaltsjahres'];
  const rows: LiabilitiesTable['rows'] = [];
  let i = first;
  for (; i < p.lines.length && !/^(Nachrichtlich|\*)/.test(p.lines[i].text.trim()); i++) {
    if (/^\d{1,3}$/.test(p.lines[i].text.trim())) continue; // page number
    const r = assign(p.lines[i], heads, p.n);
    const m = /^(\d(?:\.\d)*)\.?\s+(.*)$/.exec(r.label);
    const last = rows.at(-1);
    if (m) rows.push({ nr: m[1], label: m[2].replace(/\s*\*+$/, ''), values: r.values });
    else if (!last) throw new Error(`p.${p.n}: text before the first row: ${r.label}`);
    // a label spread over several lines, with the amounts on a line of their own
    else if (Object.values(r.values).some((v) => v !== null)) {
      if (Object.values(last.values).some((v) => v !== null)) throw new Error(`p.${p.n}: amounts without a row`);
      last.values = r.values;
    } else last.label += ' ' + r.label;
  }
  return {
    page: p.n,
    columns: keys.map((key, k) => ({ key, label: labels[k] })),
    rows,
    notes: notesAfter(p.lines, i).filter((t) => /^\*/.test(t) || /^[A-ZÄÖÜa-zäöü]/.test(t)),
  };
}

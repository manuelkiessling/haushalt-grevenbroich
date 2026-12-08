/**
 * Parses the NKF plan tables (Ergebnisplan, Finanzplan and their Teil- variants) from positioned PDF lines.
 *
 * Every table in the document follows the same Muster (KomHVO NRW): a numbered row per line item, a label, and one
 * right-aligned amount per column. A row's label may wrap over several lines; its amounts may sit on any of them.
 */
import { type Line, type Item, isAmount, parseCents, joinItems } from './pdf.ts';

export type ColumnKey = string; // e.g. "2025", "2026", …, "VE"

export interface Column {
  key: ColumnKey;
  kind: 'ergebnis' | 'ansatz' | 'planung' | 've';
  year: number | null;
  anchor: number; // horizontal centre of the column
}

export interface Row {
  section: string; // '' or e.g. 'lfd', 'inv' (Teilfinanzplan restarts numbering per section)
  nr: string; // as printed, without trailing dot
  label: string;
  values: Record<ColumnKey, number | null>; // cents; null = cell left blank in the source
  page: number;
}

export interface Table {
  title: string;
  pages: number[];
  columns: Column[];
  rows: Row[];
}

const ROW_NR = /^(\d{1,2})\.?$/;

export function findHeader(lines: Line[], from: number): { columns: Column[]; dataStart: number } | null {
  for (let i = from; i < Math.min(lines.length, from + 12); i++) {
    const years = lines[i].items.filter((it) => /^20\d\d$/.test(it.s.trim()));
    if (years.length < 4) continue;
    const above = lines[i - 1]?.items ?? [];
    const heads: Array<{ key: string; kind: Column['kind']; year: number | null; center: number }> = [];
    for (const y of years) {
      const c = (y.x + y.r) / 2;
      const kindWord = above.find((it) => it.x < c && it.r > c && /^(Ergebnis|Ansatz|Planung)$/.test(it.s.trim()));
      if (!kindWord) throw new Error(`No kind word above year ${y.s} at y=${y.y.toFixed(1)}`);
      heads.push({ key: y.s.trim(), kind: kindWord.s.trim().toLowerCase() as Column['kind'], year: Number(y.s.trim()), center: c });
    }
    const ve = above.find((it) => /^Verpflichtungs/.test(it.s.trim()));
    if (ve) heads.push({ key: 'VE', kind: 've', year: null, center: (ve.x + ve.r) / 2 });
    heads.sort((a, b) => a.center - b.center);
    // The line "1 2 3 …" under the header numbers the columns; its digits sit exactly at the column centres.
    let dataStart = i + 1;
    for (let j = i + 1; j < Math.min(lines.length, i + 6); j++) {
      const its = lines[j].items.filter((it) => /^\d$/.test(it.s.trim()));
      if (its.length >= 4 && its.length === lines[j].items.length) {
        if (its.length !== heads.length) throw new Error(`Column index line has ${its.length} digits, header ${heads.length} columns`);
        its.sort((a, b) => a.x - b.x).forEach((d, k) => {
          const c = (d.x + d.r) / 2;
          if (Math.abs(c - heads[k].center) > 12) throw new Error(`Column ${heads[k].key}: index digit off by ${(c - heads[k].center).toFixed(1)}`);
          heads[k].center = c;
        });
        dataStart = j + 1;
        break;
      }
    }
    return { columns: heads.map((h) => ({ ...h, anchor: h.center })), dataStart };
  }
  return null;
}

const STOP = /^(Erläuterungen|Nachrichtlich|\*|Summe der Beschäftigtenanteile|Hierunter|Produktinformationen)/;
const SECTION: Array<[RegExp, string]> = [
  [/^Laufende Verwaltungstätigkeit$/, 'lfd'],
  [/^Investitionstätigkeit$/, 'inv'],
];
const SECTION_NOISE = /^(Einzahlungen|Auszahlungen)$/;

export function parseRows(
  lines: Line[],
  start: number,
  columns: Column[],
  page: number,
  initialSection = '',
): { rows: Row[]; end: number } {
  const rows: Row[] = [];
  let section = initialSection;
  let cur: { row: Row; labelItems: Item[] } | null = null;
  const minAmountX = columns[0].anchor - 60;
  const flush = () => {
    if (cur) {
      cur.row.label = cleanLabel(labelText(cur.labelItems));
      rows.push(cur.row);
      cur = null;
    }
  };
  let i = start;
  for (; i < lines.length; i++) {
    const line = lines[i];
    const text = line.text;
    if (STOP.test(text)) break;
    if (line.items.length === 1 && text === String(page)) break; // page footer
    const sec = SECTION.find(([re]) => re.test(text));
    if (sec) {
      flush();
      section = sec[1];
      continue;
    }
    if (SECTION_NOISE.test(text)) {
      flush();
      continue;
    }
    const first = line.items[0];
    const m = first && first.x < 75 ? ROW_NR.exec(first.s.trim()) : null;
    let items = line.items;
    if (m) {
      flush();
      cur = {
        row: { section, nr: m[1], label: '', values: Object.fromEntries(columns.map((c) => [c.key, null])), page },
        labelItems: [],
      };
      items = items.slice(1);
    }
    if (!cur) {
      // text between header and first row, e.g. "/-" fragments – tolerated only if it carries no amounts
      if (items.some((it) => isAmount(it.s) && it.x > minAmountX)) {
        throw new Error(`p.${page}: amounts outside of any row: "${text}"`);
      }
      continue;
    }
    for (const it of items) {
      const s = it.s.trim();
      if (isAmount(s) && it.x > minAmountX) {
        const col = nearestColumn(columns, it.r);
        if (!col) throw new Error(`p.${page}: amount "${s}" (r=${it.r.toFixed(1)}) matches no column in row ${cur.row.nr}`);
        if (cur.row.values[col.key] !== null) throw new Error(`p.${page}: two amounts for column ${col.key} in row ${cur.row.nr}`);
        cur.row.values[col.key] = parseCents(s);
      } else if (/^[+\-=/]$/.test(s) && it.x < 100) {
        // arithmetic sign column of the Muster – not part of the label
      } else {
        cur.labelItems.push(it);
      }
    }
  }
  flush();
  return { rows, end: i };
}

/**
 * Amounts are right-aligned: a column's amounts end to the right of its centre and before the next column's centre.
 * Anything else is an error, never a guess.
 */
function nearestColumn(columns: Column[], right: number): Column | null {
  for (let k = columns.length - 1; k >= 0; k--) {
    const c = columns[k];
    const next = columns[k + 1]?.anchor ?? c.anchor + 80;
    if (right > c.anchor + 3 && right < next - 3) return c;
  }
  return null;
}

/** Joins label fragments line by line (fragments of different lines must be separated by a space). */
function labelText(items: Item[]): string {
  const byLine = new Map<number, Item[]>();
  for (const it of items) {
    const key = [...byLine.keys()].find((y) => Math.abs(y - it.y) <= 1.5) ?? it.y;
    byLine.set(key, [...(byLine.get(key) ?? []), it]);
  }
  return [...byLine.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, its]) => joinItems(its))
    .join(' ');
}

function cleanLabel(s: string): string {
  return s
    .replace(/^[+\-=/ ]+(?=\p{L})/u, '') // sign column fragments that touch the label ("+/- Bestandsveränderungen")
    .replace(/\s*\*+$/, '')
    .replace(/\s*\*\s/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

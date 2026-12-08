/**
 * Low-level PDF access: text items with positions, grouped into visual lines.
 *
 * We deliberately work with coordinates (pdf.js) instead of a "layout" text dump: a number belongs to a column
 * because its right edge sits under that column's header, not because of how many spaces precede it.
 */
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { readFileSync } from 'node:fs';

export interface Item {
  s: string;
  x: number;
  r: number; // right edge
  y: number; // baseline, PDF coordinates (bigger = higher on page)
}

export interface Line {
  y: number;
  items: Item[]; // sorted left to right
  text: string;
}

export interface Page {
  n: number; // 1-based page number (identical to the printed page number in this document)
  lines: Line[]; // top to bottom
}

export async function loadPages(file: string): Promise<Page[]> {
  const doc = await getDocument({
    data: new Uint8Array(readFileSync(file)),
    verbosity: 0,
    useSystemFonts: false,
    disableFontFace: true,
  }).promise;
  const pages: Page[] = [];
  const raw: Array<Array<{ str: string; transform: number[]; width: number }>> = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const tc = await page.getTextContent();
    raw.push((tc.items as Array<{ str: string; transform: number[]; width: number }>).filter((r) => 'str' in r && r.str.trim()));
    page.cleanup();
  }
  // decided per document: in a document with broken encoding, "ﬂ" stands for "ß" even on pages without other markers
  const mojibake = raw.filter((rs) => rs.some((r) => MOJIBAKE_MARKERS.test(r.str))).length >= 5;
  for (let n = 1; n <= doc.numPages; n++) {
    const raws = raw[n - 1];
    const items: Item[] = [];
    for (const raw of raws) {
      const x = raw.transform[4];
      items.push({ s: cleanText(raw.str, mojibake), x, r: x + raw.width, y: raw.transform[5] });
    }
    pages.push({ n, lines: groupLines(items) });
  }
  await doc.destroy();
  return pages;
}

/**
 * Some pages of older documents carry umlauts in a broken font encoding (Mac Roman read as Windows: "Verkehrsfl‰chen",
 * "÷PNV"). On pages that show these markers, map them back. Everything is NFKC-normalised afterwards, which also turns
 * the "mathematical bold" letters some headings use into plain ones.
 */
const MOJIBAKE_MARKERS = /[‰¸ˆ÷‹]/;
const MOJIBAKE: Record<string, string> = { '‰': 'ä', '¸': 'ü', 'ˆ': 'ö', '÷': 'Ö', '‹': 'Ü', 'ƒ': 'Ä', 'ﬂ': 'ß', '…': 'Ä' };

/**
 * In these documents "ß" arrives as the ligature "ﬂ", which pdf.js decomposes to plain "fl" – indistinguishable from
 * a real "fl" (Pflege, Einfluss). Only known word stems are repaired; anything else stays as printed.
 */
const SZ_STEMS: Array<[RegExp, string]> = [
  [/([Aa])ufler/g, '$1ußer'],
  [/schliefl/g, 'schließ'],
  [/Schliefl/g, 'Schließ'],
  [/Strafle/g, 'Straße'],
  [/([Gg])rofl/g, '$1roß'],
  [/([Gg])röfl/g, '$1röß'],
  [/Mafln/g, 'Maßn'],
  [/([Mm])afl(?=[eg])/g, '$1aß'],
  [/([Gg])emäfl/g, '$1emäß'],
  [/([Bb])lofl/g, '$1loß'],
  [/([Ff])lie(fl)en/g, '$1ließen'],
];

function cleanText(s: string, mojibake: boolean): string {
  let t = s;
  if (mojibake) {
    t = t.replace(/[‰¸ˆ÷‹ƒﬂ…]/g, (c) => MOJIBAKE[c]);
    for (const [re, rep] of SZ_STEMS) t = t.replace(re, rep);
  }
  return t.normalize('NFKC').replace(/[\u0000-\u0008\u000e-\u001f\uf0b7]/g, '');
}

function groupLines(items: Item[]): Line[] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: Line[] = [];
  for (const it of sorted) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - it.y) <= 1.5) last.items.push(it);
    else lines.push({ y: it.y, items: [it], text: '' });
  }
  for (const l of lines) {
    l.items.sort((a, b) => a.x - b.x);
    l.items = mergeSigns(mergeNumberFragments(l.items));
    l.text = joinItems(l.items);
  }
  return lines;
}

/**
 * pdf.js splits words and numbers into touching runs ("1" + "24.656", "Pla" + "nung") at kerning pairs. Runs that
 * touch each other are one word or number.
 */
function mergeNumberFragments(items: Item[]): Item[] {
  const out: Item[] = [];
  for (const it of items) {
    const prev = out[out.length - 1];
    const touching = prev && it.x - prev.r < 0.6 && it.x - prev.r > -0.6;
    const numeric = prev && /^[\d.,]+$/.test(prev.s.trim()) && /^[\d.,]+$/.test(it.s.trim()) && it.x - prev.r < 0.8;
    if (prev && (numeric || (touching && !prev.s.endsWith(' ') && !it.s.startsWith(' ')))) {
      out[out.length - 1] = { s: numeric ? prev.s.trim() + it.s.trim() : prev.s + it.s, x: prev.x, r: it.r, y: prev.y };
    } else out.push(it);
  }
  return out;
}

/**
 * The document sets the minus of a negative amount as a separate glyph run directly before the digits.
 * Merge it into the amount, otherwise "-26.914.322,33" would silently be read as a positive number.
 */
function mergeSigns(items: Item[]): Item[] {
  const out: Item[] = [];
  for (let k = 0; k < items.length; k++) {
    const it = items[k];
    const next = items[k + 1];
    if (it.s.trim() === '-' && next && isAmount(next.s) && !next.s.trim().startsWith('-') && next.x - it.r < 3) {
      out.push({ s: '-' + next.s.trim(), x: it.x, r: next.r, y: next.y });
      k++;
    } else out.push(it);
  }
  return out;
}

/** Joins text items, inserting a space only where there is a visible gap (pdf.js splits words at kerning pairs). */
export function joinItems(items: Item[]): string {
  let out = '';
  let prev: Item | undefined;
  for (const it of items) {
    if (prev) {
      const gap = it.x - prev.r;
      if (gap > 1.2 && !out.endsWith(' ') && !it.s.startsWith(' ')) out += ' ';
    }
    out += it.s;
    prev = it;
  }
  return out.replace(/\s+/g, ' ').trim();
}

const NUM = /^-?\d{1,3}(\.\d{3})*(,\d{2})?$/;

export function isAmount(s: string): boolean {
  return NUM.test(s.trim());
}

/** "1.234.567,89" → 123456789 (cents). Integers only – no floating point anywhere in the money path. */
export function parseCents(s: string): number {
  const t = s.trim();
  if (!NUM.test(t)) throw new Error(`Not an amount: "${s}"`);
  const neg = t.startsWith('-');
  const [whole, frac = '00'] = t.replace('-', '').split(',');
  const cents = Number(whole.replace(/\./g, '')) * 100 + Number(frac);
  if (!Number.isSafeInteger(cents)) throw new Error(`Amount out of range: "${s}"`);
  return neg ? -cents : cents;
}

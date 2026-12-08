/**
 * npm run extract:accounts
 *
 * The Ergebnisrechnung of each Jahresabschluss: the audited actual result (Ist) of a year next to its updated plan
 * (fortgeschriebener Ansatz) and the previous year's result. These – not the provisional "Ergebnis" columns of later
 * budgets – are the authoritative actuals. Writes data/budget/accounts.json.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { loadPages } from './pdf.ts';
import { parseRows, type Column } from './plan-table.ts';
import type { PlanRow } from './model.ts';

export interface AnnualAccount {
  year: number;
  source: { id: string; sha256: string; title: string; url: string };
  page: number;
  /** columns: vorjahr (result of year-1), ansatz (fortgeschriebener Ansatz), davonEUe, ist, vergleich (ist − ansatz), euFolgejahr */
  rows: PlanRow[];
}

const KEYS = ['vorjahr', 'ansatz', 'davonEUe', 'ist', 'vergleich', 'euFolgejahr'];
const YEARS = [2020, 2021, 2022, 2023];

const sources = JSON.parse(readFileSync('data/raw/SOURCES.json', 'utf8')) as Array<{ id: string; file: string; url: string; title: string; sha256: string }>;
const out: AnnualAccount[] = [];

for (const year of YEARS) {
  const src = sources.find((s) => s.id === `Jahresabschluss_${year}`);
  if (!src) throw new Error(`Jahresabschluss ${year} missing in SOURCES.json`);
  const sha = createHash('sha256').update(readFileSync(`data/raw/${src.file}`)).digest('hex');
  if (sha !== src.sha256) throw new Error(`SHA-256 mismatch for ${src.file}`);
  const pages = await loadPages(`data/raw/${src.file}`);
  const page = pages.find(
    (p) => p.lines.slice(0, 4).some((l) => l.text === 'Ergebnisrechnung') && p.lines.some((l) => /Fortgeschriebener/.test(l.text)),
  );
  if (!page) throw new Error(`${src.file}: Ergebnisrechnung not found`);
  const idx = page.lines.findIndex((l) => l.items.length === 6 && l.items.every((i) => /^\d$/.test(i.s.trim())));
  if (idx < 0) throw new Error(`${src.file}: column index line not found`);
  const columns: Column[] = page.lines[idx].items.map((d, k) => ({
    key: KEYS[k],
    kind: 'ergebnis',
    year: null,
    anchor: (d.x + d.r) / 2,
  }));
  const { rows } = parseRows(page.lines, idx + 1, columns, page.n);
  out.push({ year, source: { id: src.id, sha256: src.sha256, title: src.title, url: src.url }, page: page.n, rows });
  console.log(`${src.file}: Ergebnisrechnung S. ${page.n}, ${rows.length} Zeilen`);
}

writeFileSync('data/budget/accounts.json', JSON.stringify(out, null, 1) + '\n');

/**
 * data/quotes.json: figures the site quotes from the running text of a document (not from its tables). Each must
 * appear verbatim on the cited page, each value must appear verbatim in the quote, and the year (or span of years)
 * each value is keyed by must be named in the quote too – pages take their year labels from these keys. The text of a page is the one
 * our PDF reader extracted (data/raw/<file>.pages.txt, written by `npm run extract`).
 */
import { existsSync, readFileSync } from 'node:fs';
import type { CheckResult } from './checks.ts';
import { pageTextFile } from '../extract/page-text.ts';

export interface Quote {
  id: string;
  doc: string;
  page: number;
  verbatim: string;
  values: Array<{ key: string; printed: string }>;
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

/** "39,1 Mio. €" → cents */
export function parsePrinted(p: string): number {
  const m = /^(\d+(?:,\d+)?)\s*(Mio\.|Mrd\.)\s*(€|Euro)$/.exec(p.trim());
  if (!m) throw new Error(`cannot read amount "${p}"`);
  const n = Number(m[1].replace(',', '.'));
  return Math.round(n * (m[2] === 'Mio.' ? 1e6 : 1e9) * 100);
}

export function checkQuotes(quotes: Quote[], sources: Array<{ id: string; file: string }>): CheckResult {
  const failures: string[] = [];
  let comparisons = 0;
  for (const q of quotes) {
    const src = sources.find((s) => s.id === q.doc);
    const layout = src && `data/raw/${pageTextFile(src.file)}`;
    comparisons++;
    if (!layout || !existsSync(layout)) {
      failures.push(`Zitat ${q.id}: kein Seitentext für ${q.doc} – erst npm run fetch-sources und npm run extract`);
      continue;
    }
    const page = readFileSync(layout, 'utf8').split('\f')[q.page - 1] ?? '';
    if (!norm(page).includes(norm(q.verbatim))) failures.push(`Zitat ${q.id}: steht nicht wörtlich auf S. ${q.page}`);
    for (const v of q.values) {
      comparisons++;
      if (!q.verbatim.includes(v.printed)) failures.push(`Zitat ${q.id}: Wert "${v.printed}" nicht im Zitat`);
      // the key is the year (or the span of years) the value is for, and the pages label the value with it: the
      // quote itself must name that year, or the label would be our reading rather than the document's
      comparisons++;
      const m = /^(\d{4})(?:-(\d{4}))?$/.exec(v.key);
      if (!m) failures.push(`Zitat ${q.id}: Schlüssel "${v.key}" ist kein Jahr und keine Jahresspanne`);
      else for (const y of [m[1], m[2]].filter(Boolean)) if (!new RegExp(`\\b${y}\\b`).test(q.verbatim)) failures.push(`Zitat ${q.id}: Jahr ${y} (Schlüssel "${v.key}") steht nicht im Zitat`);
      try {
        parsePrinted(v.printed);
      } catch (e) {
        failures.push(`Zitat ${q.id}: ${(e as Error).message}`);
      }
    }
  }
  return { id: 'zitate', group: 'Kontext', description: 'Zahlen aus dem Fließtext stehen wörtlich auf der angegebenen Seite', comparisons, failures };
}

/**
 * Where the money comes from, in more detail than the plan rows:
 *  - the Vorbericht lists the taxes of "Berichtsposition 1: Steuern und ähnliche Abgaben" one by one
 *    (Grundsteuer A/B, Gewerbesteuer, Gemeindeanteile an Einkommen- und Umsatzsteuer, …);
 *  - the notes on product 16011 name the Schlüsselzuweisungen of the Land (part of row 2 "Zuwendungen").
 * Both are transcribed as printed; `npm run verify` checks them against the Gesamtergebnisplan and product 16011.
 */
import { isAmount, parseCents, type Page } from './pdf.ts';
import type { Cents } from './model.ts';

export interface TaxTable {
  page: number;
  /** the year in the column header as printed ("Ansatz 2027") */
  headerYear: number;
  items: Array<{ label: string; amount: Cents }>;
}

export interface KeyAllocation {
  page: number;
  amount: Cents;
  /** "(Vorjahr … Euro)", if printed */
  previous: Cents | null;
}

const HEAD = /^Beschreibung Ansatz (\d{4})$/;
const ROW = /^(.+?)\s+(-?[\d.]+(?:,\d{2})?)\s*€?$/;

export function parseTaxes(pages: Page[]): TaxTable | null {
  for (const p of pages) {
    const texts = p.lines.map((l) => l.text.trim());
    if (!texts.some((t) => /Steuern und ähnliche Abgaben/.test(t))) continue;
    const h = texts.findIndex((t) => HEAD.test(t));
    if (h < 0) continue;
    const items: TaxTable['items'] = [];
    for (let i = h + 1; i < texts.length; i++) {
      const m = ROW.exec(texts[i]);
      if (!m || !isAmount(m[2])) break;
      items.push({ label: m[1].trim(), amount: parseCents(m[2]) });
    }
    if (items.length < 5) throw new Error(`p.${p.n}: tax table with only ${items.length} rows`);
    return { page: p.n, headerYear: Number(HEAD.exec(texts[h])![1]), items };
  }
  return null;
}

export function parseKeyAllocation(pages: Page[]): KeyAllocation | null {
  const re = /^\*\s?Schlüsselzuweisungen ([\d.]+) Euro(?: \(Vorjahr ([\d.]+) Euro\))?$/;
  for (const p of pages) {
    for (const l of p.lines) {
      const m = re.exec(l.text.trim());
      if (m) return { page: p.n, amount: parseCents(m[1]), previous: m[2] ? parseCents(m[2]) : null };
    }
  }
  return null;
}

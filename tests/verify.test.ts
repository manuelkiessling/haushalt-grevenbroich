/** The checks must catch a wrong number: change one value and see them fail. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { runChecks } from '../tools/verify/checks.ts';
import { checkQuotes, type Quote } from '../tools/verify/quotes.ts';
import type { BudgetDocument } from '../tools/extract/model.ts';

const load = () => JSON.parse(readFileSync('data/budget/2027.json', 'utf8')) as BudgetDocument;
const failures = (d: BudgetDocument) => runChecks(d).flatMap((r) => r.failures);
const baseline = failures(load()).length;

describe('verification catches tampering', () => {
  it.each([
    ['a product amount', (d: BudgetDocument) => (d.units.find((u) => u.id === '06022')!.ergebnisplan!.rows.find((r) => r.nr === '15')!.values['2027']! += 100)],
    ['a total in the Gesamtplan', (d: BudgetDocument) => (d.units.find((u) => u.level === 'gesamt')!.ergebnisplan!.rows.find((r) => r.nr === '17')!.values['2028']! -= 1)],
    ['an investment measure', (d: BudgetDocument) => (d.investmentOverview!.measures[0].auszahlungen['2027'] = (d.investmentOverview!.measures[0].auszahlungen['2027'] ?? 0) + 5000)],
    ['the equity table', (d: BudgetDocument) => (d.equity!.rows.find((r) => /^Summe/.test(r.label))!.values['2028']! += 1)],
    ['the audited equity in the notes', (d: BudgetDocument) => (d.equity!.opening!.total += 1)],
  ])('%s', (_, tamper) => {
    const d = load();
    tamper(d);
    expect(failures(d).length).toBeGreaterThan(baseline);
  });
});

describe('quotes', () => {
  const sources = JSON.parse(readFileSync('data/raw/SOURCES.json', 'utf8')) as Array<{ id: string; file: string }>;
  const quotes = JSON.parse(readFileSync('data/quotes.json', 'utf8')) as Quote[];
  it('pass as they are', () => expect(checkQuotes(quotes, sources).failures).toEqual([]));
  it('fail if a value is labelled with a year the quote does not name', () => {
    const q = structuredClone(quotes.find((x) => x.id === 'gesamtschule-ursprungsplanung')!);
    q.values[0].key = '2019';
    expect(checkQuotes([q], sources).failures.join()).toContain('Jahr 2019');
  });
  it('fail if a value is not in the quote', () => {
    const q = structuredClone(quotes.find((x) => x.id === 'kreisumlage')!);
    q.values[0].printed = '39,2 Mio. €';
    expect(checkQuotes([q], sources).failures.length).toBeGreaterThan(0);
  });
});

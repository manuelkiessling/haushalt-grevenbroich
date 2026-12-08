/** The checks must catch a wrong number: change one value and see them fail. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { runChecks } from '../tools/verify/checks.ts';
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
  ])('%s', (_, tamper) => {
    const d = load();
    tamper(d);
    expect(failures(d).length).toBeGreaterThan(baseline);
  });
});

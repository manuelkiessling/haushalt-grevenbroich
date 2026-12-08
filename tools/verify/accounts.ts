/**
 * Checks for data/budget/accounts.json (Ergebnisrechnung of each Jahresabschluss) and the comparison of the
 * provisional results printed in budgets with the audited ones.
 */
import type { BudgetDocument, PlanRow } from '../extract/model.ts';
import type { AnnualAccount } from '../extract/annual-accounts.ts';
import { ERGEBNISPLAN_LABELS, GESAMT_ERGEBNIS_TAIL, GESAMT_ERGEBNIS_FORMULAS, cell, type CheckResult } from './checks.ts';

const eur = (c: number) => (c / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function checkAccounts(accounts: AnnualAccount[]): CheckResult[] {
  const out: CheckResult[] = [];
  for (const a of accounts) {
    const failures: string[] = [];
    let comparisons = 0;
    const p = `Jahresabschluss ${a.year} (S. ${a.page})`;
    const v = (nr: string, col: string) => {
      const r = a.rows.find((x: PlanRow) => x.nr === nr);
      if (!r) throw new Error(`${p}: Zeile ${nr} fehlt`);
      return r.values[col] ?? 0;
    };
    // structure: the 28 rows of the Gesamtergebnisrechnung, in order
    const labels = { ...ERGEBNISPLAN_LABELS, ...GESAMT_ERGEBNIS_TAIL };
    comparisons++;
    if (a.rows.map((r) => r.nr).join() !== Object.keys(labels).join()) failures.push(`${p}: Zeilen ${a.rows.map((r) => r.nr).join(',')}`);
    for (const r of a.rows) {
      comparisons++;
      const re = labels[r.nr];
      if (!re || !new RegExp(re.source, 'i').test(r.label)) failures.push(`${p} Zeile ${r.nr}: unerwartete Bezeichnung "${r.label}"`);
    }
    for (const col of ['vorjahr', 'ansatz', 'ist']) {
      for (const f of GESAMT_ERGEBNIS_FORMULAS) {
        comparisons++;
        const sum = f.plus.reduce((s, k) => s + v(k, col), 0) - (f.minus ?? []).reduce((s, k) => s + v(k, col), 0);
        if (sum !== v(f.target, col)) failures.push(`${p} ${col} Zeile ${f.target}: berechnet ${eur(sum)}, gedruckt ${eur(v(f.target, col))}`);
      }
    }
    for (const r of a.rows) {
      comparisons++;
      const d = (r.values.ist ?? 0) - (r.values.ansatz ?? 0);
      if (d !== (r.values.vergleich ?? 0)) failures.push(`${p} Zeile ${r.nr}: Ist − Ansatz = ${eur(d)}, Vergleichsspalte ${eur(r.values.vergleich ?? 0)}`);
    }
    // the previous-year column must repeat last year's audited result
    const prev = accounts.find((x) => x.year === a.year - 1);
    if (prev)
      for (const r of a.rows) {
        comparisons++;
        const before = prev.rows.find((x) => x.nr === r.nr)?.values.ist ?? 0;
        if ((r.values.vorjahr ?? 0) !== before) failures.push(`${p} Zeile ${r.nr}: Vorjahr ${eur(r.values.vorjahr ?? 0)}, Jahresabschluss ${a.year - 1}: ${eur(before)}`);
      }
    out.push({
      id: `jahresabschluss-${a.year}`,
      group: 'Jahresabschlüsse',
      description: `Die Ergebnisrechnung ${a.year} ist in sich stimmig (Summenzeilen, Vergleichsspalte, Vorjahresspalte)`,
      comparisons,
      failures,
    });
  }
  return out;
}

export interface Revision {
  year: number;
  budget: number;
  row: string;
  label: string;
  provisional: number;
  audited: number;
}

/**
 * Budgets print the result of the year before last as "Ergebnis" before the year is closed. How far those
 * provisional numbers moved until the audited Jahresabschluss is itself information for readers: it is why the
 * site shows the latest years as "vorläufig".
 */
export function revisions(accounts: AnnualAccount[], budgets: BudgetDocument[]): Revision[] {
  const out: Revision[] = [];
  for (const a of accounts)
    for (const b of budgets) {
      const e = b.units.find((u) => u.level === 'gesamt')?.ergebnisplan;
      const Y = String(a.year);
      if (!e?.columns.some((c) => c.key === Y && c.kind === 'ergebnis')) continue;
      for (const r of a.rows)
        out.push({ year: a.year, budget: b.budgetYear, row: r.nr, label: r.label, provisional: cell(e, r.nr, Y), audited: r.values.ist ?? 0 });
    }
  return out;
}

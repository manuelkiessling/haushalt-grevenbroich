/**
 * Mechanical verification of the extracted budget.
 *
 * Every check recomputes something the source document states twice – a sum row and its parts, a product area and
 * its products, the plan and the Vorbericht – so that a single misread digit anywhere breaks at least one check.
 * Nothing here is tolerant: amounts are integer cents and must match exactly.
 */
import type { BudgetDocument, PlanTable, Unit, Cents } from '../extract/model.ts';

export interface CheckResult {
  id: string;
  group: string;
  description: string;
  comparisons: number; // how many individual equalities were checked
  failures: string[];
}

export type Formula = { target: string; plus: string[]; minus?: string[] };

// --- canonical structure of the forms (KomHVO NRW Muster) --------------------------------------------------------

export const ERGEBNISPLAN_LABELS: Record<string, RegExp> = {
  '1': /^Steuern und ähnliche Abgaben$/,
  '2': /^Zuwendungen und allgemeine Umlagen$/,
  '3': /^Sonstige Transfererträge$/,
  '4': /^Öffentlich-rechtliche Leistungsentgelte$/,
  '5': /^Privatrechtliche Leistungsentgelte$/,
  '6': /^Kostenerstattungen und Kostenumlagen$/,
  '7': /^Sonstige ordentliche Erträge$/,
  '8': /^Aktivierte Eigenleistungen$/,
  '9': /^Bestandsveränderungen/,
  '10': /^Ordentliche Erträge$/,
  '11': /^Personalaufwendungen$/,
  '12': /^Versorgungsaufwendungen$/,
  '13': /^Aufwendungen für Sach- und Dienstleistungen$/,
  '14': /^Bilanzielle Abschreibungen$/,
  '15': /^Transferaufwendungen$/,
  '16': /^Sonstige ordentliche Aufwendungen$/,
  '17': /^Ordentliche Aufwendungen$/,
  '18': /^Ordentliches Ergebnis/,
  '19': /^Finanzerträge$/,
  '20': /^Zinsen und sonstige Finanzaufwendungen$/,
  '21': /^Finanzergebnis/,
  '22': /^Ergebnis der laufenden Verwaltungstätigkeit/,
  '23': /^Außerordentliche Erträge$/,
  '24': /^Außerordentliche Aufwendungen$/,
  '25': /^Außerordentliches Ergebnis/,
};
export const GESAMT_ERGEBNIS_TAIL: Record<string, RegExp> = {
  '26': /^Jahresergebnis \(/,
  '27': /^globaler Minderaufwand$/,
  '28': /^Jahresergebnis nach Abzug globaler Minderaufwand/,
};
const TEIL_ERGEBNIS_TAIL: Record<string, RegExp> = {
  '26': /^Ergebnis vor Berücksichtigung der internen Leistungsbeziehungen/,
  '27': /^Erträge aus internen Leistungsbeziehungen$/,
  '28': /^Aufwendungen aus internen Leistungsbeziehungen$/,
  '29': /^Teilergebnis \(/,
  '30': /^globaler Minderaufwand$/,
  '31': /^Teilergebnis nach Abzug globaler Minderaufwand/,
};

const ERGEBNIS_FORMULAS: Formula[] = [
  { target: '10', plus: ['1', '2', '3', '4', '5', '6', '7', '8', '9'] },
  { target: '17', plus: ['11', '12', '13', '14', '15', '16'] },
  { target: '18', plus: ['10'], minus: ['17'] },
  { target: '21', plus: ['19'], minus: ['20'] },
  { target: '22', plus: ['18', '21'] },
  { target: '25', plus: ['23'], minus: ['24'] },
  { target: '26', plus: ['22', '25'] },
];
// the "globaler Minderaufwand" is printed as a positive amount on a "−" line: it reduces expenses, so it is added
export const GESAMT_ERGEBNIS_FORMULAS: Formula[] = [...ERGEBNIS_FORMULAS, { target: '28', plus: ['26', '27'] }];
const TEIL_ERGEBNIS_FORMULAS: Formula[] = [
  ...ERGEBNIS_FORMULAS,
  { target: '29', plus: ['26', '27'], minus: ['28'] },
  { target: '31', plus: ['29', '30'] },
];

const GESAMT_FINANZ_FORMULAS: Formula[] = [
  { target: '9', plus: ['1', '2', '3', '4', '5', '6', '7', '8'] },
  { target: '16', plus: ['10', '11', '12', '13', '14', '15'] },
  { target: '17', plus: ['9'], minus: ['16'] },
  { target: '23', plus: ['18', '19', '20', '21', '22'] },
  { target: '30', plus: ['24', '25', '26', '27', '28', '29'] },
  { target: '31', plus: ['23'], minus: ['30'] },
  { target: '32', plus: ['17', '31'] },
  { target: '37', plus: ['33', '34'], minus: ['35', '36'] },
  { target: '38', plus: ['32', '37'] },
  { target: '41', plus: ['38', '39', '40'] },
];
const TEIL_FINANZ_FORMULAS: Formula[] = [
  { target: 'lfd.9', plus: ['lfd.1', 'lfd.2', 'lfd.3', 'lfd.4', 'lfd.5', 'lfd.6', 'lfd.7', 'lfd.8'] },
  { target: 'lfd.16', plus: ['lfd.10', 'lfd.11', 'lfd.12', 'lfd.13', 'lfd.14', 'lfd.15'] },
  { target: 'lfd.17', plus: ['lfd.9'], minus: ['lfd.16'] },
  { target: 'inv.6', plus: ['inv.1', 'inv.2', 'inv.3', 'inv.4', 'inv.5'] },
  { target: 'inv.13', plus: ['inv.7', 'inv.8', 'inv.9', 'inv.10', 'inv.11', 'inv.12'] },
  { target: 'inv.14', plus: ['inv.6'], minus: ['inv.13'] },
];

// --- helpers --------------------------------------------------------------------------------------------------------

export function rowKey(r: { section: string; nr: string }): string {
  return r.section ? `${r.section}.${r.nr}` : r.nr;
}

/** value of a row in a column; blank cells are zero */
export function cell(t: PlanTable, key: string, col: string): Cents {
  const r = t.rows.find((x) => rowKey(x) === key);
  if (!r) throw new Error(`row ${key} missing`);
  return r.values[col] ?? 0;
}

const eur = (c: Cents) => (c / 100).toLocaleString('de-DE', { minimumFractionDigits: 2 });

function check(id: string, group: string, description: string, fn: (fail: (m: string) => void, count: () => void) => void): CheckResult {
  const res: CheckResult = { id, group, description, comparisons: 0, failures: [] };
  try {
    fn(
      (m) => res.failures.push(m),
      () => res.comparisons++,
    );
  } catch (e) {
    res.failures.push(`Ausnahme: ${(e as Error).message}`);
  }
  return res;
}

function equal(fail: (m: string) => void, count: () => void, what: string, expected: Cents, actual: Cents) {
  count();
  if (expected !== actual) fail(`${what}: erwartet ${eur(expected)}, gefunden ${eur(actual)} (Differenz ${eur(actual - expected)})`);
}

const tableName = (u: Unit, kind: string) => `${u.level === 'gesamt' ? 'Gesamt' : u.id + ' ' + u.name} · ${kind}`;

// --- the checks ---------------------------------------------------------------------------------------------------------

export function runChecks(doc: BudgetDocument): CheckResult[] {
  const results: CheckResult[] = [];
  const gesamt = doc.units.find((u) => u.level === 'gesamt')!;
  const areas = doc.units.filter((u) => u.level === 'produktbereich');
  const products = doc.units.filter((u) => u.level === 'produkt');
  const planCols = (t: PlanTable) => t.columns.filter((c) => c.kind !== 've').map((c) => c.key);

  // 1. structure: every unit has both plans, with exactly the rows of the Muster, labelled as in the Muster
  results.push(
    check('struktur', 'Vollständigkeit', 'Jede Einheit hat Ergebnis- und Finanzplan mit genau den Zeilen des amtlichen Musters', (fail, count) => {
      if (!gesamt) fail('Gesamtplan fehlt');
      if (areas.length !== 16) fail(`${areas.length} Produktbereiche statt 16`);
      for (const u of doc.units) {
        for (const kind of ['ergebnisplan', 'finanzplan'] as const) {
          const t = u[kind];
          count();
          if (!t) {
            fail(`${tableName(u, kind)} fehlt`);
            continue;
          }
          const keys = t.rows.map(rowKey);
          let expected: string[];
          if (kind === 'ergebnisplan') {
            const labels = { ...ERGEBNISPLAN_LABELS, ...(u.level === 'gesamt' ? GESAMT_ERGEBNIS_TAIL : TEIL_ERGEBNIS_TAIL) };
            expected = Object.keys(labels);
            for (const r of t.rows) {
              count();
              const re = labels[r.nr];
              if (!re || !re.test(r.label)) fail(`${tableName(u, kind)} Zeile ${r.nr}: unerwartete Bezeichnung "${r.label}"`);
            }
          } else if (u.level === 'gesamt') {
            expected = Array.from({ length: 41 }, (_, i) => String(i + 1));
          } else {
            expected = [...Array.from({ length: 17 }, (_, i) => `lfd.${i + 1}`), ...Array.from({ length: 14 }, (_, i) => `inv.${i + 1}`)];
          }
          if (keys.join() !== expected.join()) fail(`${tableName(u, kind)}: Zeilen ${keys.join(',')} statt ${expected.join(',')}`);
        }
      }
    }),
  );

  // 2. arithmetic of every table
  results.push(
    check('zeilensummen', 'Rechnerische Richtigkeit', 'Jede Summenzeile jeder Tabelle ist gleich der Summe ihrer Bestandteile (Formeln des Musters)', (fail, count) => {
      for (const u of doc.units) {
        const pairs: Array<[PlanTable | null, Formula[], string]> = [
          [u.ergebnisplan, u.level === 'gesamt' ? GESAMT_ERGEBNIS_FORMULAS : TEIL_ERGEBNIS_FORMULAS, 'Ergebnisplan'],
          [u.finanzplan, u.level === 'gesamt' ? GESAMT_FINANZ_FORMULAS : TEIL_FINANZ_FORMULAS, 'Finanzplan'],
        ];
        for (const [t, formulas, name] of pairs) {
          if (!t) continue;
          for (const col of planCols(t)) {
            for (const f of formulas) {
              const v = f.plus.reduce((s, k) => s + cell(t, k, col), 0) - (f.minus ?? []).reduce((s, k) => s + cell(t, k, col), 0);
              equal(fail, count, `${tableName(u, name)} ${col} Zeile ${f.target} (S. ${t.pages.join('/')})`, v, cell(t, f.target, col));
            }
          }
        }
      }
    }),
  );

  // 3. products add up to their product area
  results.push(
    check('produkte-bereich', 'Konsistenz der Ebenen', 'Die Produkte eines Produktbereichs ergeben zusammen genau dessen Teilpläne', (fail, count) => {
      for (const a of areas) {
        const ps = products.filter((p) => p.produktbereich === a.id);
        if (!ps.length) fail(`Produktbereich ${a.id} ohne Produkte`);
        for (const kind of ['ergebnisplan', 'finanzplan'] as const) {
          const t = a[kind]!;
          for (const r of t.rows) {
            for (const col of Object.keys(r.values)) {
              const sum = ps.reduce((s, p) => s + (p[kind] ? cell(p[kind]!, rowKey(r), col) : 0), 0);
              equal(fail, count, `${a.id} ${kind} Zeile ${rowKey(r)} ${col}`, r.values[col] ?? 0, sum);
            }
          }
        }
      }
    }),
  );

  // 4. product areas add up to the whole city
  results.push(
    check('bereiche-gesamt', 'Konsistenz der Ebenen', 'Die Produktbereiche ergeben zusammen genau den Gesamtergebnis- und Gesamtfinanzplan; interne Leistungen gleichen sich aus', (fail, count) => {
      const e = gesamt.ergebnisplan!;
      for (const col of planCols(e)) {
        for (const k of Object.keys(ERGEBNISPLAN_LABELS)) {
          equal(fail, count, `Ergebnisplan Zeile ${k} ${col}`, cell(e, k, col), areas.reduce((s, a) => s + cell(a.ergebnisplan!, k, col), 0));
        }
        equal(fail, count, `Ergebnisplan Zeile 26 ${col}`, cell(e, '26', col), areas.reduce((s, a) => s + cell(a.ergebnisplan!, '26', col), 0));
        equal(fail, count, `Globaler Minderaufwand ${col}`, cell(e, '27', col), areas.reduce((s, a) => s + cell(a.ergebnisplan!, '30', col), 0));
        const ilvE = areas.reduce((s, a) => s + cell(a.ergebnisplan!, '27', col), 0);
        const ilvA = areas.reduce((s, a) => s + cell(a.ergebnisplan!, '28', col), 0);
        equal(fail, count, `Interne Leistungsbeziehungen gleichen sich aus ${col}`, ilvE, ilvA);
      }
      const f = gesamt.finanzplan!;
      const map: Array<[string, string]> = [
        ...Array.from({ length: 17 }, (_, i) => [`lfd.${i + 1}`, String(i + 1)] as [string, string]),
        ['inv.1', '18'], ['inv.2', '19'], ['inv.3', '20'], ['inv.4', '21'], ['inv.5', '22'], ['inv.6', '23'],
        ['inv.7', '24'], ['inv.8', '25'], ['inv.9', '26'], ['inv.10', '27'], ['inv.11', '28'], ['inv.12', '29'],
        ['inv.13', '30'], ['inv.14', '31'],
      ];
      for (const col of planCols(f)) {
        for (const [teil, ges] of map) {
          equal(fail, count, `Finanzplan Zeile ${ges} ${col}`, cell(f, ges, col), areas.reduce((s, a) => s + cell(a.finanzplan!, teil, col), 0));
        }
      }
    }),
  );

  // 5. Haushaltsquerschnitt (an independent tabulation in the same document)
  results.push(
    check('querschnitt', 'Konsistenz der Ebenen', 'Der Haushaltsquerschnitt stimmt für jede Produktgruppe mit den Produktplänen und in der Summe mit dem Gesamtplan überein', (fail, count) => {
      const Y = String(doc.budgetYear);
      const eRows: Array<[number, (t: PlanTable) => Cents]> = [
        [0, (t) => cell(t, '10', Y)],
        [1, (t) => cell(t, '17', Y)],
        [2, (t) => cell(t, '18', Y)],
        [3, (t) => cell(t, '21', Y)],
        [4, (t) => cell(t, '22', Y)],
        [5, (t) => cell(t, '25', Y)],
        [6, (t) => cell(t, '31', Y)],
      ];
      const fRows: Array<[number, (t: PlanTable) => Cents]> = [
        [0, (t) => cell(t, 'lfd.9', Y)],
        [1, (t) => cell(t, 'lfd.16', Y)],
        [2, (t) => cell(t, 'lfd.17', Y)],
        [3, (t) => cell(t, 'inv.6', Y)],
        [4, (t) => cell(t, 'inv.13', Y)],
        [5, (t) => cell(t, 'inv.14', Y)],
        [6, (t) => cell(t, 'lfd.17', Y) + cell(t, 'inv.14', Y)],
      ];
      const pgs = new Set(products.map((p) => p.produktgruppe?.id));
      for (const [cs, rows, kind] of [
        [doc.crossSection.ergebnis, eRows, 'ergebnisplan'],
        [doc.crossSection.finanz, fRows, 'finanzplan'],
      ] as const) {
        for (const r of cs.rows.filter((r) => r.pg)) {
          const ps = products.filter((p) => p.produktgruppe?.id === r.pg);
          if (!ps.length) {
            // a product group without products must be empty in the cross section
            count();
            if (r.values.some((v) => v !== 0)) fail(`Produktgruppe ${r.pg} hat Werte, aber keine Produkte`);
            continue;
          }
          for (const [i, f] of rows) equal(fail, count, `Querschnitt ${kind} ${r.pg} Spalte ${cs.columns[i]}`, r.values[i], ps.reduce((s, p) => s + f(p[kind]!), 0));
        }
        for (const g of pgs) {
          count();
          if (!cs.rows.some((r) => r.pg === g)) fail(`Produktgruppe ${g} fehlt im Querschnitt`);
        }
        const total = cs.rows.find((r) => !r.pg);
        count();
        if (!total) fail(`Summenzeile des Querschnitts (${kind}) fehlt`);
        else
          for (let i = 0; i < cs.columns.length; i++) {
            equal(fail, count, `Querschnitt ${kind} Summe Spalte ${cs.columns[i]}`, total.values[i], cs.rows.filter((r) => r.pg).reduce((s, r) => s + r.values[i], 0));
          }
      }
      const e = gesamt.ergebnisplan!;
      const tot = doc.crossSection.ergebnis.rows.find((r) => !r.pg)!;
      equal(fail, count, 'Querschnitt Summe ordentliche Erträge = Gesamtplan', cell(e, '10', Y), tot.values[0]);
      equal(fail, count, 'Querschnitt Summe ordentliche Aufwendungen = Gesamtplan', cell(e, '17', Y), tot.values[1]);
      equal(fail, count, 'Querschnitt Summe Ergebnis = Gesamtplan nach GMA', cell(e, '28', Y), tot.values[6]);
      const f = gesamt.finanzplan!;
      const ftot = doc.crossSection.finanz.rows.find((r) => !r.pg)!;
      equal(fail, count, 'Querschnitt Saldo lfd. Verwaltung = Gesamtfinanzplan', cell(f, '17', Y), ftot.values[2]);
      equal(fail, count, 'Querschnitt Saldo Investitionen = Gesamtfinanzplan', cell(f, '31', Y), ftot.values[5]);
      equal(fail, count, 'Querschnitt Saldo Finanzierung = Gesamtfinanzplan', cell(f, '37', Y), ftot.values[9]);
    }),
  );

  // 6. Vorbericht key figures
  results.push(
    check('vorbericht', 'Konsistenz der Ebenen', 'Die Eckdaten im Vorbericht stimmen mit dem Gesamtplan überein', (fail, count) => {
      const e = gesamt.ergebnisplan!;
      const f = gesamt.finanzplan!;
      for (const kf of doc.keyFigures) {
        const Y = String(kf.year);
        if (!e.columns.some((c) => c.key === Y)) continue;
        const p = `Vorbericht ${kf.year} (S. ${kf.page})`;
        // a Vorbericht block does not print every figure (2024: no GMA line); compare what is printed
        const pairs: Array<[string, Cents, Cents | null | undefined]> = [
          ['Gesamtbetrag der Erträge', cell(e, '10', Y) + cell(e, '19', Y) + cell(e, '23', Y), kf.ertraege],
          ['Gesamtbetrag der Aufwendungen', cell(e, '17', Y) + cell(e, '20', Y) + cell(e, '24', Y), kf.aufwendungen],
          ['Jahresergebnis', cell(e, '26', Y), kf.jahresergebnis],
          ['Globaler Minderaufwand', cell(e, '27', Y), kf.globalerMinderaufwand],
          ['Jahresergebnis nach GMA', cell(e, '28', Y), kf.jahresergebnisNachGMA],
          ['Saldo lfd. Verwaltung', cell(f, '17', Y), kf.saldoLfd],
          ['Saldo Investitionen', cell(f, '31', Y), kf.saldoInv],
          ['Saldo Finanzierung', cell(f, '37', Y), kf.saldoFin],
        ];
        for (const [what, plan, printed] of pairs) if (printed !== undefined && printed !== null) equal(fail, count, `${p} ${what}`, plan, printed);
        if (pairs.filter(([, , v]) => v === undefined || v === null).length > 2) { count(); fail(`${p}: mehr als zwei Eckdaten fehlen`); }
      }
      count();
      if (doc.keyFigures.length < 5) fail(`nur ${doc.keyFigures.length} Eckdatenblöcke gefunden`);
    }),
  );

  // 7. the overview of all investment measures (pp. 647–651)
  if (doc.investmentOverview) results.push(
    check('investitionsliste', 'Konsistenz der Ebenen', 'Die Liste aller Investitionsmaßnahmen ergibt je Produkt und Jahr genau die Investitionszahlungen des Produkts; Eigenanteile und Summen stimmen', (fail, count) => {
      const ov = doc.investmentOverview!;
      const v = (x: Cents | null) => x ?? 0;
      for (const m of ov.measures) {
        const aus = ov.years.map((y) => v(m.auszahlungen[y]));
        const ein = ov.years.map((y) => v(m.einzahlung?.values[y] ?? null));
        const what = `${m.produkt ?? m.einzahlung?.produkt} "${m.name ?? m.einzahlung?.name}" (S. ${m.page})`;
        // the own share is not printed in every year's list; where it is printed, it must add up
        if (m.eigenanteil.laufendesJahr !== null || m.eigenanteil.folgejahre !== null) {
          equal(fail, count, `${what} Eigenanteil laufendes Jahr`, aus[0] - ein[0], v(m.eigenanteil.laufendesJahr));
          equal(fail, count, `${what} Eigenanteil Folgejahre`, aus.slice(1).reduce((a, b) => a + b, 0) - ein.slice(1).reduce((a, b) => a + b, 0), v(m.eigenanteil.folgejahre));
        }
      }
      for (const y of ov.years) {
        equal(fail, count, `Summe Auszahlungen ${y}`, ov.totals.auszahlungen[y], ov.measures.reduce((s, m) => s + v(m.auszahlungen[y]), 0));
        equal(fail, count, `Summe Einzahlungen ${y}`, ov.totals.einzahlungen[y], ov.measures.reduce((s, m) => s + v(m.einzahlung?.values[y] ?? null), 0));
        equal(fail, count, `Summe Auszahlungen ${y} = Gesamtfinanzplan Zeile 30`, cell(gesamt.finanzplan!, '30', y), ov.totals.auszahlungen[y]);
        equal(fail, count, `Summe Einzahlungen ${y} = Gesamtfinanzplan Zeile 23`, cell(gesamt.finanzplan!, '23', y), ov.totals.einzahlungen[y]);
      }
      for (const p of products) {
        for (const y of ov.years) {
          const aus = ov.measures.filter((m) => m.produkt === p.id).reduce((s, m) => s + v(m.auszahlungen[y]), 0);
          const ein = ov.measures.filter((m) => m.einzahlung?.produkt === p.id).reduce((s, m) => s + v(m.einzahlung!.values[y]), 0);
          equal(fail, count, `Produkt ${p.id} Investitionsauszahlungen ${y}`, cell(p.finanzplan!, 'inv.13', y), aus);
          equal(fail, count, `Produkt ${p.id} Investitionseinzahlungen ${y}`, cell(p.finanzplan!, 'inv.6', y), ein);
        }
      }
    }),
  );

  // 8. Anlage 1 of the Vorbericht against the list of all measures
  if (doc.investmentOverview) results.push(
    check('anlage1', 'Konsistenz der Ebenen', 'Jede große Maßnahme aus Anlage 1 des Vorberichts findet sich mit denselben Beträgen in der Liste aller Investitionsmaßnahmen', (fail, count) => {
      const ov = doc.investmentOverview!;
      for (const inv of doc.investments) {
        count();
        const sameAmounts = (m: (typeof ov.measures)[number]) => ov.years.every((y) => (m.auszahlungen[y] ?? 0) === (inv.values[y] ?? 0));
        const candidates = ov.measures.filter((m) => m.produkt === inv.produkt);
        if (candidates.some(sameAmounts)) continue;
        const total = (r: Record<string, Cents | null>) => ov.years.reduce((s, y) => s + (r[y] ?? 0), 0);
        const sameTotal = candidates.find((m) => total(m.auszahlungen) === total(inv.values));
        fail(
          sameTotal
            ? `Anlage 1 (S. ${inv.page}) "${inv.name}": gleiche Gesamtsumme wie "${sameTotal.name}" (S. ${sameTotal.page}), aber auf andere Jahre verteilt`
            : `Anlage 1 (S. ${inv.page}) "${inv.name}" (${inv.produkt}): keine Maßnahme mit diesen Beträgen in der Investitionsliste`,
        );
      }
    }),
  );

  // 9. development of equity (reserves)
  if (doc.equity) results.push(
    check('eigenkapital', 'Rücklagen und Schulden', 'Die Übersicht über die Entwicklung des Eigenkapitals ist in sich stimmig, und ihre Jahresergebnisse sind die des Gesamtergebnisplans', (fail, count) => {
      const eq = doc.equity!;
      const row = (re: RegExp) => {
        const r = eq.rows.find((x) => re.test(x.label));
        if (!r) throw new Error(`Eigenkapital: Zeile ${re} fehlt`);
        return r;
      };
      // The documents disagree on whether the reserve rows are stated before or after the year's result is
      // booked (2026: after, 2027: before – despite the same footnote). Independent of that, equity must roll
      // forward: total(Y) = total(Y−1) + result(Y) − loss carried forward(Y) (the latter printed negative).
      const total = row(/^Summe Eigenkapital/);
      const result = row(/^Jahresergebnis/);
      const carried = row(/^Bilanzieller Verlustvortrag/);
      const e = gesamt.ergebnisplan!;
      eq.columns.forEach((c, k) => {
        const Y = String(c.year);
        if (k > 0) {
          const P = String(eq.columns[k - 1].year);
          equal(fail, count, `Eigenkapital ${Y} (S. ${eq.page}) = Eigenkapital ${P} + Jahresergebnis ${Y} − Verlustvortrag ${Y}`, total.values[Y] ?? 0, (total.values[P] ?? 0) + (result.values[Y] ?? 0) - (carried.values[Y] ?? 0));
        }
        if (e.columns.some((x) => x.key === Y)) equal(fail, count, `Eigenkapital ${Y} (S. ${eq.page}) Jahresergebnis = Gesamtergebnisplan Zeile 28`, cell(e, '28', Y), result.values[Y] ?? 0);
      });
      // the equity at the end of the year before the table, as the notes below it state it (the site uses it where
      // it is the audited figure): its parts add up, and it rolls forward into the table like any other year
      const o = eq.opening;
      if (o) {
        const O = String(o.year);
        if (o.ausgleichsruecklage !== null && o.allgemeineRuecklage !== null)
          equal(fail, count, `Eigenkapital ${O} laut Anmerkung (S. ${eq.page}) = Ausgleichsrücklage + Allgemeine Rücklage`, o.total, o.ausgleichsruecklage + o.allgemeineRuecklage);
        const first = String(eq.columns[0].year);
        if (o.year === eq.columns[0].year) equal(fail, count, `Eigenkapital ${O} laut Anmerkung (S. ${eq.page}) = Spalte ${O}`, total.values[O] ?? 0, o.total);
        else if (o.year === eq.columns[0].year - 1)
          equal(fail, count, `Eigenkapital ${first} (S. ${eq.page}) = Eigenkapital ${O} laut Anmerkung + Jahresergebnis ${first} − Verlustvortrag ${first}`, total.values[first] ?? 0, o.total + (result.values[first] ?? 0) - (carried.values[first] ?? 0));
        else fail(`Eigenkapital laut Anmerkung (S. ${eq.page}): Jahr ${O} passt zu keiner Spalte`);
      }
    }),
  );

  // 10. liabilities
  if (doc.liabilities) results.push(
    check('verbindlichkeiten', 'Rücklagen und Schulden', 'Die Übersicht der voraussichtlichen Verbindlichkeiten ergibt in jeder Spalte ihre Summen', (fail, count) => {
      const li = doc.liabilities!;
      const v = (nr: string, col: string) => {
        const r = li.rows.find((x) => x.nr === nr);
        if (!r) throw new Error(`Verbindlichkeiten: Position ${nr} fehlt`);
        return r.values[col] ?? 0;
      };
      // the layout changed over the years (2024/2025: sum in position 8, sub-positions under 3 and 7), so the
      // structure is read from the numbering: a total of all top-level positions, every parent = its children
      const total = li.rows.find((r) => /^Summe aller Verbindlichkeiten/.test(r.label));
      if (!total) throw new Error('Verbindlichkeiten: Summenzeile fehlt');
      const top = li.rows.filter((r) => !r.nr.includes('.') && r !== total).map((r) => r.nr);
      const sums: Array<[string, string[]]> = [[total.nr, top]];
      for (const r of li.rows) {
        const children = li.rows.filter((c) => c.nr.startsWith(r.nr + '.') && c.nr.split('.').length === r.nr.split('.').length + 1).map((c) => c.nr);
        if (children.length) sums.push([r.nr, children]);
      }
      for (const c of li.columns)
        for (const [t, ps] of sums)
          equal(fail, count, `Verbindlichkeiten (S. ${li.page}) ${c.label} Position ${t}`, v(t, c.key), ps.reduce((s, p) => s + v(p, c.key), 0));
    }),
  );

  // 11. the taxes one by one (Vorbericht) add up to row 1 of the Gesamtergebnisplan
  if (doc.taxes) results.push(
    check('steuerarten', 'Erträge im Einzelnen', 'Die Steuerarten im Vorbericht ergeben zusammen die Steuern im Gesamtergebnisplan; die Tabelle gilt für das Haushaltsjahr', (fail, count) => {
      const t = doc.taxes!;
      const Y = String(doc.budgetYear);
      equal(fail, count, `Steuerarten (S. ${t.page}) Summe = Gesamtergebnisplan Zeile 1 Ansatz ${Y}`, cell(gesamt.ergebnisplan!, '1', Y), t.items.reduce((x, i) => x + i.amount, 0));
      count();
      if (t.headerYear !== doc.budgetYear) fail(`Steuerarten (S. ${t.page}): Spaltenkopf „Ansatz ${t.headerYear}“ im Haushalt ${doc.budgetYear}`);
      for (const label of ['Grundsteuer A', 'Grundsteuer B', 'Gewerbesteuer', 'Gemeindeanteil an der Einkommensteuer', 'Gemeindeanteil an der Umsatzsteuer']) {
        count();
        if (!t.items.some((i) => i.label === label)) fail(`Steuerarten (S. ${t.page}): Zeile „${label}“ fehlt`);
      }
    }),
  );

  // 12. the Schlüsselzuweisungen are part of row 2 (Zuwendungen) of product 16011
  if (doc.keyAllocation) results.push(
    check('schluesselzuweisungen', 'Erträge im Einzelnen', 'Die Schlüsselzuweisungen sind Teil der Zuwendungen von Produkt 16011', (fail, count) => {
      const k = doc.keyAllocation!;
      const p = products.find((u) => u.id === '16011');
      if (!p?.ergebnisplan) throw new Error('Produkt 16011 fehlt');
      const Y = String(doc.budgetYear);
      const row2 = cell(p.ergebnisplan, '2', Y);
      count();
      if (k.amount <= 0 || k.amount > row2) fail(`Schlüsselzuweisungen (S. ${k.page}) ${eur(k.amount)} passen nicht in die Zuwendungen von 16011 (${eur(row2)})`);
    }),
  );

  return results;
}

/**
 * A budget repeats the previous year's Ansatz as a comparison column. It is the same quantity as the Ansatz of the
 * previous budget, so every cell must match – if it does not, one of the two documents changed it silently.
 * (The site takes the Ansatz of year Y from the budget of year Y: what the Rat adopted.)
 */
export function checkCarryOver(prev: BudgetDocument, doc: BudgetDocument): CheckResult {
  const failures: string[] = [];
  let comparisons = 0;
  const Y = String(prev.budgetYear);
  for (const u of prev.units) {
    const v = doc.units.find((x) => x.id === u.id);
    comparisons++;
    if (!v) {
      failures.push(`${u.id} ${u.name}: im Haushalt ${doc.budgetYear} nicht mehr vorhanden`);
      continue;
    }
    for (const kind of ['ergebnisplan', 'finanzplan'] as const) {
      const a = u[kind];
      const b = v[kind];
      if (!a || !b) continue;
      if (!a.columns.some((c) => c.key === Y && c.kind === 'ansatz') || !b.columns.some((c) => c.key === Y && c.kind === 'ansatz')) continue;
      for (const r of a.rows) {
        comparisons++;
        const k = rowKey(r);
        const there = b.rows.find((x) => rowKey(x) === k)?.values[Y] ?? 0;
        const here = r.values[Y] ?? 0;
        if (here !== there)
          failures.push(`${u.id} ${kind} Zeile ${k} Ansatz ${Y}: Haushalt ${prev.budgetYear} ${eur(here)}, Haushalt ${doc.budgetYear} ${eur(there)} (Differenz ${eur(there - here)})`);
      }
    }
  }
  if (prev.keyAllocation && doc.keyAllocation?.previous != null) {
    comparisons++;
    if (prev.keyAllocation.amount !== doc.keyAllocation.previous)
      failures.push(`Schlüsselzuweisungen ${Y}: Haushalt ${prev.budgetYear} ${eur(prev.keyAllocation.amount)}, Haushalt ${doc.budgetYear} (Vorjahr) ${eur(doc.keyAllocation.previous)}`);
  }
  return {
    id: 'fortschreibung',
    group: 'Konsistenz zwischen Haushalten',
    description: `Der Ansatz ${Y}, den der Haushalt ${doc.budgetYear} zum Vergleich abdruckt, ist derselbe wie im Haushalt ${prev.budgetYear}`,
    comparisons,
    failures,
  };
}

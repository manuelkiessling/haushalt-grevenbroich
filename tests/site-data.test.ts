/**
 * The site's data set against the verified extractions: every number the site can show exists verbatim in the
 * source it cites, parts add up to their whole (or a visible flag says why not), and every flag reaches a value.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import site from '../src/generated/site.json';
import type { SiteData, Series } from '../src/data/types.ts';
import type { BudgetDocument } from '../tools/extract/model.ts';
import type { AnnualAccount } from '../tools/extract/annual-accounts.ts';
import { buildSiteData } from '../tools/site/build-data.ts';

const data = site as unknown as SiteData;
const docs = new Map<string, BudgetDocument>();
for (const y of [2024, 2025, 2026, 2027]) {
  const d = JSON.parse(readFileSync(`data/budget/${y}.json`, 'utf8')) as BudgetDocument;
  docs.set(d.source.id, d);
}
const accounts = JSON.parse(readFileSync('data/budget/accounts.json', 'utf8')) as AnnualAccount[];
const rowKey = (r: { section: string; nr: string }) => (r.section ? `${r.section}.${r.nr}` : r.nr);
const at = (s: Series, kind: 'e' | 'f', row: string, y: number) => (kind === 'e' ? s.e : s.f)[row]?.[s.years.indexOf(y)] ?? 0;

describe('site.json', () => {
  it('is what the generator produces from the current data', () => {
    expect(JSON.parse(JSON.stringify(buildSiteData()))).toEqual(data);
  });

  it('cites, for every value, a source page where exactly that value is printed', () => {
    let checked = 0;
    for (const s of Object.values(data.series))
      for (const kind of ['e', 'f'] as const)
        for (const [y, src] of Object.entries(kind === 'e' ? s.eSrc : s.fSrc)) {
          const year = Number(y);
          const doc = docs.get(src.doc);
          if (!doc) {
            // audited results: the Ergebnisrechnung of a Jahresabschluss (own year, or the previous-year column)
            const a = accounts.find((x) => x.source.id === src.doc)!;
            expect(a.page).toBe(src.page);
            for (const r of a.rows) {
              expect(at(s, 'e', r.nr, year)).toBe((a.year === year ? r.values.ist : r.values.vorjahr) ?? 0);
              checked++;
            }
            continue;
          }
          const t = doc.units.find((u) => u.id === s.id)![kind === 'e' ? 'ergebnisplan' : 'finanzplan']!;
          expect(t.pages).toContain(src.page);
          const col = t.columns.find((c) => c.key === y)!;
          expect(col).toBeTruthy();
          // the status follows from the kind of column and the document
          const expected = col.kind === 'ergebnis' ? 'ist-vorlaeufig' : year === doc.budgetYear ? (doc.draft ? 'entwurf' : 'beschlossen') : year > doc.budgetYear ? 'planung' : 'beschlossen';
          expect(src.s).toBe(expected);
          for (const r of t.rows) {
            const k = rowKey(r);
            if (kind === 'f' && s.level !== 'gesamt' && !(k in s.f) && (r.values[y] ?? 0) !== 0 && !['lfd.9', 'lfd.16', 'lfd.17', 'inv.6', 'inv.13', 'inv.14'].includes(k)) continue;
            if (kind === 'f' && s.level !== 'gesamt' && !['lfd.9', 'lfd.16', 'lfd.17', 'inv.6', 'inv.13', 'inv.14'].includes(k)) continue;
            expect(at(s, kind, k, year), `${s.id} ${kind} ${k} ${y}`).toBe(r.values[y] ?? 0);
            checked++;
          }
        }
    expect(checked).toBeGreaterThan(30000);
  });

  it('takes the taxes one by one and the Schlüsselzuweisungen from the cited page, as an Ansatz that adds up to row 1', () => {
    expect(data.taxes.map((t) => t.year)).toEqual([2024, 2025, 2026, 2027]);
    for (const t of data.taxes) {
      const doc = docs.get(t.src.doc)!;
      expect(doc.budgetYear).toBe(t.year);
      expect(t.src.page).toBe(doc.taxes!.page);
      expect(t.src.s).toBe(doc.draft ? 'entwurf' : 'beschlossen');
      expect(t.items.map((i) => i.v)).toEqual(doc.taxes!.items.map((i) => i.amount));
      const gesamt = doc.units.find((u) => u.id === 'gesamt')!.ergebnisplan!;
      expect(t.items.reduce((x, i) => x + i.v, 0)).toBe(gesamt.rows.find((r) => r.nr === '1')!.values[String(t.year)]);
    }
    for (const k of data.keyAllocation) {
      const doc = docs.get(k.src.doc)!;
      expect([doc.budgetYear, doc.keyAllocation!.page, doc.keyAllocation!.amount]).toEqual([k.year, k.src.page, k.v]);
    }
  });

  it('cites a page with exactly that value for Eigenkapital, Schulden, Maßnahmen and Hebesätze', () => {
    for (const e of data.equity) {
      const doc = docs.get(e.src.doc)!;
      expect(doc.equity!.page, `Eigenkapital ${e.year}`).toBe(e.src.page);
      const col = doc.equity!.columns.find((c) => c.year === e.year);
      const total = doc.equity!.rows.find((r) => /^Summe Eigenkapital/.test(r.label))!;
      // a column of the table, or the audited total stated in the notes below it
      if (col) expect(e.total, `Eigenkapital ${e.year}`).toBe(total.values[String(e.year)]);
      else expect([e.year, e.total, e.src.s]).toEqual([doc.equity!.opening!.year, doc.equity!.opening!.total, 'ist']);
    }
    for (const d of data.debt) {
      const li = docs.get(d.src.doc)!.liabilities!;
      expect(li.page).toBe(d.src.page);
      const v = (nr: string, key: string) => li.rows.find((r) => r.nr === nr)?.values[key] ?? 0;
      const sum = (key: string) => li.rows.find((r) => /^Summe aller Verbindlichkeiten/.test(r.label))!.values[key] ?? 0;
      expect(li.columns.some((c) => v('2', c.key) === d.investitionskredite && v('3', c.key) === d.liquiditaetskredite && sum(c.key) === d.total), d.label).toBe(true);
    }
    const latest = [...docs.values()].find((x) => x.budgetYear === data.budgetYear)!;
    // the measures keep the order of the investment list (names repeat, e.g. "Erwerb von Grundstücken und Gebäuden")
    expect(data.measures.length).toBe(latest.investmentOverview!.measures.length);
    data.measures.forEach((m, i) => {
      const x = latest.investmentOverview!.measures[i];
      expect([x.produkt ?? x.einzahlung?.produkt, x.name ?? x.einzahlung?.name, x.page], m.name).toEqual([m.produkt, m.name, m.ref.page]);
      for (const [y, c] of Object.entries(m.out)) expect(c, `${m.name} ${y}`).toBe(x!.auszahlungen[y] ?? 0);
      for (const [y, c] of Object.entries(m.in)) expect(c, `${m.name} ${y}`).toBe(x!.einzahlung?.values[y] ?? 0);
    });
    for (const t of data.taxRates) {
      const kf = docs.get(t.src.doc)!.keyFigures.find((k) => k.year === t.year)!;
      expect([kf.page, kf.hebesaetze.grundsteuerA, kf.hebesaetze.grundsteuerB, kf.hebesaetze.gewerbesteuer]).toEqual([t.src.page, t.grundsteuerA, t.grundsteuerB, t.gewerbesteuer]);
    }
  });

  it('uses the audited Eigenkapital a newer budget states for a year without a published Jahresabschluss', () => {
    const d = [...docs.values()].find((x) => x.budgetYear === data.budgetYear)!;
    const o = d.equity!.opening!;
    expect(o.audited).toBe(true);
    expect(o.text).toContain('Testierter Jahresabschluss');
    expect(data.equity.find((e) => e.year === o.year)).toMatchObject({ total: o.total, src: { doc: d.source.id, page: d.equity!.page, s: 'ist' } });
  });

  it('uses audited results wherever a Jahresabschluss exists', () => {
    for (const a of accounts) expect(data.series.gesamt.eSrc[a.year]).toMatchObject({ doc: a.source.id, s: 'ist' });
  });

  it('marks the current draft as Entwurf and later years as Planung', () => {
    const g = data.series.gesamt;
    expect(g.eSrc[data.budgetYear].s).toBe(data.draft ? 'entwurf' : 'beschlossen');
    for (const y of g.years.filter((y) => y > data.budgetYear)) expect(g.eSrc[y].s).toBe('planung');
  });

  it('has parts that add up to their whole – or a flag on the year that says why not', () => {
    const flagged = (s: Series, y: number, kind: 'e' | 'f') => s.flags.some((f) => f.year === y && f.kind === kind);
    for (const kind of ['e', 'f'] as const) {
      const rows = kind === 'e' ? ['10', '17'] : ['inv.13'];
      const gesamtRows = kind === 'e' ? ['10', '17'] : ['30'];
      for (const y of data.series.gesamt.years) {
        const areas = Object.values(data.series).filter((s) => s.level === 'bereich' && (kind === 'e' ? s.eSrc : s.fSrc)[y]);
        if (!areas.length) continue;
        rows.forEach((row, i) => {
          const sum = areas.reduce((t, a) => t + at(a, kind, row, y), 0);
          const whole = at(data.series.gesamt, kind, gesamtRows[i], y);
          if (sum !== whole) expect(flagged(data.series.gesamt, y, kind) || areas.some((a) => flagged(a, y, kind)), `areas ${kind} ${row} ${y}`).toBe(true);
        });
        for (const a of areas) {
          const ps = Object.values(data.series).filter((s) => s.parent === a.id && (kind === 'e' ? s.eSrc : s.fSrc)[y]);
          if (!ps.length) continue;
          for (const row of rows) {
            const sum = ps.reduce((t, p) => t + at(p, kind, row, y), 0);
            if (sum !== at(a, kind, row, y)) expect(flagged(a, y, kind) || ps.some((p) => flagged(p, y, kind)), `products of ${a.id} ${kind} ${row} ${y}`).toBe(true);
          }
        }
      }
    }
  });

  it('attaches every flag to at least one value, and only known flags', () => {
    const used = new Set<string>([
      ...Object.values(data.series).flatMap((s) => s.flags.map((f) => f.flag)),
      ...data.measures.flatMap((m) => m.flags),
      ...data.equity.flatMap((e) => e.flags),
      ...data.debt.flatMap((d) => d.flags),
    ]);
    for (const id of used) expect(data.flags[id], id).toBeTruthy();
    // flags of older budgets may concern values the site takes from elsewhere; those are in the protocol only
    // "fortschreibung" flags concern the earlier year's Ansatz as reprinted in the current budget; the site shows that
    // Ansatz from the adopted budget, where its own flag carries the same explanation
    const current = Object.keys(data.flags).filter((id) => (id.startsWith(String(data.budgetYear)) || !/^\d{4}-/.test(id)) && !id.includes('fortschreibung'));
    for (const id of current) expect(used.has(id), `flag ${id} is attached to nothing`).toBe(true);
  });
});
